import { isDateKey } from '../lib/dates';

export interface Entry {
  id: string;
  content: string;
  emoji?: string;
  /** When the entry was written (ISO instant). Never changes. */
  createdAt: string;
  /** The local calendar day the win belongs to (`YYYY-MM-DD`). */
  entryDate: string;
  updatedAt: string;
}

/** The fields a person can set. */
export interface EntryInput {
  content: string;
  emoji?: string;
  entryDate: string;
}

export const MAX_CONTENT_LENGTH = 2000;
export const MAX_EMOJI_LENGTH = 16;
export const MAX_ID_LENGTH = 200;

/** An error whose message is safe and helpful to show to the person. */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}

const isInstant = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));

/** Returns why a stored or imported record is unusable, or `null` when it is fine. */
export function entryProblem(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'is not an entry';
  const e = value as Record<string, unknown>;
  if (typeof e.id !== 'string' || !e.id.trim() || e.id.length > MAX_ID_LENGTH) return 'has a missing or invalid id';
  if (typeof e.content !== 'string' || !e.content.trim()) return 'has no text';
  if (e.content.length > MAX_CONTENT_LENGTH) return `has text longer than ${MAX_CONTENT_LENGTH} characters`;
  if (e.emoji !== undefined && (typeof e.emoji !== 'string' || e.emoji.length > MAX_EMOJI_LENGTH))
    return 'has an invalid emoji';
  if (!isDateKey(e.entryDate)) return 'has an invalid entry date';
  if (!isInstant(e.createdAt)) return 'has an invalid creation time';
  if (!isInstant(e.updatedAt)) return 'has an invalid update time';
  return null;
}

export const isEntry = (value: unknown): value is Entry => entryProblem(value) === null;

/** Copies only the known fields, so unknown data never gets into the database. */
export function cleanEntry(e: Entry): Entry {
  return {
    id: e.id,
    content: e.content,
    ...(e.emoji ? { emoji: e.emoji } : {}),
    createdAt: e.createdAt,
    entryDate: e.entryDate,
    updatedAt: e.updatedAt,
  };
}
