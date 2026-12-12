import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TinyWinsDB } from '../../src/data/db';
import {
  createEntry,
  deleteAllEntries,
  deleteEntry,
  findEntries,
  getAllEntries,
  getEntriesByDate,
  getEntriesByMonth,
  getEntry,
  getMonthlyStats,
  loadJournal,
  newId,
  updateEntry,
} from '../../src/data/entries';
import { pickMemory } from '../../src/data/queries';

let database: TinyWinsDB;
let n = 0;
beforeEach(() => {
  database = new TinyWinsDB(`test-${++n}`);
});
afterEach(async () => {
  await database.delete();
});

const add = (content: string, entryDate = '2026-12-12', emoji?: string, now?: Date) =>
  createEntry({ content, entryDate, emoji }, { database, now });

describe('entry management', () => {
  it('creates a trimmed entry with id and timestamps', async () => {
    const entry = await add('  Fixed the wobbly chair  ', '2026-12-12', undefined, new Date('2026-12-12T08:00:00Z'));
    expect(entry).toMatchObject({
      content: 'Fixed the wobbly chair',
      entryDate: '2026-12-12',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T08:00:00.000Z',
    });
    expect(entry.id).toBeTruthy();
    expect(entry).not.toHaveProperty('emoji');
    expect(await getEntry(entry.id, database)).toEqual(entry);
  });

  it('stores an emoji', async () => {
    const entry = await add('Made soup', '2026-12-12', '🍲');
    expect((await getEntry(entry.id, database))?.emoji).toBe('🍲');
  });

  it.each(['', '   ', '\n\t'])('rejects empty text %j', async (content) => {
    await expect(add(content)).rejects.toThrow('Write a few words');
    expect(await getAllEntries(database)).toEqual([]);
  });

  it('rejects over-long text and invalid dates', async () => {
    await expect(add('x'.repeat(2001))).rejects.toThrow('2000');
    await expect(add('ok', '2026-02-30')).rejects.toThrow('valid date');
  });

  it('refuses a second copy when one submission is saved twice', async () => {
    const id = newId();
    const input = { content: 'Once', entryDate: '2026-12-12' };
    const results = await Promise.allSettled([
      createEntry(input, { id, database }),
      createEntry(input, { id, database }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await getAllEntries(database)).toHaveLength(1);
  });

  it('edits without changing the creation timestamp', async () => {
    const entry = await add('Before', '2026-12-12', '🌱', new Date('2026-12-12T08:00:00Z'));
    const updated = await updateEntry(
      entry.id,
      { content: 'After', entryDate: '2026-11-30' },
      { database, now: new Date('2026-12-20T09:00:00Z') },
    );
    expect(updated).toMatchObject({
      id: entry.id,
      content: 'After',
      entryDate: '2026-11-30',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-20T09:00:00.000Z',
    });
    expect(updated.emoji).toBeUndefined();
    expect(await getAllEntries(database)).toEqual([updated]);
  });

  it('will not resurrect a deleted entry by editing it', async () => {
    const entry = await add('Gone soon');
    await deleteEntry(entry.id, database);
    await expect(updateEntry(entry.id, { content: 'Back', entryDate: '2026-12-12' }, { database })).rejects.toThrow(
      'no longer exists',
    );
    expect(await getAllEntries(database)).toEqual([]);
  });

  it('deletes one entry or all of them', async () => {
    const first = await add('One');
    await add('Two');
    await deleteEntry(first.id, database);
    expect((await getAllEntries(database)).map((e) => e.content)).toEqual(['Two']);
    await deleteAllEntries(database);
    expect(await getAllEntries(database)).toEqual([]);
  });

  it('keeps a past date while recording when it was written', async () => {
    const entry = await add('Old memory', '2020-05-04', undefined, new Date('2026-12-12T08:00:00Z'));
    expect(entry.entryDate).toBe('2020-05-04');
    expect(entry.createdAt.startsWith('2026-12-12')).toBe(true);
  });
});

describe('retrieval', () => {
  beforeEach(async () => {
    await add('Morning walk', '2026-12-05', undefined, new Date('2026-12-05T07:00:00Z'));
    await add('Evening SWIM', '2026-12-05', '🏊', new Date('2026-12-05T19:00:00Z'));
    await add('New year', '2027-01-01');
    await add('Last of November', '2026-11-30');
    await add('Last of December', '2026-12-31');
  });

  it('survives reopening the database', async () => {
    database.close();
    const reopened = new TinyWinsDB(database.name);
    expect(await getAllEntries(reopened)).toHaveLength(5);
    reopened.close();
    await database.open();
  });

  it('returns newest first, by day then writing time', async () => {
    expect((await getAllEntries(database)).map((e) => e.content)).toEqual([
      'New year',
      'Last of December',
      'Evening SWIM',
      'Morning walk',
      'Last of November',
    ]);
  });

  it('retrieves several entries on one date', async () => {
    expect((await getEntriesByDate('2026-12-05', database)).map((e) => e.content)).toEqual([
      'Evening SWIM',
      'Morning walk',
    ]);
    expect(await getEntriesByDate('2026-12-06', database)).toEqual([]);
    expect(await getEntriesByDate('nonsense', database)).toEqual([]);
  });

  it('groups by month including both edges', async () => {
    expect((await getEntriesByMonth('2026-12', database)).map((e) => e.entryDate)).toEqual([
      '2026-12-31',
      '2026-12-05',
      '2026-12-05',
    ]);
    expect(await getEntriesByMonth('2026-11', database)).toHaveLength(1);
  });

  it('searches without regard to case, and handles no results', async () => {
    expect((await findEntries('swim', database)).map((e) => e.content)).toEqual(['Evening SWIM']);
    expect(await findEntries('  LAST of ', database)).toHaveLength(2);
    expect(await findEntries('🏊', database)).toHaveLength(1);
    expect(await findEntries('zebra', database)).toEqual([]);
    expect(await findEntries('', database)).toHaveLength(5);
  });

  it('calculates monthly totals and distinct days from stored entries', async () => {
    expect(await getMonthlyStats('2026-12', database)).toEqual({
      total: 3,
      daysWithEntries: 2,
      firstDate: '2026-12-05',
      lastDate: '2026-12-31',
      topEmojis: [{ emoji: '🏊', count: 1 }],
    });
  });

  it('handles a month without entries', async () => {
    expect(await getMonthlyStats('2025-03', database)).toEqual({
      total: 0,
      daysWithEntries: 0,
      firstDate: null,
      lastDate: null,
      topEmojis: [],
    });
    expect(pickMemory(await getEntriesByMonth('2025-03', database))).toBeNull();
  });

  it('picks a real memory from the month, different from the one shown', async () => {
    const month = await getEntriesByMonth('2026-12', database);
    for (const roll of [0, 0.34, 0.67, 0.999999]) {
      expect(month).toContainEqual(pickMemory(month, undefined, () => roll));
      expect(pickMemory(month, month[0]!.id, () => roll)?.id).not.toBe(month[0]!.id);
    }
    expect(pickMemory([month[0]!], month[0]!.id)).toEqual(month[0]);
  });

  it('hides damaged records and counts them', async () => {
    await database.entries.bulkAdd([{ id: 'broken' }, { id: 'also', content: 5 }] as never[]);
    const journal = await loadJournal(database);
    expect(journal.entries).toHaveLength(5);
    expect(journal.unreadable).toBe(2);
  });
});
