import Dexie, { type Table } from 'dexie';
import type { Entry } from './types';

export class TinyWinsDB extends Dexie {
  entries!: Table<Entry, string>;

  constructor(name = 'tiny-wins') {
    super(name);
    // To change the schema, add a new version() block; never edit a released one.
    this.version(1).stores({ entries: 'id, entryDate' });
  }
}

export const db = new TinyWinsDB();
