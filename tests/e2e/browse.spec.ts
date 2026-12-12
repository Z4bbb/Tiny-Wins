import { addWin, dialog, expect, importEntries, openPage, test } from './helpers';

const SEED = [
  { id: '1', content: 'Baked sourdough', entryDate: '2026-12-03' },
  { id: '2', content: 'Fixed the BICYCLE', entryDate: '2026-12-03' },
  { id: '3', content: 'Saw a kingfisher', entryDate: '2026-12-09' },
  { id: '4', content: 'First swim in the sea', entryDate: '2026-11-20' },
];

test.beforeEach(async ({ page }) => importEntries(page, SEED));

test('calendar marks days, selects them and changes month', async ({ page }) => {
  await openPage(page, '#/calendar');
  const today = page.getByRole('button', { name: /December 12, 2026, today/ });
  await expect(today).toHaveAttribute('aria-current', 'date');
  await expect(page.getByRole('button', { name: /December 3, 2026, 2 wins/ })).toHaveAttribute('data-wins', '2');
  await expect(page.locator('[data-date="2026-12-04"]')).toHaveAttribute('data-wins', '0');

  await page.getByRole('button', { name: /December 3, 2026/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: /sourdough|BICYCLE/ })).toHaveCount(2);

  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.getByRole('grid', { name: 'November 2026' })).toBeVisible();
  await page.getByRole('button', { name: /November 20, 2026, 1 win/ }).click();
  await expect(page.getByRole('main')).toContainText('First swim in the sea');

  await page.reload(); // the selected day lives in the URL
  await expect(page.getByRole('main')).toContainText('First swim in the sea');

  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'December 2026' })).toBeVisible();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('grid', { name: 'January 2027' })).toBeVisible();
});

test('calendar works with arrow keys, across months', async ({ page }) => {
  await openPage(page, '#/calendar/2026-12-01');
  await page.locator('[data-date="2026-12-01"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-date="2026-12-02"]')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('[data-date="2026-11-25"]')).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(page.locator('[data-date="2026-12-25"]')).toBeFocused();
});

test('adds a win for the selected day, but not for the future', async ({ page }) => {
  await openPage(page, '#/calendar/2026-12-05');
  await page.getByRole('button', { name: 'Add a little win' }).click();
  await expect(dialog(page).getByLabel('Date')).toHaveValue('2026-12-05');
  await page.keyboard.press('Escape');
  await addWin(page, 'Back-filled');
  await expect(page.getByRole('button', { name: /December 5, 2026, 1 win/ })).toBeVisible();

  await page.locator('[data-date="2026-12-25"]').click();
  await expect(page.getByText('This day hasn’t happened yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a little win' })).toHaveCount(0);
});

test('lists all wins newest first, with search and month filter', async ({ page }) => {
  await openPage(page, '#/wins');
  const items = page.getByRole('main').getByRole('listitem');
  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText('Saw a kingfisher');
  await expect(items.last()).toContainText('First swim in the sea');

  const search = page.getByRole('searchbox', { name: 'Search your wins' });
  await search.fill('bicycle');
  await expect(items).toHaveCount(1);
  await expect(items).toContainText('Fixed the BICYCLE');

  await search.fill('zeppelin');
  await expect(page.getByText('No wins match that.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search and filter' }).click();
  await expect(items).toHaveCount(4);

  const filter = page.getByRole('combobox', { name: 'Filter by month' });
  await filter.selectOption('2026-11');
  await expect(items).toHaveCount(1);

  // Deleting the only entry of the filtered month falls back to all months.
  await page.getByRole('button', { name: 'Delete: First swim in the sea' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(filter).toHaveValue('');
  await expect(items).toHaveCount(3);
});

test('recaps a month from stored entries', async ({ page }) => {
  await openPage(page, '#/recap');
  await expect(page.getByTestId('recap-total')).toHaveText('3');
  await expect(page.getByTestId('recap-days')).toHaveText('2');
  await expect(page.getByText('Your December moments run from Dec 3 to Dec 9.')).toBeVisible();

  const memory = page.getByTestId('memory');
  const december = /Baked sourdough|Fixed the BICYCLE|Saw a kingfisher/;
  for (let i = 0; i < 5; i++) {
    const before = await memory.innerText();
    await expect(memory).toContainText(december);
    await page.getByRole('button', { name: 'Another memory' }).click();
    await expect(memory).not.toHaveText(before, { useInnerText: true });
  }

  const timeline = page.getByRole('region', { name: 'The month, in order' }).getByRole('listitem');
  await expect(timeline).toHaveCount(3);
  await expect(timeline.last()).toContainText('Saw a kingfisher');
  await expect(page.getByRole('button', { name: 'Next month' })).toBeDisabled();
});

test('recap handles quiet months', async ({ page }) => {
  await openPage(page, '#/recap/2026-10');
  await expect(page.getByText('Nothing was recorded in October. A quiet month is still a month.')).toBeVisible();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByTestId('memory')).toContainText('First swim in the sea');
  await expect(page.getByRole('button', { name: 'Another memory' })).toHaveCount(0);
});
