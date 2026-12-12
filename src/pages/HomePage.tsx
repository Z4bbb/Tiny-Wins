import { useActions } from '../components/actions';
import { EntryList } from '../components/EntryList';
import { AddButton, EmptyState, PageHeader } from '../components/layout';
import { entriesOnDate, monthlyStats } from '../data/queries';
import type { Entry } from '../data/types';
import { formatLongDate, formatMonthName, greetingFor, monthOf } from '../lib/dates';

const MAX_DOTS = 40;

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function HomePage({ entries, now }: { entries: Entry[]; now: Date }) {
  const { today, addEntry } = useActions();
  const todays = entriesOnDate(entries, today);
  const earlier = entries.filter((e) => e.entryDate < today).slice(0, 3);
  const month = monthOf(today);
  const stats = monthlyStats(entries, month);

  return (
    <>
      <PageHeader eyebrow={formatLongDate(today)} title={`${greetingFor(now)}.`}>
        <p className="text-soft mt-3 text-lg leading-relaxed">Little things count. Keep one here.</p>
        <AddButton onClick={() => addEntry(today)} className="mt-6 min-h-13 w-full px-7 text-base sm:w-auto" />
      </PageHeader>

      <section aria-labelledby="today-title" className="mt-10">
        <h2 id="today-title" className="section-title mb-3">
          Today
        </h2>
        {todays.length > 0 ? (
          <EntryList entries={todays} />
        ) : (
          <EmptyState>Nothing recorded just yet. That’s okay. There’s always room for a little win.</EmptyState>
        )}
      </section>

      <section aria-label="This month" className="bg-tint rounded-panel mt-10 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm leading-relaxed font-semibold">
            {stats.total === 0
              ? `${formatMonthName(month)} has plenty of room.`
              : `${count(stats.total, 'little win')} in ${formatMonthName(month)}, across ${count(stats.daysWithEntries, 'day')}.`}
          </p>
          <a href="#/recap" className="text-link text-sm">
            Monthly recap
          </a>
        </div>
        {/* One dot per win gathered: a collection, not a target or a streak. */}
        {stats.total > 0 && (
          <div aria-hidden className="mt-3 flex flex-wrap items-center gap-1.5">
            {Array.from({ length: Math.min(stats.total, MAX_DOTS) }, (_, i) => (
              <span key={i} className="bg-sage size-2 rounded-full" />
            ))}
            {stats.total > MAX_DOTS && <span className="text-soft text-xs">+{stats.total - MAX_DOTS}</span>}
          </div>
        )}
      </section>

      {earlier.length > 0 && (
        <section aria-labelledby="earlier-title" className="mt-10">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="earlier-title" className="section-title">
              Looking back
            </h2>
            <a href="#/wins" className="text-link text-sm">
              See all wins
            </a>
          </div>
          <EntryList entries={earlier} showDate />
        </section>
      )}
    </>
  );
}
