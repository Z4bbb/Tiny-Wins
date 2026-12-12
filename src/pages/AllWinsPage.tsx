import { Search } from 'lucide-react';
import { useState } from 'react';
import { useActions } from '../components/actions';
import { EntryList } from '../components/EntryList';
import { AddButton, EmptyState, PageHeader } from '../components/layout';
import { entriesInMonth, monthsWithEntries, searchEntries } from '../data/queries';
import type { Entry } from '../data/types';
import { formatLongDate, formatMonth } from '../lib/dates';

const PAGE_SIZE = 60;

export function AllWinsPage({ entries }: { entries: Entry[] }) {
  const { addEntry } = useActions();
  const [query, setQuery] = useState('');
  const [monthChoice, setMonth] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const months = monthsWithEntries(entries);
  // If the last entry of the filtered month is deleted, fall back to everything.
  const month = months.includes(monthChoice) ? monthChoice : '';
  const matches = searchEntries(month ? entriesInMonth(entries, month) : entries, query);
  const filtering = Boolean(query.trim() || month);

  const groups = new Map<string, Entry[]>();
  for (const entry of matches.slice(0, limit)) {
    const group = groups.get(entry.entryDate);
    if (group) group.push(entry);
    else groups.set(entry.entryDate, [entry]);
  }

  const clear = () => {
    setQuery('');
    setMonth('');
  };

  return (
    <>
      <PageHeader title="All wins">
        <p className="text-soft mt-3">Every little thing you’ve kept, newest first.</p>
      </PageHeader>

      {entries.length === 0 ? (
        <EmptyState action={<AddButton onClick={() => addEntry()} />}>
          Your collection starts with one small thing. Add it whenever you like.
        </EmptyState>
      ) : (
        <>
          <div role="search" className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={18} className="text-soft absolute top-1/2 left-3.5 -translate-y-1/2" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(PAGE_SIZE);
                }}
                aria-label="Search your wins"
                placeholder="Search your wins"
                className="field placeholder:text-soft min-h-11 pl-10"
              />
            </div>
            <select
              value={month}
              onChange={(event) => {
                setMonth(event.target.value);
                setLimit(PAGE_SIZE);
              }}
              aria-label="Filter by month"
              className="field min-h-11 sm:w-52"
            >
              <option value="">All months</option>
              {months.map((key) => (
                <option key={key} value={key}>
                  {formatMonth(key)}
                </option>
              ))}
            </select>
          </div>

          <p role="status" className="text-soft mt-3 text-sm">
            {matches.length} {matches.length === 1 ? 'win' : 'wins'}
            {filtering ? ' found' : ''}
          </p>

          {matches.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                action={
                  <button type="button" className="btn-quiet" onClick={clear}>
                    Clear search and filter
                  </button>
                }
              >
                No wins match that. Try another word or month.
              </EmptyState>
            </div>
          ) : (
            [...groups].map(([date, group]) => (
              <section key={date} className="mt-7">
                <h2 className="eyebrow mb-2">{formatLongDate(date)}</h2>
                <EntryList entries={group} />
              </section>
            ))
          )}

          {matches.length > limit && (
            <button type="button" className="btn-quiet mx-auto mt-8 flex" onClick={() => setLimit(limit + PAGE_SIZE)}>
              Show more
            </button>
          )}

          <AddButton onClick={() => addEntry()} className="mt-10" />
        </>
      )}
    </>
  );
}
