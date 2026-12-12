import { Shuffle } from 'lucide-react';
import { useState } from 'react';
import { useActions } from '../components/actions';
import { EntryList } from '../components/EntryList';
import { AddButton, EmptyState, MonthSwitcher, PageHeader } from '../components/layout';
import { entriesInMonth, monthlyStats, monthsWithEntries, pickMemory } from '../data/queries';
import type { Entry } from '../data/types';
import { replaceHash } from '../hooks/useRoute';
import { addMonths, formatDayMonth, formatMonth, formatMonthName, formatShortDate, monthOf } from '../lib/dates';

export function RecapPage({ entries, month: requested }: { entries: Entry[]; month?: string }) {
  const { today } = useActions();
  const current = monthOf(today);
  const month = requested ?? current;
  const newest = monthsWithEntries(entries)[0] ?? current;
  const latest = newest > current ? newest : current;
  const show = (offset: number) => replaceHash(`#/recap/${addMonths(month, offset)}`);

  return (
    <>
      <PageHeader title="Monthly recap">
        <p className="text-soft mt-3">A quiet look back at what you noticed.</p>
      </PageHeader>
      <MonthSwitcher
        label={formatMonth(month)}
        onPrevious={() => show(-1)}
        onNext={() => show(1)}
        nextDisabled={month >= latest}
      />
      {/* Keyed so each month chooses its own memory. */}
      <MonthRecap key={month} month={month} entries={entries} />
    </>
  );
}

function MonthRecap({ entries, month }: { entries: Entry[]; month: string }) {
  const { today, addEntry } = useActions();
  const inMonth = entriesInMonth(entries, month);
  const stats = monthlyStats(entries, month);
  const [memoryId, setMemoryId] = useState(() => pickMemory(inMonth)?.id);
  const memory = inMonth.find((e) => e.id === memoryId) ?? inMonth[0];
  const name = formatMonthName(month);
  const isCurrent = month === monthOf(today);

  if (!memory || !stats.firstDate || !stats.lastDate) {
    return (
      <EmptyState action={isCurrent ? <AddButton onClick={() => addEntry()} /> : undefined}>
        {isCurrent
          ? `${name} is still unwritten. Whenever something feels worth keeping, it has a place here.`
          : `Nothing was recorded in ${name}. A quiet month is still a month.`}
      </EmptyState>
    );
  }

  // Oldest first, so the month reads like a story.
  const timeline = [...inMonth].reverse();

  return (
    <>
      <dl className="border-line divide-line grid grid-cols-2 divide-x border-y py-5 text-center">
        <div className="flex flex-col-reverse px-2">
          <dt className="text-soft text-sm">{stats.total === 1 ? 'win recorded' : 'wins recorded'}</dt>
          <dd className="text-4xl font-semibold" data-testid="recap-total">
            {stats.total}
          </dd>
        </div>
        <div className="flex flex-col-reverse px-2">
          <dt className="text-soft text-sm">{stats.daysWithEntries === 1 ? 'day with a win' : 'days with a win'}</dt>
          <dd className="text-4xl font-semibold" data-testid="recap-days">
            {stats.daysWithEntries}
          </dd>
        </div>
      </dl>

      <p className="mt-6 text-lg leading-relaxed">
        {stats.total === 1
          ? `You kept one moment from ${name}, on ${formatShortDate(stats.firstDate)}.`
          : stats.firstDate === stats.lastDate
            ? `All ${stats.total} of your ${name} wins are from ${formatShortDate(stats.firstDate)}.`
            : `Your ${name} moments run from ${formatShortDate(stats.firstDate)} to ${formatShortDate(stats.lastDate)}.`}
        {stats.topEmojis.length > 0 && (
          <>
            {' '}
            The emoji you reached for{stats.topEmojis.length === 1 ? '' : ' most'}:{' '}
            {stats.topEmojis.map(({ emoji, count }) => `${emoji}${count > 1 ? ` ×${count}` : ''}`).join(', ')}.
          </>
        )}
      </p>

      <section aria-labelledby="memory-title" className="bg-tint rounded-panel mt-8 p-6 sm:p-8">
        <h2 id="memory-title" className="eyebrow">
          A memory from {name}
        </h2>
        <div aria-live="polite" data-testid="memory">
          <p className="mt-4 text-xl leading-relaxed font-medium break-words whitespace-pre-wrap">
            {memory.emoji && <span className="mr-2">{memory.emoji}</span>}
            {memory.content}
          </p>
          <p className="text-soft mt-3 text-sm">{formatDayMonth(memory.entryDate)}</p>
        </div>
        {inMonth.length > 1 && (
          <button type="button" className="btn-quiet mt-5" onClick={() => setMemoryId(pickMemory(inMonth, memory.id)?.id)}>
            <Shuffle size={16} aria-hidden />
            Another memory
          </button>
        )}
      </section>

      <section aria-labelledby="timeline-title" className="mt-10">
        <h2 id="timeline-title" className="section-title mb-3">
          The month, in order
        </h2>
        <EntryList entries={timeline} showDate />
      </section>
    </>
  );
}
