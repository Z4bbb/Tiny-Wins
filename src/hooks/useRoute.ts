import { useSyncExternalStore } from 'react';
import { isDateKey, isMonthKey } from '../lib/dates';

export type Page = 'home' | 'calendar' | 'wins' | 'recap' | 'data';

export interface Route {
  page: Page;
  /** Selected calendar day, if the URL names a valid one. */
  date?: string;
  /** Selected recap month, if the URL names a valid one. */
  month?: string;
}

/** Hash routing: refresh and Back work, offline and on any static host, with no rewrites. */
export function parseRoute(hash: string): Route {
  const [page, param] = hash.replace(/^#\/?/, '').split('/');
  switch (page) {
    case 'calendar':
      return { page, ...(isDateKey(param) ? { date: param } : {}) };
    case 'recap':
      return { page, ...(isMonthKey(param) ? { month: param } : {}) };
    case 'wins':
    case 'data':
      return { page };
    default:
      return { page: 'home' };
  }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}

/** Changes the URL without adding a history entry (used when stepping through days). */
export function replaceHash(hash: string) {
  window.history.replaceState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
