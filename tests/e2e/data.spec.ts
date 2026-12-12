import { readFile } from 'node:fs/promises';
import { addWin, backupFile, expect, openPage, test } from './helpers';

const incoming = [{ id: 'x1', content: 'From the backup', entryDate: '2026-12-01' }];
const file = (body: string) => ({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(body) });

test.beforeEach(async ({ page }) => {
  await openPage(page);
  await addWin(page, 'Already here', { emoji: 'Heart' });
  await openPage(page, '#/data');
});

test('exports a valid JSON backup that restores after deleting everything', async ({ page }) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export backup' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('tiny-wins-backup-2026-12-12.json');
  const path = await download.path();
  const backup = JSON.parse(await readFile(path, 'utf8'));
  expect(backup).toMatchObject({ app: 'tiny-wins', schemaVersion: 1 });
  expect(backup.exportedAt).toBeTruthy();
  expect(backup.entries).toHaveLength(1);
  expect(backup.entries[0]).toMatchObject({ content: 'Already here', emoji: '💛', entryDate: '2026-12-12' });

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByTestId('toast')).toContainText('All data deleted.');
  await expect(page.getByRole('button', { name: 'Delete all data' })).toBeDisabled();

  await page.getByTestId('import-file').setInputFiles(path);
  await page.getByRole('button', { name: 'Add to my journal' }).click();
  await openPage(page, '#/wins');
  await expect(page.getByRole('main')).toContainText('Already here');
});

test('rejects malformed and foreign files without touching the journal', async ({ page }) => {
  const input = page.getByTestId('import-file');
  await input.setInputFiles(file('{"app": "tiny-'));
  await expect(page.getByRole('alert')).toContainText('isn’t valid JSON');
  await input.setInputFiles(file('{"hello": "world"}'));
  await expect(page.getByRole('alert')).toContainText('doesn’t look like a Tiny Wins backup');
  await input.setInputFiles(backupFile([{ id: 'ok', content: 'Fine', entryDate: '2026-02-30' }]));
  await expect(page.getByRole('alert')).toContainText('invalid entry date');
  await expect(page.getByRole('region', { name: 'Backup preview' })).toHaveCount(0);
  await expect(page.getByText('Save 1 win to a file you keep.')).toBeVisible();
});

test('previews, merges, and does not duplicate on a second import', async ({ page }) => {
  const input = page.getByTestId('import-file');
  const preview = page.getByRole('region', { name: 'Backup preview' });
  await input.setInputFiles(backupFile(incoming));
  await expect(preview).toContainText('1 win would be added.');
  await expect(page.getByText('Save 1 win')).toBeVisible(); // nothing changed yet
  await preview.getByRole('button', { name: 'Add to my journal' }).click();
  await expect(page.getByText('Save 2 wins')).toBeVisible();

  await input.setInputFiles(backupFile(incoming));
  await expect(preview).toContainText('1 win already in your journal.');
  await expect(preview.getByRole('button', { name: 'Add to my journal' })).toHaveCount(0);

  // Same id, different words: both are kept.
  await input.setInputFiles(backupFile([{ ...incoming[0]!, content: 'A different version' }]));
  await expect(preview).toContainText('both versions will be kept');
  await preview.getByRole('button', { name: 'Add to my journal' }).click();
  await expect(page.getByText('Save 3 wins')).toBeVisible();
  await openPage(page, '#/wins');
  await expect(page.getByRole('main')).toContainText('From the backup');
  await expect(page.getByRole('main')).toContainText('A different version');
});

test('replaces only after an explicit confirmation', async ({ page }) => {
  await page.getByTestId('import-file').setInputFiles(backupFile(incoming));
  await page.getByRole('button', { name: 'Replace my journal…' }).click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Save 1 win')).toBeVisible();

  await page.getByRole('button', { name: 'Replace my journal…' }).click();
  await confirm.getByRole('button', { name: 'Replace everything' }).click();
  await openPage(page, '#/wins');
  await expect(page.getByRole('main')).toContainText('From the backup');
  await expect(page.getByRole('main')).not.toContainText('Already here');
});

test('an empty backup cannot wipe the journal', async ({ page }) => {
  await page.getByTestId('import-file').setInputFiles(backupFile([]));
  const preview = page.getByRole('region', { name: 'Backup preview' });
  await expect(preview).toContainText('This backup is empty');
  await expect(preview.getByRole('button', { name: 'Replace my journal…' })).toHaveCount(0);
  await expect(preview.getByRole('button', { name: 'Add to my journal' })).toHaveCount(0);
});
