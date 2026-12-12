import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionsContext, type Actions } from './components/actions';
import { AppShell } from './components/AppShell';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EntryDialog } from './components/EntryDialog';
import { UpdatePrompt } from './components/UpdatePrompt';
import { deleteEntry } from './data/entries';
import type { Entry } from './data/types';
import { useJournal } from './hooks/useJournal';
import { useNow } from './hooks/useNow';
import { useRoute, type Page } from './hooks/useRoute';
import { toDateKey } from './lib/dates';
import { AllWinsPage } from './pages/AllWinsPage';
import { CalendarPage } from './pages/CalendarPage';
import { DataPage } from './pages/DataPage';
import { HomePage } from './pages/HomePage';
import { RecapPage } from './pages/RecapPage';

const TITLES: Record<Page, string> = {
  home: 'Tiny Wins',
  calendar: 'Calendar · Tiny Wins',
  wins: 'All wins · Tiny Wins',
  recap: 'Monthly recap · Tiny Wins',
  data: 'Your data · Tiny Wins',
};

type DialogState =
  | { kind: 'add'; date: string }
  | { kind: 'edit'; entry: Entry }
  | { kind: 'delete'; entry: Entry }
  | null;

export function App() {
  const route = useRoute();
  const journal = useJournal();
  const now = useNow();
  const today = toDateKey(now);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);

  const notify = useCallback((message: string) => setToast({ message, key: Date.now() }), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const actions = useMemo<Actions>(
    () => ({
      today,
      addEntry: (date = today) => setDialog({ kind: 'add', date }),
      editEntry: (entry) => setDialog({ kind: 'edit', entry }),
      deleteEntry: (entry) => setDialog({ kind: 'delete', entry }),
      notify,
    }),
    [today, notify],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // On navigation: name the tab, scroll up, and move focus to the new page's heading.
  const previousPage = useRef(route.page);
  useEffect(() => {
    document.title = TITLES[route.page];
    if (previousPage.current === route.page) return;
    previousPage.current = route.page;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [route.page]);

  function page() {
    if (journal.status === 'loading')
      return (
        <p role="status" className="text-soft py-20 text-center">
          Opening your journal…
        </p>
      );
    if (journal.status === 'error')
      return (
        <div role="alert" className="py-16 text-center">
          <h1 className="text-2xl font-semibold">Your journal couldn’t be opened</h1>
          <p className="text-soft mx-auto mt-3 max-w-md leading-relaxed">
            The browser blocked local storage. This can happen in private browsing or when the device is full. Nothing
            has been deleted.
          </p>
          <button type="button" className="btn-primary mt-6" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      );

    const { entries, unreadable } = journal;
    switch (route.page) {
      case 'calendar':
        return <CalendarPage entries={entries} date={route.date} />;
      case 'wins':
        return <AllWinsPage entries={entries} />;
      case 'recap':
        return <RecapPage entries={entries} month={route.month} />;
      case 'data':
        return <DataPage entries={entries} unreadable={unreadable} />;
      default:
        return <HomePage entries={entries} now={now} />;
    }
  }

  return (
    <ActionsContext.Provider value={actions}>
      <AppShell page={route.page}>
        <UpdatePrompt />
        {page()}
      </AppShell>

      {(dialog?.kind === 'add' || dialog?.kind === 'edit') && (
        <EntryDialog
          entry={dialog.kind === 'edit' ? dialog.entry : undefined}
          initialDate={dialog.kind === 'add' ? dialog.date : dialog.entry.entryDate}
          onClose={closeDialog}
        />
      )}

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete this win?"
          confirmLabel="Delete"
          onCancel={closeDialog}
          onConfirm={async () => {
            await deleteEntry(dialog.entry.id);
            closeDialog();
            notify('Win deleted.');
            // The button that opened this dialog is about to disappear with its entry.
            window.setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }));
          }}
        >
          <p className="text-ink line-clamp-4 break-words">“{dialog.entry.content}”</p>
          <p>This can’t be undone.</p>
        </ConfirmDialog>
      )}

      <div
        role="status"
        data-testid="toast"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-20 flex justify-center md:bottom-8 md:left-56"
      >
        {toast && (
          <p key={toast.key} className="rise bg-ink rounded-full px-5 py-3 text-center text-sm font-semibold text-white">
            {toast.message}
          </p>
        )}
      </div>
    </ActionsContext.Provider>
  );
}
