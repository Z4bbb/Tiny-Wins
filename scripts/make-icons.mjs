// Renders public/favicon.svg into the PNG icons the web app manifest needs.
// Uses the Chromium that Playwright already installs, so no image library is required.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8');
// Full-bleed variant: platforms apply their own mask to these.
const fullBleed = svg.replace('rx="112"', 'rx="0"');
const maskable = fullBleed.replace(
  /(<rect [^>]*\/>)([\s\S]*)<\/svg>/,
  '$1<g transform="translate(51.2 51.2) scale(0.8)">$2</g></svg>',
);

const icons = [
  ['pwa-192.png', 192, svg],
  ['pwa-512.png', 512, svg],
  ['pwa-maskable-512.png', 512, maskable],
  ['apple-touch-icon.png', 180, fullBleed],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, source] of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  await page.screenshot({ path: `public/${name}`, omitBackground: true });
}
await browser.close();
