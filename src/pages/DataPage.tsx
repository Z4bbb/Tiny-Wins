import { Download, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { errorMessage, useActions } from '../components/actions';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PageHeader } from '../components/layout';
import {
  createBackup,
  MAX_BACKUP_BYTES,
  mergeBackup,
  parseBackup,
  planMerge,
  replaceWithBackup,
  type Backup,
} from '../data/backup';
import { deleteAllEntries } from '../data/entries';
import type { Entry } from '../data/types';
import { formatMediumDate, toDateKey } from '../lib/dates';

const wins = (n: number) => `${n} ${n === 1 ? 'win' : 'wins'}`;

async function downloadBackup(): Promise<number> {
  const backup = await createBackup();
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tiny-wins-backup-${toDateKey(new Date())}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking immediately can cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return backup.entries.length;
}

export function DataPage({ entries, unreadable }: { entries: Entry[]; unreadable: number }) {
  const { notify } = useActions();
  const [error, setError] = useState<{ area: 'export' | 'import'; message: string } | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [confirming, setConfirming] = useState<'replace' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const plan = pending ? planMerge(entries, pending.entries) : null;

  async function exportNow() {
    setError(null);
    try {
      const total = await downloadBackup();
      notify(`Backup of ${wins(total)} created. Check your downloads.`);
    } catch (cause) {
      setError({ area: 'export', message: errorMessage(cause, 'The backup couldn’t be created. Please try again.') });
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again still triggers a change.
    event.target.value = '';
    if (!file) return;
    setError(null);
    setPending(null);
    try {
      if (file.size > MAX_BACKUP_BYTES)
        return setError({ area: 'import', message: 'That file is too large to be a Tiny Wins backup (over 10 MB).' });
      setPending(parseBackup(await file.text()));
    } catch (cause) {
      setError({ area: 'import', message: errorMessage(cause, 'That file couldn’t be read.') });
    }
  }

  function finishImport(message: string) {
    setPending(null);
    setConfirming(null);
    notify(message);
    document.getElementById('main')?.focus();
  }

  async function merge() {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await mergeBackup(pending);
      finishImport(`Imported ${wins(result.toAdd.length)}.`);
    } catch (cause) {
      setError({ area: 'import', message: errorMessage(cause, 'The import failed, so nothing was changed.') });
    } finally {
      setBusy(false);
    }
  }

  const alert = (area: 'export' | 'import') =>
    error?.area === area && (
      <p role="alert" className="bg-danger-tint text-danger rounded-soft mt-4 px-3.5 py-2.5 text-sm">
        {error.message}
      </p>
    );

  return (
    <>
      <PageHeader title="Your data">
        <p className="text-soft mt-3 leading-relaxed">
          Your journal lives only in this browser, on this device. There is no account and no server, and nothing is
          sent anywhere.
        </p>
      </PageHeader>

      <div className="bg-tint rounded-panel p-5 text-sm leading-relaxed">
        <p className="font-semibold">Good to know</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Browser storage is not encrypted. Anyone who can use this device and browser can read your entries.</li>
          <li>Clearing your browser or site data erases the journal. So can private browsing when you close it.</li>
          <li>Backup files are plain text. Keep them somewhere you trust.</li>
        </ul>
      </div>

      {unreadable > 0 && (
        <p role="alert" className="bg-danger-tint text-danger rounded-soft mt-4 px-4 py-3 text-sm">
          {unreadable} stored {unreadable === 1 ? 'record is' : 'records are'} damaged. They are left out of the app and
          out of backups, and stay in storage until you delete all data.
        </p>
      )}

      <section aria-labelledby="export-title" className="border-line mt-8 border-t pt-6">
        <h2 id="export-title" className="section-title">
          Back up
        </h2>
        <p className="text-soft mt-1 mb-4 text-sm">Save {wins(entries.length)} to a file you keep.</p>
        <button type="button" className="btn-primary" onClick={exportNow}>
          <Download size={16} aria-hidden />
          Export backup
        </button>
        {alert('export')}
      </section>

      <section aria-labelledby="import-title" className="border-line mt-8 border-t pt-6">
        <h2 id="import-title" className="section-title">
          Restore
        </h2>
        <p className="text-soft mt-1 mb-4 text-sm">
          Choose a Tiny Wins backup. You’ll see what’s in it before anything changes.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          onChange={chooseFile}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          data-testid="import-file"
        />
        <button type="button" className="btn-quiet" onClick={() => fileInput.current?.click()}>
          <Upload size={16} aria-hidden />
          Choose backup file
        </button>
        {alert('import')}

        {pending && plan && (
          <div role="region" aria-label="Backup preview" className="border-line bg-surface rounded-panel mt-5 border p-5">
            <p className="font-semibold">
              Backup from {formatMediumDate(toDateKey(new Date(pending.exportedAt)))} with {wins(pending.entries.length)}.
            </p>
            {pending.entries.length === 0 ? (
              <p className="text-soft mt-2 text-sm">This backup is empty, so there is nothing to import.</p>
            ) : (
              <ul className="text-soft mt-2 space-y-1 text-sm">
                <li>{wins(plan.toAdd.length)} would be added.</li>
                {plan.alreadyHere > 0 && <li>{wins(plan.alreadyHere)} already in your journal.</li>}
                {plan.keptAsCopies > 0 && (
                  <li>
                    {plan.keptAsCopies} of those {plan.keptAsCopies === 1 ? 'differs' : 'differ'} from an entry you have, so both
                    versions will be kept.
                  </li>
                )}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {plan.toAdd.length > 0 && (
                <button type="button" className="btn-primary" onClick={merge} disabled={busy}>
                  Add to my journal
                </button>
              )}
              {entries.length > 0 && pending.entries.length > 0 && (
                <button type="button" className="btn-quiet" onClick={() => setConfirming('replace')}>
                  Replace my journal…
                </button>
              )}
              <button type="button" className="btn-quiet" onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="delete-title" className="border-line mt-8 border-t pt-6">
        <h2 id="delete-title" className="section-title">
          Delete everything
        </h2>
        <p className="text-soft mt-1 mb-4 text-sm">Permanently remove every entry from this browser.</p>
        <button
          type="button"
          className="btn-quiet text-danger"
          onClick={() => setConfirming('delete')}
          disabled={entries.length === 0 && unreadable === 0}
        >
          <Trash2 size={16} aria-hidden />
          Delete all data
        </button>
      </section>

      {confirming === 'replace' && pending && (
        <ConfirmDialog
          title="Replace your journal?"
          confirmLabel="Replace everything"
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const total = await replaceWithBackup(pending);
            finishImport(`Journal replaced with ${wins(total)}.`);
          }}
        >
          <p>
            The {wins(entries.length)} here now will be permanently removed and replaced by the{' '}
            {wins(pending.entries.length)} in the backup.
          </p>
          <button type="button" className="text-link" onClick={exportNow}>
            Export what you have first
          </button>
        </ConfirmDialog>
      )}

      {confirming === 'delete' && (
        <ConfirmDialog
          title="Delete all data?"
          confirmLabel="Delete everything"
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            await deleteAllEntries();
            setConfirming(null);
            setPending(null);
            notify('All data deleted.');
            document.getElementById('main')?.focus();
          }}
        >
          <p>This permanently removes all {wins(entries.length)} from this browser. It can’t be undone.</p>
          {entries.length > 0 && (
            <button type="button" className="text-link" onClick={exportNow}>
              Export a backup first
            </button>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
