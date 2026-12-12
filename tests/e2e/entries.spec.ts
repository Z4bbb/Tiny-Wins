import { addWin, dialog, expect, openPage, test, textBox } from './helpers';

test.beforeEach(async ({ page }) => openPage(page));

test('shows a friendly empty home page', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Good morning.');
  await expect(page.getByText('Saturday, December 12, 2026')).toBeVisible();
  await expect(page.getByText('Nothing recorded just yet. That’s okay.')).toBeVisible();
});

test('records a win with the keyboard only', async ({ page }) => {
  const add = page.getByRole('button', { name: 'Add a little win' });
  await add.focus();
  await page.keyboard.press('Enter');
  await expect(textBox(page)).toBeFocused();
  await page.keyboard.type('Called my grandmother');
  await page.keyboard.press('Control+Enter');
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId('toast')).toContainText('Saved. Little things count.');
  await expect(page.getByRole('main')).toContainText('Called my grandmother');
  await expect(add).toBeFocused();
});

test('keeps an emoji, and persists across a refresh', async ({ page }) => {
  await addWin(page, 'Planted basil', { emoji: 'Seedling' });
  await addWin(page, 'Finished a chapter');
  await page.reload();
  const items = page.getByRole('listitem').filter({ hasText: /Planted basil|Finished a chapter/ });
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: 'Planted basil' })).toContainText('🌱');
  await expect(page.getByRole('region', { name: 'This month' })).toContainText('2 little wins in December, across 1 day.');
});

test('accepts a typed emoji and ignores other text', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a little win' }).click();
  const other = dialog(page).getByRole('textbox', { name: 'Other emoji' });
  await other.fill('abc');
  await expect(other).toHaveValue('');
  await other.fill('👩‍🍳');
  await expect(other).toHaveValue('👩‍🍳');
});

test('rejects empty text and future dates', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await textBox(page).fill('   ');
  await dialog(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText('Write a few words about your win first.');
  await textBox(page).fill('From the future');
  await dialog(page).getByLabel('Date').fill('2026-12-13');
  await dialog(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText('Choose today or an earlier day.');
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  await dialog(page).getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByText('Nothing recorded just yet.')).toBeVisible();
});

test('saves only once when Save is hit repeatedly', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await textBox(page).fill('Only once');
  await page.evaluate(() => {
    const form = document.querySelector('dialog form') as HTMLFormElement;
    form.requestSubmit();
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(dialog(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Only once' })).toHaveCount(1);
});

test('does not lose typed text to a stray Escape', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await textBox(page).fill('Half a thought');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toContainText('Discard what you’ve written?');
  await dialog(page).getByRole('button', { name: 'Keep writing' }).click();
  await expect(textBox(page)).toHaveValue('Half a thought');
  // "Keep writing" must not save the unfinished entry.
  await expect(page.getByRole('main')).not.toContainText('Half a thought');
});

test('closes an untouched form with Escape and returns focus', async ({ page }) => {
  // Opened from the keyboard: WebKit never focuses a button on mouse click.
  const add = page.getByRole('button', { name: 'Add a little win' });
  await add.focus();
  await page.keyboard.press('Enter');
  await expect(textBox(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(add).toBeFocused();
});

test('edits an entry', async ({ page }) => {
  await addWin(page, 'Ran a litle');
  await page.getByRole('button', { name: 'Edit: Ran a litle' }).click();
  await expect(textBox(page)).toHaveValue('Ran a litle');
  await textBox(page).fill('Ran a little');
  await dialog(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByTestId('toast')).toContainText('Changes saved.');
  await page.reload();
  await expect(page.getByText('Ran a little')).toBeVisible();
  await expect(page.getByText('Ran a litle')).toBeHidden();
});

test('deletes only after confirmation', async ({ page }) => {
  await addWin(page, 'Temporary');
  await page.getByRole('button', { name: 'Delete: Temporary' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('main')).toContainText('Temporary');

  await page.getByRole('button', { name: 'Delete: Temporary' }).click();
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Nothing recorded just yet.')).toBeVisible();
  await expect(page.locator('#main')).toBeFocused();
  await page.reload();
  await expect(page.getByText('Nothing recorded just yet.')).toBeVisible();
});

test('keeps a past-dated entry on its own day', async ({ page }) => {
  await addWin(page, 'Yesterday’s kindness', { date: '2026-12-11' });
  await expect(page.getByTestId('toast')).toContainText('Saved to Fri, Dec 11, 2026.');
  // Not today's, but easy to revisit.
  await expect(page.getByText('Nothing recorded just yet.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Looking back' })).toContainText('Yesterday’s kindness');
});

test('files a late-night entry under the local day', async ({ page }) => {
  // 00:30 on the 13th in Manila is still the 12th in UTC.
  await page.clock.setFixedTime(new Date('2026-12-13T00:30:00+08:00'));
  await page.reload();
  await expect(page.getByText('Sunday, December 13, 2026')).toBeVisible();
  await addWin(page, 'Night owl');
  await openPage(page, '#/calendar');
  await expect(page.getByRole('button', { name: /December 13, 2026, today, 1 win/ })).toBeVisible();
});

test('shows changes made in another tab', async ({ page, context }) => {
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date('2026-12-12T10:00:00+08:00'));
  await openPage(other);
  await addWin(other, 'Written elsewhere');
  await expect(page.getByRole('main')).toContainText('Written elsewhere');
});
