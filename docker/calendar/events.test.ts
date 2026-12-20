import { describe, it, expect } from 'vitest';
import { parseEvents } from './events';

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//test//EN
BEGIN:VEVENT
UID:one@test
DTSTAMP:20260101T000000Z
DTSTART;TZID=America/New_York:20260904T160000
DTEND;TZID=America/New_York:20260904T200000
SUMMARY:Bloom Brew Taproom
LOCATION:123 N. Water St.\\, West Newton\\, PA
END:VEVENT
BEGIN:VEVENT
UID:weekly@test
DTSTAMP:20260101T000000Z
DTSTART;TZID=America/New_York:20260909T180000
DTEND;TZID=America/New_York:20260909T200000
RRULE:FREQ=WEEKLY;COUNT=3
EXDATE;TZID=America/New_York:20260916T180000
SUMMARY:Whiskey Wednesday
LOCATION:109 W. Overton Rd.\\, Scottdale\\, PA
END:VEVENT
BEGIN:VEVENT
UID:allday@test
DTSTAMP:20260101T000000Z
DTSTART;VALUE=DATE:20260920
DTEND;VALUE=DATE:20260921
SUMMARY:Festival
LOCATION:Main St
END:VEVENT
BEGIN:VEVENT
UID:cancelled@test
DTSTAMP:20260101T000000Z
DTSTART:20260905T160000Z
DTEND:20260905T200000Z
STATUS:CANCELLED
SUMMARY:Cancelled stop
END:VEVENT
END:VCALENDAR`;

const from = new Date('2026-09-01T00:00:00Z');
const to = new Date('2026-10-31T00:00:00Z');

describe('parseEvents', () => {
  const events = parseEvents(ICS, from, to);

  it('converts a timed event to UTC with title and address', () => {
    const e = events.find((x) => x.title === 'Bloom Brew Taproom')!;
    expect(e.start).toBe('2026-09-04T20:00:00.000Z'); // 4pm EDT
    expect(e.end).toBe('2026-09-05T00:00:00.000Z');
    expect(e.location).toBe('123 N. Water St., West Newton, PA');
    expect(e.allDay).toBe(false);
  });

  it('expands recurring events and honors EXDATE', () => {
    const w = events.filter((x) => x.title === 'Whiskey Wednesday');
    expect(w.map((x) => x.start)).toEqual(['2026-09-09T22:00:00.000Z', '2026-09-23T22:00:00.000Z']);
  });

  it('keeps all-day events as plain dates', () => {
    const e = events.find((x) => x.title === 'Festival')!;
    expect(e).toMatchObject({ allDay: true, start: '2026-09-20', end: '2026-09-21' });
  });

  it('drops cancelled events', () => {
    expect(events.find((x) => x.title === 'Cancelled stop')).toBeUndefined();
  });

  it('sorts by start', () => {
    const starts = events.map((e) => e.start);
    expect(starts).toEqual([...starts].sort());
  });
});
