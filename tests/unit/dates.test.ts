import { afterEach, describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysInMonth,
  greetingFor,
  isDateKey,
  isMonthKey,
  monthGrid,
  parseDateKey,
  sameDayInMonth,
  toDateKey,
} from '../../src/lib/dates';

const originalZone = process.env.TZ;
afterEach(() => {
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe('local calendar dates', () => {
  // Far east and far west of UTC, where toISOString() would report another day.
  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Los_Angeles', 'Asia/Manila', 'America/Havana'])(
    'keeps the local day in %s',
    (zone) => {
      process.env.TZ = zone;
      expect(toDateKey(new Date(2026, 11, 12, 0, 0, 1))).toBe('2026-12-12');
      expect(toDateKey(new Date(2026, 11, 12, 23, 59, 59))).toBe('2026-12-12');
      expect(toDateKey(parseDateKey('2026-03-08'))).toBe('2026-03-08');
      expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
      expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    },
  );

  it('really does switch time zone in this test run', () => {
    process.env.TZ = 'Pacific/Kiritimati';
    expect(new Date(Date.UTC(2026, 0, 1, 12)).getDate()).toBe(2);
  });

  it('rejects impossible or malformed dates', () => {
    for (const bad of ['2026-02-29', '2026-13-01', '2026-00-10', '26-01-01', '2026-1-1', '', null, 20260101])
      expect(isDateKey(bad), String(bad)).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isMonthKey('2026-12')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
  });

  it('does month arithmetic across years and short months', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(sameDayInMonth('2026-01-31', '2026-02')).toBe('2026-02-28');
  });

  it('builds a Sunday-first month grid', () => {
    const weeks = monthGrid('2026-12'); // 1 December 2026 is a Tuesday
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('greets by time of day', () => {
    expect(greetingFor(new Date(2026, 0, 1, 9))).toBe('Good morning');
    expect(greetingFor(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(greetingFor(new Date(2026, 0, 1, 2))).toBe('Good evening');
  });
});
