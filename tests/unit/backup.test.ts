import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, mergeBackup, parseBackup, replaceWithBackup, type Backup } from '../../src/data/backup';
import { TinyWinsDB } from '../../src/data/db';
import { createEntry, getAllEntries, updateEntry } from '../../src/data/entries';
import type { Entry } from '../../src/data/types';

let database: TinyWinsDB;
let n = 0;
beforeEach(() => {
  database = new TinyWinsDB(`backup-test-${++n}`);
});
afterEach(async () => {
  await database.delete();
});

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'a',
  content: 'Watered the plants',
  entryDate: '2026-12-01',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

const file = (entries: unknown[], over: Record<string, unknown> = {}) =>
  JSON.stringify({ app: 'tiny-wins', schemaVersion: 1, exportedAt: '2026-12-12T00:00:00.000Z', entries, ...over });

describe('export', () => {
  it('writes a versioned, timestamped, re-importable file', async () => {
    await createEntry({ content: 'Exported', emoji: '🌱', entryDate: '2026-12-10' }, { database });
    const backup = await createBackup(database, new Date('2026-12-12T12:00:00Z'));
    expect(backup).toMatchObject({ app: 'tiny-wins', schemaVersion: 1, exportedAt: '2026-12-12T12:00:00.000Z' });
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it('handles an empty journal', async () => {
    const backup = parseBackup(JSON.stringify(await createBackup(database)));
    expect(backup.entries).toEqual([]);
    expect((await mergeBackup(backup, database)).toAdd).toEqual([]);
  });
});

describe('validation', () => {
  it.each([
    ['not json', 'valid JSON'],
    ['{"app":', 'valid JSON'],
    ['[]', 'doesn’t look like'],
    ['null', 'doesn’t look like'],
    ['{"entries":[]}', 'doesn’t look like'],
    [file([], { schemaVersion: 2 }), 'newer version'],
    [file([], { schemaVersion: '1' }), 'version number'],
    [file([], { exportedAt: 'yesterday' }), 'export date'],
    [file([], { entries: {} }), 'no list'],
  ])('rejects %s', (text, message) => {
    expect(() => parseBackup(text)).toThrow(message);
  });

  it.each<[string, unknown]>([
    ['not an entry', 'hello'],
    ['id', entry({ id: '' })],
    ['no text', entry({ content: '   ' })],
    ['longer than', entry({ content: 'x'.repeat(2001) })],
    ['emoji', entry({ emoji: 'x'.repeat(40) })],
    ['entry date', entry({ entryDate: '2026-02-31' })],
    ['creation time', entry({ createdAt: 'soon' })],
    ['update time', { ...entry(), updatedAt: undefined }],
  ])('rejects the whole file for a bad entry (%s)', (message, bad) => {
    expect(() => parseBackup(file([entry(), bad]))).toThrow(message);
  });

  it('drops unknown fields and accepts a byte-order mark', () => {
    const parsed = parseBackup('﻿' + file([{ ...entry(), extra: '<script>' }]));
    expect(parsed.entries[0]).not.toHaveProperty('extra');
  });

  it('collapses identical duplicate ids and rejects conflicting ones', () => {
    expect(parseBackup(file([entry(), entry()])).entries).toHaveLength(1);
    expect(() => parseBackup(file([entry(), entry({ content: 'Different' })]))).toThrow('reuses the id');
  });
});

describe('importing', () => {
  const backup = (entries: Entry[]): Backup => parseBackup(file(entries));

  it('merges new entries and leaves existing ones alone', async () => {
    const mine = await createEntry({ content: 'Mine', entryDate: '2026-12-12' }, { database });
    const result = await mergeBackup(backup([entry()]), database);
    expect(result).toMatchObject({ alreadyHere: 0, keptAsCopies: 0 });
    const all = await getAllEntries(database);
    expect(all.map((e) => e.content).sort()).toEqual(['Mine', 'Watered the plants']);
    expect(all).toContainEqual(mine);
  });

  it('never overwrites on an id clash, and is safe to repeat', async () => {
    await database.entries.add(entry({ content: 'My newer wording' }));
    const first = await mergeBackup(backup([entry()]), database);
    expect(first).toMatchObject({ keptAsCopies: 1, alreadyHere: 0 });
    let all = await getAllEntries(database);
    expect(all).toHaveLength(2);
    expect(all.find((e) => e.id === 'a')?.content).toBe('My newer wording');

    const second = await mergeBackup(backup([entry()]), database);
    expect(second).toMatchObject({ alreadyHere: 1, keptAsCopies: 0 });
    all = await getAllEntries(database);
    expect(all).toHaveLength(2);
  });

  it('skips entries already present', async () => {
    const saved = await createEntry({ content: 'Same', entryDate: '2026-12-12' }, { database });
    const exported = await createBackup(database);
    await updateEntry(saved.id, { content: 'Same', entryDate: '2026-12-12' }, { database });
    expect((await mergeBackup(exported, database)).alreadyHere).toBe(1);
    expect(await getAllEntries(database)).toHaveLength(1);
  });

  it('replaces only when explicitly asked', async () => {
    await createEntry({ content: 'Old', entryDate: '2026-12-12' }, { database });
    await replaceWithBackup(backup([entry()]), database);
    expect((await getAllEntries(database)).map((e) => e.content)).toEqual(['Watered the plants']);
  });

  it('rolls back a replace that fails part way', async () => {
    await createEntry({ content: 'Precious', entryDate: '2026-12-12' }, { database });
    // Bypasses parseBackup to force a failure inside the transaction.
    const broken: Backup = { app: 'tiny-wins', schemaVersion: 1, exportedAt: '', entries: [entry(), entry()] };
    await expect(replaceWithBackup(broken, database)).rejects.toThrow();
    expect((await getAllEntries(database)).map((e) => e.content)).toEqual(['Precious']);
  });
});
