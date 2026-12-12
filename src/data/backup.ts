import { db } from './db';
import { newId } from './entries';
import { cleanEntry, entryProblem, isEntry, UserFacingError, type Entry } from './types';

export const SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export interface Backup {
  app: 'tiny-wins';
  schemaVersion: number;
  exportedAt: string;
  entries: Entry[];
}

export async function createBackup(database = db, now = new Date()): Promise<Backup> {
  const records: unknown[] = await database.entries.toArray();
  return {
    app: 'tiny-wins',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    entries: records.filter(isEntry).map(cleanEntry),
  };
}

const sameEntry = (a: Entry, b: Entry) =>
  a.content === b.content &&
  (a.emoji ?? '') === (b.emoji ?? '') &&
  a.entryDate === b.entryDate &&
  a.createdAt === b.createdAt;

/** All-or-nothing: a single bad record rejects the whole file. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new UserFacingError('This file isn’t valid JSON. It may be damaged or incomplete.');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    throw new UserFacingError('This doesn’t look like a Tiny Wins backup.');

  const { app, schemaVersion, exportedAt, entries } = data as Record<string, unknown>;
  if (app !== 'tiny-wins') throw new UserFacingError('This doesn’t look like a Tiny Wins backup.');
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1)
    throw new UserFacingError('This backup is missing its version number.');
  if (schemaVersion > SCHEMA_VERSION)
    throw new UserFacingError('This backup was made by a newer version of Tiny Wins. Refresh the app and try again.');
  if (typeof exportedAt !== 'string' || Number.isNaN(Date.parse(exportedAt)))
    throw new UserFacingError('This backup is missing its export date.');
  if (!Array.isArray(entries)) throw new UserFacingError('This backup has no list of entries.');

  const byId = new Map<string, Entry>();
  entries.forEach((raw: unknown, index) => {
    const problem = entryProblem(raw);
    if (problem) throw new UserFacingError(`Entry ${index + 1} ${problem}. Nothing was imported.`);
    const entry = cleanEntry(raw as Entry);
    const seen = byId.get(entry.id);
    if (seen && !sameEntry(seen, entry))
      throw new UserFacingError(`Entry ${index + 1} reuses the id of a different entry. Nothing was imported.`);
    byId.set(entry.id, entry);
  });

  return { app, schemaVersion, exportedAt, entries: [...byId.values()] };
}

export interface MergePlan {
  /** Entries to add, with fresh ids where the incoming id was already taken. */
  toAdd: Entry[];
  alreadyHere: number;
  /** How many of `toAdd` are kept alongside a different entry that had the same id. */
  keptAsCopies: number;
}

/** Decides what a merge would do. Existing entries are never modified. */
export function planMerge(existing: readonly Entry[], incoming: readonly Entry[]): MergePlan {
  const byId = new Map(existing.map((e) => [e.id, e]));
  const fingerprint = (e: Entry) => JSON.stringify([e.content, e.emoji ?? '', e.entryDate, e.createdAt]);
  // Lets a second import of the same file recognise copies made by the first.
  const fingerprints = new Set(existing.map(fingerprint));

  const plan: MergePlan = { toAdd: [], alreadyHere: 0, keptAsCopies: 0 };
  for (const entry of incoming) {
    const clash = byId.get(entry.id);
    if (clash && (sameEntry(clash, entry) || fingerprints.has(fingerprint(entry)))) {
      plan.alreadyHere++;
    } else if (clash) {
      plan.toAdd.push({ ...entry, id: newId() });
      plan.keptAsCopies++;
    } else {
      plan.toAdd.push(entry);
    }
  }
  return plan;
}

export async function mergeBackup(backup: Backup, database = db): Promise<MergePlan> {
  return database.transaction('rw', database.entries, async () => {
    const plan = planMerge(await database.entries.toArray(), backup.entries);
    await database.entries.bulkAdd(plan.toAdd);
    return plan;
  });
}

/** Destructive; the UI must confirm first. Runs in one transaction, so it cannot half-finish. */
export async function replaceWithBackup(backup: Backup, database = db): Promise<number> {
  return database.transaction('rw', database.entries, async () => {
    await database.entries.clear();
    await database.entries.bulkAdd(backup.entries);
    return backup.entries.length;
  });
}
