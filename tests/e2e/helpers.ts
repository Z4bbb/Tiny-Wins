import { expect, test as base, type Page } from '@playwright/test';

/** Saturday 12 December 2026, 10:00 in the configured zone (Asia/Manila). */
export const NOW = new Date('2026-12-12T10:00:00+08:00');

/** Every test also fails on a console error, console warning or uncaught exception. */
export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
      });
      page.on('pageerror', (error) => problems.push(error.message));
      await page.clock.setFixedTime(NOW);
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const dialog = (page: Page) => page.getByRole('dialog');
export const textBox = (page: Page) => page.getByRole('textbox', { name: 'What happened?' });

export async function openPage(page: Page, hash = '#/') {
  await page.goto(`/${hash}`);
  await expect(page.locator('main h1')).toBeVisible();
}

export async function addWin(page: Page, content: string, options: { emoji?: string; date?: string } = {}) {
  await page.getByRole('button', { name: 'Add a little win' }).first().click();
  await textBox(page).fill(content);
  if (options.emoji) await dialog(page).getByRole('button', { name: options.emoji }).click();
  if (options.date) await dialog(page).getByLabel('Date').fill(options.date);
  await dialog(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog(page)).toBeHidden();
}

export function backupFile(entries: { id: string; content: string; entryDate: string }[]) {
  return {
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        app: 'tiny-wins',
        schemaVersion: 1,
        exportedAt: '2026-12-11T00:00:00.000Z',
        entries: entries.map((e) => ({
          ...e,
          createdAt: `${e.entryDate}T03:00:00.000Z`,
          updatedAt: `${e.entryDate}T03:00:00.000Z`,
        })),
      }),
    ),
  };
}

export async function importEntries(page: Page, entries: Parameters<typeof backupFile>[0]) {
  await openPage(page, '#/data');
  await page.getByTestId('import-file').setInputFiles(backupFile(entries));
  await page.getByRole('button', { name: 'Add to my journal' }).click();
  await expect(page.getByTestId('toast')).toContainText('Imported');
}
