import { Pencil, Trash2 } from 'lucide-react';
import type { Entry } from '../data/types';
import { formatMediumDate } from '../lib/dates';
import { useActions } from './actions';

const snippet = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

export function EntryList({ entries, showDate = false }: { entries: Entry[]; showDate?: boolean }) {
  const { editEntry, deleteEntry } = useActions();

  return (
    <ul className="divide-line border-line divide-y border-y">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3 py-3.5">
          <span aria-hidden={!entry.emoji} className="mt-1.5 flex size-8 shrink-0 items-center justify-center text-xl">
            {entry.emoji || <span className="bg-sage size-1.5 rounded-full" />}
          </span>
          <div className="min-w-0 flex-1 pt-2">
            <p className="leading-relaxed break-words whitespace-pre-wrap">{entry.content}</p>
            {showDate && (
              <p className="text-soft mt-1 text-xs">
                <time dateTime={entry.entryDate}>{formatMediumDate(entry.entryDate)}</time>
              </p>
            )}
          </div>
          <div className="-mr-2 flex shrink-0">
            <button
              type="button"
              className="icon-btn"
              onClick={() => editEntry(entry)}
              aria-label={`Edit: ${snippet(entry.content)}`}
              title="Edit"
            >
              <Pencil size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => deleteEntry(entry)}
              aria-label={`Delete: ${snippet(entry.content)}`}
              title="Delete"
            >
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
