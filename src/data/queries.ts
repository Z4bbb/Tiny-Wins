/** Pure functions over a list of entries. No database, no React. */
import { monthOf } from '../lib/dates';
import type { Entry } from './types';

/** Newest calendar day first; within a day, the most recently written first. */
export function sortNewestFirst(entries: readonly Entry[]): Entry[] {
  return [...entries].sort(
    (a, b) =>
      b.entryDate.localeCompare(a.entryDate) ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      b.id.localeCompare(a.id),
  );
}

export const entriesOnDate = (entries: readonly Entry[], date: string) =>
  entries.filter((e) => e.entryDate === date);

export const entriesInMonth = (entries: readonly Entry[], month: string) =>
  entries.filter((e) => monthOf(e.entryDate) === month);

const fold = (text: string) => text.normalize('NFC').toLocaleLowerCase();

export function searchEntries(entries: readonly Entry[], query: string): Entry[] {
  const needle = fold(query.trim());
  if (!needle) return [...entries];
  return entries.filter((e) => fold(e.content).includes(needle) || (e.emoji ?? '').includes(needle));
}

/** Month keys that have at least one entry, newest first. */
export const monthsWithEntries = (entries: readonly Entry[]) =>
  [...new Set(entries.map((e) => monthOf(e.entryDate)))].sort().reverse();

export function countByDate(entries: readonly Entry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.entryDate, (counts.get(e.entryDate) ?? 0) + 1);
  return counts;
}

export interface MonthlyStats {
  total: number;
  daysWithEntries: number;
  firstDate: string | null;
  lastDate: string | null;
  /** Up to three emojis used this month, most used first. */
  topEmojis: { emoji: string; count: number }[];
}

export function monthlyStats(entries: readonly Entry[], month: string): MonthlyStats {
  const inMonth = entriesInMonth(entries, month);
  const dates = [...new Set(inMonth.map((e) => e.entryDate))].sort();
  const emojis = new Map<string, number>();
  for (const e of inMonth) if (e.emoji) emojis.set(e.emoji, (emojis.get(e.emoji) ?? 0) + 1);
  return {
    total: inMonth.length,
    daysWithEntries: dates.length,
    firstDate: dates[0] ?? null,
    lastDate: dates.at(-1) ?? null,
    topEmojis: [...emojis]
      .map(([emoji, count]) => ({ emoji, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  };
}

/** Picks one of the given entries, avoiding `excludeId` whenever there is another choice. */
export function pickMemory(
  entries: readonly Entry[],
  excludeId?: string,
  random: () => number = Math.random,
): Entry | null {
  const others = entries.filter((e) => e.id !== excludeId);
  const pool = others.length > 0 ? others : entries;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? null;
}
