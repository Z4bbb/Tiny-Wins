import { createContext, useContext } from 'react';
import type { Entry } from '../data/types';

export interface Actions {
  /** Today's local date key. */
  today: string;
  addEntry: (date?: string) => void;
  editEntry: (entry: Entry) => void;
  deleteEntry: (entry: Entry) => void;
  notify: (message: string) => void;
}

export const ActionsContext = createContext<Actions | null>(null);

export function useActions(): Actions {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error('ActionsContext is missing');
  return actions;
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.name === 'UserFacingError') return error.message;
  console.warn(error);
  const name = (error as { name?: string; inner?: { name?: string } } | null)?.inner?.name ?? (error as Error)?.name;
  if (name === 'QuotaExceededError') return 'Your device is out of storage space. Free some up and try again.';
  return fallback;
}
