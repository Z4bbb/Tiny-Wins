import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useActions } from '../components/actions';
import { EntryList } from '../components/EntryList';
import { AddButton, EmptyState, MonthSwitcher, PageHeader } from '../components/layout';
import { countByDate, entriesOnDate } from '../data/queries';
import type { Entry } from '../data/types';
import { replaceHash } from '../hooks/useRoute';
import {
  addDays,
  addMonths,
  formatDayMonth,
  formatLongDate,
  formatMonth,
  monthGrid,
  monthOf,
  parseDateKey,
  sameDayInMonth,
} from '../lib/dates';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function CalendarPage({ entries, date }: { entries: Entry[]; date?: string }) {
  const { today, addEntry } = useActions();
  const selected = date ?? today;
  const month = monthOf(selected);
  const counts = countByDate(entries);
  const dayEntries = entriesOnDate(entries, selected);
  const grid = useRef<HTMLTableElement>(null);
  const moveFocus = useRef(false);

  const select = (next: string) => replaceHash(`#/calendar/${next}`);
  const showMonth = (offset: number) => select(sameDayInMonth(selected, addMonths(month, offset)));

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${selected}"]`)?.focus();
  }, [selected]);

  function onKeyDown(event: KeyboardEvent) {
    const weekday = parseDateKey(selected).getDay();
    const targets: Record<string, () => string> = {
      ArrowLeft: () => addDays(selected, -1),
      ArrowRight: () => addDays(selected, 1),
      ArrowUp: () => addDays(selected, -7),
      ArrowDown: () => addDays(selected, 7),
      Home: () => addDays(selected, -weekday),
      End: () => addDays(selected, 6 - weekday),
      PageUp: () => sameDayInMonth(selected, addMonths(month, -1)),
      PageDown: () => sameDayInMonth(selected, addMonths(month, 1)),
    };
    const target = targets[event.key];
    if (!target || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    moveFocus.current = true;
    select(target());
  }

  return (
    <>
      <PageHeader title="Calendar" />

      <MonthSwitcher label={formatMonth(month)} onPrevious={() => showMonth(-1)} onNext={() => showMonth(1)}>
        {selected !== today && (
          <button type="button" className="btn-quiet mr-1" onClick={() => select(today)}>
            Today
          </button>
        )}
      </MonthSwitcher>

      <table ref={grid} role="grid" aria-label={formatMonth(month)} className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col" abbr={day} className="text-soft pb-2 text-xs font-semibold">
                {day.slice(0, 3)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody onKeyDown={onKeyDown}>
          {monthGrid(month).map((week, row) => (
            <tr key={row} className="border-line border-t">
              {week.map((day, column) => {
                if (!day) return <td key={column} />;
                const wins = counts.get(day) ?? 0;
                const isSelected = day === selected;
                const isToday = day === today;
                return (
                  <td key={column} aria-selected={isSelected} className="p-0.5 text-center">
                    <button
                      type="button"
                      data-date={day}
                      data-wins={wins}
                      tabIndex={isSelected ? 0 : -1}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={`${formatLongDate(day)}${isToday ? ', today' : ''}${wins ? `, ${wins} win${wins === 1 ? '' : 's'}` : ''}`}
                      onClick={() => select(day)}
                      className={`rounded-soft flex h-12 w-full flex-col items-center justify-center gap-1 border text-sm sm:h-14 ${
                        isSelected
                          ? 'border-moss bg-moss text-white'
                          : `hover:bg-tint ${isToday ? 'border-moss font-bold' : 'border-transparent'} ${wins ? 'bg-tint' : ''}`
                      }`}
                    >
                      {Number(day.slice(8))}
                      <span aria-hidden className="flex h-1.5 gap-0.5">
                        {Array.from({ length: Math.min(wins, 3) }, (_, i) => (
                          <span key={i} className={`size-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-moss'}`} />
                        ))}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <section aria-labelledby="day-title" className="mt-10">
        <h2 id="day-title" className="section-title mb-3" aria-live="polite">
          {formatDayMonth(selected)}
        </h2>
        {dayEntries.length > 0 ? (
          <>
            <EntryList entries={dayEntries} />
            {selected <= today && <AddButton onClick={() => addEntry(selected)} className="mt-5" />}
          </>
        ) : selected > today ? (
          <EmptyState>This day hasn’t happened yet.</EmptyState>
        ) : (
          <EmptyState action={<AddButton onClick={() => addEntry(selected)} />}>
            Nothing written down for this day, and that’s perfectly fine.
          </EmptyState>
        )}
      </section>
    </>
  );
}
