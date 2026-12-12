import { useId, useRef, useState, type FormEvent } from 'react';
import { createEntry, newId, updateEntry } from '../data/entries';
import { MAX_CONTENT_LENGTH, type Entry } from '../data/types';
import { formatMediumDate, isDateKey } from '../lib/dates';
import { errorMessage, useActions } from './actions';
import { EmojiPicker } from './EmojiPicker';
import { Modal } from './Modal';

interface Props {
  /** The entry being edited; absent when adding a new one. */
  entry?: Entry;
  initialDate: string;
  onClose: () => void;
}

export function EntryDialog({ entry, initialDate, onClose }: Props) {
  const { today, notify } = useActions();
  const [content, setContent] = useState(entry?.content ?? '');
  const [emoji, setEmoji] = useState(entry?.emoji ?? '');
  const [date, setDate] = useState(entry?.entryDate ?? initialDate);
  const [error, setError] = useState<{ field: 'content' | 'date' | 'form'; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const submitting = useRef(false);
  const [id] = useState(() => entry?.id ?? newId());
  const ids = { content: useId(), date: useId(), error: useId() };

  // An imported entry may already sit in the future; editing it must stay possible.
  const latest = entry && entry.entryDate > today ? entry.entryDate : today;
  const dirty =
    content !== (entry?.content ?? '') ||
    emoji !== (entry?.emoji ?? '') ||
    date !== (entry?.entryDate ?? initialDate);

  function close() {
    if (submitting.current) return;
    if (dirty && content.trim() && !confirmingDiscard) setConfirmingDiscard(true);
    else onClose();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    // A ref, because two clicks can arrive before React re-renders the disabled button.
    if (submitting.current) return;
    if (!content.trim()) return setError({ field: 'content', message: 'Write a few words about your win first.' });
    if (!isDateKey(date)) return setError({ field: 'date', message: 'Choose a date.' });
    if (date > latest) return setError({ field: 'date', message: 'Choose today or an earlier day.' });

    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      const input = { content, emoji, entryDate: date };
      if (entry) await updateEntry(entry.id, input);
      else {
        await createEntry(input, { id });
        // Asks the browser not to evict the journal when space runs low.
        void navigator.storage?.persist?.().catch(() => false);
      }
      const where = date === today ? '' : ` to ${formatMediumDate(date)}`;
      notify(entry ? 'Changes saved.' : `Saved${where}. Little things count.`);
      onClose();
    } catch (cause) {
      submitting.current = false;
      setSaving(false);
      setError({ field: 'form', message: errorMessage(cause, 'Couldn’t save. Your words are still here; please try again.') });
    }
  }

  return (
    <Modal title={entry ? 'Edit this win' : 'A little win'} onClose={close}>
      <form
        onSubmit={save}
        noValidate
        className="space-y-4"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          }
        }}
      >
        <div>
          <label htmlFor={ids.content} className="sr-only">
            What happened?
          </label>
          <textarea
            id={ids.content}
            data-autofocus
            rows={3}
            maxLength={MAX_CONTENT_LENGTH}
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              setConfirmingDiscard(false);
              setError(null);
            }}
            placeholder="What’s one little thing worth remembering?"
            aria-invalid={error?.field === 'content'}
            aria-describedby={error?.field === 'content' ? ids.error : undefined}
            className="field placeholder:text-soft resize-y leading-relaxed"
          />
          {content.length > MAX_CONTENT_LENGTH - 200 && (
            <p className="text-soft mt-1 text-right text-xs">
              {MAX_CONTENT_LENGTH - content.length} characters left
            </p>
          )}
        </div>

        <EmojiPicker value={emoji} onChange={setEmoji} />

        <div className="flex items-center gap-3">
          <label htmlFor={ids.date} className="text-sm font-semibold">
            Date
          </label>
          <input
            id={ids.date}
            type="date"
            value={date}
            max={latest}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
            aria-invalid={error?.field === 'date'}
            aria-describedby={error?.field === 'date' ? ids.error : undefined}
            className="field min-w-0 flex-1 py-2"
          />
        </div>

        {error && (
          <p id={ids.error} role="alert" className="bg-danger-tint text-danger rounded-soft px-3.5 py-2.5 text-sm">
            {error.message}
          </p>
        )}

        {confirmingDiscard ? (
          // Keyed so React never turns "Keep writing" into the Save button mid-click,
          // which would submit the form.
          <div key="discard" role="alert" className="bg-tint rounded-soft flex flex-wrap items-center justify-end gap-2 p-3">
            <p className="mr-auto text-sm font-semibold">Discard what you’ve written?</p>
            <button type="button" className="btn-quiet" onClick={() => setConfirmingDiscard(false)}>
              Keep writing
            </button>
            <button type="button" className="btn-danger" onClick={onClose}>
              Discard
            </button>
          </div>
        ) : (
          <div key="actions" className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-quiet" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={saving}>
              {saving ? 'Saving…' : entry ? 'Save changes' : 'Save'}
            </button>
          </div>
        )}
      </form>
    </Modal>
  );
}
