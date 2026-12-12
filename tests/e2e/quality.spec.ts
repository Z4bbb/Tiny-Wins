import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { addWin, expect, importEntries, openPage, test } from './helpers';

const LONG = [
  { id: '1', content: `Supercalifragilistic${'x'.repeat(180)}`, entryDate: '2026-12-12' },
  { id: '2', content: 'A longer note about an afternoon spent repotting every plant on the balcony. '.repeat(4), entryDate: '2026-12-10' },
  { id: '3', content: 'Short one', entryDate: '2026-12-02' },
];

const ROUTES = ['#/', '#/calendar', '#/wins', '#/recap', '#/data'];

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.scrollingElement!;
    const box = document.querySelector('dialog[open]');
    return Math.max(root.scrollWidth - root.clientWidth, box ? box.scrollWidth - box.clientWidth : 0);
  });
  expect(overflow).toBeLessThanOrEqual(0);
}

test('no horizontal scrolling from small phones to desktop', async ({ page }) => {
  await importEntries(page, LONG);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ROUTES) {
      await openPage(page, route);
      await expectNoHorizontalScroll(page);
    }
    await openPage(page);
    await page.getByRole('button', { name: 'Add a little win' }).click();
    await expectNoHorizontalScroll(page);
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeInViewport();
    await page.keyboard.press('Escape');
  }
});

test('navigation suits the screen and reaches every section', async ({ page, viewport }) => {
  await openPage(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toHaveCount(1); // only one of sidebar / bottom bar is exposed
  const box = (await nav.boundingBox())!;
  if (viewport!.width < 768) expect(box.y).toBeGreaterThan(viewport!.height / 2);
  else expect(box.x).toBeLessThan(250);

  for (const [link, heading] of [
    ['Calendar', 'Calendar'],
    ['All Wins', 'All wins'],
    ['Recap', 'Monthly recap'],
  ] as const) {
    await nav.getByRole('link', { name: link }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(nav.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
  }
  await page.getByRole('link', { name: 'Your data' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your data');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Monthly recap');
});

test('the last item is not hidden behind the bottom bar', async ({ page }) => {
  await importEntries(page, LONG);
  await openPage(page, '#/wins');
  const last = page.getByRole('button', { name: 'Add a little win' });
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await last.click({ trial: true });
});

test('automated accessibility checks pass on every screen', async ({ page }) => {
  test.slow(); // a dozen full-page scans
  const scan = async (label: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`),
    ).toEqual([]);
  };
  // Scans must see final colours, not a frame of the entrance animation.
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const route of ROUTES) {
    await openPage(page, route);
    await scan(`empty ${route}`);
  }
  await importEntries(page, LONG);
  for (const route of ROUTES) {
    await openPage(page, route);
    await scan(route);
  }
  await openPage(page);
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sun' }).click();
  await scan('entry dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Delete: Super/ }).click();
  await scan('delete dialog');
});

test('keeps focus inside an open dialog', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: 'Add a little win' }).click();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const escaped = await page.evaluate(() => {
      const active = document.activeElement;
      return active !== document.body && !active?.closest('dialog');
    });
    expect(escaped).toBe(false);
  }
});

test('shows a clear message when storage is unavailable', async ({ page, consoleProblems }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Your journal couldn’t be opened');
  consoleProblems.length = 0; // the failure is logged on purpose
});

test('explains a failed save and keeps what was typed', async ({ page, consoleProblems }) => {
  await openPage(page);
  await addWin(page, 'Works first');
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await page.getByRole('textbox', { name: 'What happened?' }).fill('Please do not vanish');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'What happened?' })).toHaveValue('Please do not vanish');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  consoleProblems.length = 0;
});
