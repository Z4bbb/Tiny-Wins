/** The only place the UI reads or writes entries. */
import { addDays, addMonths, isDateKey, isMonthKey } from '../lib/dates';
import { db, type TinyWinsDB } from './db';
import { monthlyStats, searchEntries, sortNewestFirst } from './queries';
import {
  cleanEntry,
  isEntry,
  MAX_CONTENT_LENGTH,
  MAX_EMOJI_LENGTH,
  UserFacingError,
  type Entry,
  type EntryInput,
} from './types';

/** crypto.randomUUID needs a secure context, which a LAN preview over http is not. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

function validateInput(input: EntryInput): EntryInput {
  const content = input.content.trim();
  const emoji = input.emoji?.trim();
  if (!content) throw new UserFacingError('Write a few words about your win first.');
  if (content.length > MAX_CONTENT_LENGTH)
    throw new UserFacingError(`Keep it under ${MAX_CONTENT_LENGTH} characters.`);
  if (emoji && emoji.length > MAX_EMOJI_LENGTH) throw new UserFacingError('Please use a single emoji.');
  if (!isDateKey(input.entryDate)) throw new UserFacingError('Choose a valid date.');
  return { content, entryDate: input.entryDate, ...(emoji ? { emoji } : {}) };
}

/**
 * Pass the same `id` when retrying one submission: `add` refuses a second copy,
 * so a repeated save cannot create a duplicate.
 */
export async function createEntry(
  input: EntryInput,
  { id = newId(), now = new Date(), database = db }: { id?: string; now?: Date; database?: TinyWinsDB } = {},
): Promise<Entry> {
  const timestamp = now.toISOString();
  const entry: Entry = { id, ...validateInput(input), createdAt: timestamp, updatedAt: timestamp };
  await database.entries.add(entry);
  return entry;
}

export async function updateEntry(
  id: string,
  input: EntryInput,
  { now = new Date(), database = db }: { now?: Date; database?: TinyWinsDB } = {},
): Promise<Entry> {
  const fields = validateInput(input);
  return database.transaction('rw', database.entries, async () => {
    const existing = await database.entries.get(id);
    if (!existing) throw new UserFacingError('This win no longer exists. It may have been deleted in another tab.');
    const updated: Entry = {
      id,
      ...fields,
      createdAt: existing.createdAt,
      updatedAt: now.toISOString(),
    };
    await database.entries.put(updated);
    return updated;
  });
}

export async function deleteEntry(id: string, database = db): Promise<void> {
  await database.entries.delete(id);
}

export async function deleteAllEntries(database = db): Promise<void> {
  await database.entries.clear();
}

export async function getEntry(id: string, database = db): Promise<Entry | undefined> {
  return database.entries.get(id);
}

export interface Journal {
  entries: Entry[];
  /** Records in storage that are damaged and therefore not shown. */
  unreadable: number;
}

export async function loadJournal(database = db): Promise<Journal> {
  const records: unknown[] = await database.entries.toArray();
  const valid = records.filter(isEntry).map(cleanEntry);
  return { entries: sortNewestFirst(valid), unreadable: records.length - valid.length };
}

export async function getAllEntries(database = db): Promise<Entry[]> {
  return (await loadJournal(database)).entries;
}

export async function getEntriesByDate(date: string, database = db): Promise<Entry[]> {
  if (!isDateKey(date)) return [];
  const records = await database.entries.where('entryDate').equals(date).toArray();
  return sortNewestFirst(records.filter(isEntry));
}

export async function getEntriesByMonth(month: string, database = db): Promise<Entry[]> {
  if (!isMonthKey(month)) return [];
  const lastDay = addDays(`${addMonths(month, 1)}-01`, -1);
  const records = await database.entries.where('entryDate').between(`${month}-01`, lastDay, true, true).toArray();
  return sortNewestFirst(records.filter(isEntry));
}

export async function findEntries(query: string, database = db): Promise<Entry[]> {
  return searchEntries(await getAllEntries(database), query);
}

export async function getMonthlyStats(month: string, database = db) {
  return monthlyStats(await getEntriesByMonth(month, database), month);
}
