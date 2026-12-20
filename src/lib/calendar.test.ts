import { describe, it, expect } from 'vitest';
import { dayKey, eventDayKeys, groupByDay, todaysEvents, monthGrid, formatTimeRange, type CalendarEvent } from './calendar';

const TZ = 'America/New_York';
const ev = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'x', title: 'Stop', location: '1 Main St', allDay: false,
  start: '2026-09-04T20:00:00.000Z', end: '2026-09-05T00:00:00.000Z', ...over,
});

describe('dayKey', () => {
  it('buckets by the given zone, not UTC', () => {
    // 01:00 UTC on Sep 5 is still Sep 4 evening in New York.
    expect(dayKey(new Date('2026-09-05T01:00:00Z'), TZ)).toBe('2026-09-04');
  });
});

describe('eventDayKeys', () => {
  it('puts an evening event (ending past UTC midnight) on a single local day', () => {
    expect(eventDayKeys(ev({}), TZ)).toEqual(['2026-09-04']);
  });
  it('does not spill onto the next day when ending exactly at local midnight', () => {
    const e = ev({ start: '2026-09-05T02:00:00.000Z', end: '2026-09-05T04:00:00.000Z' }); // 10pm-midnight EDT
    expect(eventDayKeys(e, TZ)).toEqual(['2026-09-04']);
  });
  it('spans multi-day all-day events with an exclusive end', () => {
    expect(eventDayKeys(ev({ allDay: true, start: '2026-09-19', end: '2026-09-22' }), TZ))
      .toEqual(['2026-09-19', '2026-09-20', '2026-09-21']);
  });
  it('handles a single all-day event', () => {
    expect(eventDayKeys(ev({ allDay: true, start: '2026-09-20', end: '2026-09-21' }), TZ)).toEqual(['2026-09-20']);
  });
});

describe('groupByDay / todaysEvents', () => {
  const a = ev({ id: 'a', start: '2026-09-04T22:00:00.000Z', end: '2026-09-04T23:00:00.000Z' });
  const b = ev({ id: 'b', start: '2026-09-04T16:00:00.000Z', end: '2026-09-04T18:00:00.000Z' });
  it('sorts each day by start', () => {
    expect(groupByDay([a, b], TZ).get('2026-09-04')!.map((e) => e.id)).toEqual(['b', 'a']);
  });
  it('finds today in the site zone', () => {
    const now = new Date('2026-09-05T01:30:00Z'); // still Sep 4 in NY
    expect(todaysEvents([a, b], TZ, now).map((e) => e.id)).toEqual(['b', 'a']);
    expect(todaysEvents([a, b], TZ, new Date('2026-09-06T15:00:00Z'))).toEqual([]);
  });
});

describe('monthGrid', () => {
  it('covers whole Sunday-first weeks', () => {
    const g = monthGrid(2026, 9); // Sep 1 2026 is a Tuesday
    expect(g.length % 7).toBe(0);
    expect(g[0]).toEqual({ key: '2026-08-30', day: 30, inMonth: false });
    expect(g.filter((c) => c.inMonth)).toHaveLength(30);
    expect(g.at(-1)!.key).toBe('2026-10-03');
  });
  it('does not add an empty trailing week', () => {
    expect(monthGrid(2026, 2)).toHaveLength(28); // Feb 2026 starts on Sunday, 28 days
  });
});

describe('formatTimeRange', () => {
  it('formats in the site zone', () => {
    expect(formatTimeRange(ev({}), TZ)).toBe('4:00 PM \u2013 8:00 PM');
  });
  it('labels all-day', () => {
    expect(formatTimeRange(ev({ allDay: true }), TZ)).toBe('All day');
  });
});
