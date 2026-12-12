/**
 * Calendar dates are plain `YYYY-MM-DD` strings in the user's local time, and
 * months are `YYYY-MM`. They are never produced with `toISOString()` (UTC) and
 * never parsed with `new Date('YYYY-MM-DD')` (also UTC), so an entry cannot
 * drift into a neighbouring day.
 */

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Builds a local-noon Date; noon keeps day arithmetic clear of DST edges. */
function localDate(year: number, monthIndex: number, day: number): Date {
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, monthIndex, day); // setFullYear handles years < 100 literally
  return date;
}

export function toDateKey(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match || match[1] === '0000') return false;
  // Round-tripping rejects impossible dates such as 2026-02-30.
  return toDateKey(localDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) === value;
}

export function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && isDateKey(`${value}-01`);
}

export function parseDateKey(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return localDate(year, month - 1, day);
}

export const monthOf = (dateKey: string): string => dateKey.slice(0, 7);

export function addDays(dateKey: string, amount: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function addMonths(monthKey: string, amount: number): string {
  const date = parseDateKey(`${monthKey}-01`);
  date.setMonth(date.getMonth() + amount);
  return monthOf(toDateKey(date));
}

export function daysInMonth(monthKey: string): number {
  return parseDateKey(addDays(`${addMonths(monthKey, 1)}-01`, -1)).getDate();
}

/** Keeps the day of month when moving between months, clamped to the month's length. */
export function sameDayInMonth(dateKey: string, monthKey: string): string {
  const day = Math.min(Number(dateKey.slice(8)), daysInMonth(monthKey));
  return `${monthKey}-${pad(day)}`;
}

/** Sunday-first weeks covering the month; `null` marks a blank cell. */
export function monthGrid(monthKey: string): (string | null)[][] {
  const leading = parseDateKey(`${monthKey}-01`).getDay();
  const cells: (string | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth(monthKey); day++) cells.push(`${monthKey}-${pad(day)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', options).format(date);

export const formatLongDate = (key: string) =>
  format(parseDateKey(key), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export const formatMediumDate = (key: string) =>
  format(parseDateKey(key), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export const formatDayMonth = (key: string) =>
  format(parseDateKey(key), { weekday: 'long', month: 'long', day: 'numeric' });

export const formatShortDate = (key: string) =>
  format(parseDateKey(key), { month: 'short', day: 'numeric' });

export const formatMonth = (monthKey: string) =>
  format(parseDateKey(`${monthKey}-01`), { month: 'long', year: 'numeric' });

export const formatMonthName = (monthKey: string) =>
  format(parseDateKey(`${monthKey}-01`), { month: 'long' });

export function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}
