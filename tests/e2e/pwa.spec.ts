import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { addWin, expect, openPage, test } from './helpers';

// Playwright's service-worker and offline emulation is only dependable in Chromium.
test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium only');

/**
 * Waits for the service worker to finish precaching. A first visit is not
 * controlled by it, so load once more, as a person's next visit would.
 */
async function workerReady(page: Page) {
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

test('has an installable manifest with real icons', async ({ page, request }) => {
  await openPage(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Tiny Wins', display: 'standalone', start_url: '/' });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons) {
    const response = await request.get(`/${icon.src}`);
    expect(response.headers()['content-type']).toBe('image/png');
  }
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // Test contexts are incognito-like, which Chromium reports as its only objection.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
});

test('works fully offline, including fonts, data and new entries', async ({ page, context }) => {
  await page.goto('/');
  await workerReady(page);
  await addWin(page, 'Written online');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('main')).toContainText('Written online');
  expect(await page.evaluate(async () => (await document.fonts.load('600 16px "Manrope Variable"')).length)).toBeGreaterThan(0);

  await addWin(page, 'Written offline');
  for (const route of ['#/calendar', '#/recap', '#/data', '#/wins']) await openPage(page, route);
  await page.reload();
  await expect(page.getByRole('main')).toContainText('Written offline');

  // A fresh tab opened while offline loads too.
  const second = await context.newPage();
  await second.goto('/#/wins');
  await expect(second.getByRole('main')).toContainText('Written offline');
});

test('offers a new version and switches to it when asked', async ({ page }) => {
  const dist = resolve('dist');
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json',
  };
  let version = 1;
  const server: Server = createServer(async (request, response) => {
    const name = new URL(request.url!, 'http://x').pathname.slice(1) || 'index.html';
    try {
      let body: Buffer | string = await readFile(join(dist, name));
      if (version === 2 && name === 'sw.js')
        body = body.toString().replace(/(url:"index\.html",revision:)"[^"]+"/, '$1"v2"');
      if (version === 2 && name === 'index.html')
        body = body.toString().replace('<head>', '<head><meta name="release" content="2">');
      response.writeHead(200, {
        'Content-Type': types[extname(name)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, done));
  try {
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    await workerReady(page);
    await addWin(page, 'Survives updates');

    version = 2;
    await page.reload();
    await expect(page.getByText('A new version of Tiny Wins is ready.')).toBeVisible();
    await expect(page.locator('meta[name="release"]')).toHaveCount(0); // not switched unasked

    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.locator('meta[name="release"]')).toHaveCount(1);
    await expect(page.getByRole('main')).toContainText('Survives updates');
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
