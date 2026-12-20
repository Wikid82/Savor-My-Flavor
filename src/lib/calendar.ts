// Pure helpers for the schedule calendar and the home page's "today's stop".
// Events come from the calendar service (docker/calendar) via /api/calendar.

export interface CalendarEvent {
  id: string;
  title: string;
  location: string;
  allDay: boolean;
  // Timed events: ISO-8601 UTC instants. All-day: "YYYY-MM-DD", end exclusive.
  start: string;
  end: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" for an instant, as seen in `timeZone`. */
export function dayKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts; // en-CA formats as YYYY-MM-DD
}

function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Every calendar day (YYYY-MM-DD) the event touches, in `timeZone`. */
export function eventDayKeys(event: CalendarEvent, timeZone: string): string[] {
  let first: string;
  let last: string; // inclusive
  if (event.allDay) {
    first = event.start;
    last = addDays(event.end, -1);
  } else {
    first = dayKey(new Date(event.start), timeZone);
    // An event ending exactly at midnight doesn't touch the next day.
    last = dayKey(new Date(new Date(event.end).getTime() - 1), timeZone);
  }
  if (last < first) last = first;
  const keys: string[] = [];
  for (let k = first; k <= last && keys.length < 62; k = addDays(k, 1)) keys.push(k);
  return keys;
}

/** Events keyed by day, each day's list sorted by start time. */
export function groupByDay(events: CalendarEvent[], timeZone: string): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    for (const key of eventDayKeys(event, timeZone)) {
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
  }
  for (const list of map.values()) list.sort((a, b) => a.start.localeCompare(b.start));
  return map;
}

export function todaysEvents(events: CalendarEvent[], timeZone: string, now: Date = new Date()): CalendarEvent[] {
  return groupByDay(events, timeZone).get(dayKey(now, timeZone)) ?? [];
}

export interface MonthCell {
  key: string; // YYYY-MM-DD
  day: number; // day of month
  inMonth: boolean;
}

/** Sunday-first grid of whole weeks covering `month` (1-12) of `year`. */
export function monthGrid(year: number, month: number): MonthCell[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const cells: MonthCell[] = [];
  for (let i = 0; i < total; i++) {
    const dt = new Date(Date.UTC(year, month - 1, 1 - firstWeekday + i));
    cells.push({
      key: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`,
      day: dt.getUTCDate(),
      inMonth: dt.getUTCMonth() === month - 1,
    });
  }
  return cells;
}

/** "4:00 PM – 8:00 PM" in `timeZone`; "All day" for all-day events. */
export function formatTimeRange(event: CalendarEvent, timeZone: string): string {
  if (event.allDay) return 'All day';
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' });
  return `${fmt.format(new Date(event.start))} \u2013 ${fmt.format(new Date(event.end))}`;
}

export function mapEmbedUrl(address: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}
