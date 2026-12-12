import { liveQuery, type Subscription } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../data/db';
import { loadJournal, type Journal } from '../data/entries';

type State = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & Journal);

/** The whole journal, kept current after every write, including writes from other tabs. */
export function useJournal(): State {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let subscription: Subscription | undefined;
    const fail = (error: unknown) => {
      console.warn('Could not open the journal', error);
      if (!cancelled) setState({ status: 'error' });
    };
    // Open explicitly: liveQuery swallows "database closed" errors, so a blocked
    // database would otherwise look like loading forever.
    db.open().then(() => {
      if (cancelled) return;
      subscription = liveQuery(() => loadJournal()).subscribe({
        next: (journal) => setState({ status: 'ready', ...journal }),
        error: fail,
      });
    }, fail);
    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  return state;
}
