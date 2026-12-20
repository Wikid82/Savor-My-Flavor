import ical from 'node-ical';

// One stop on the truck's calendar, in the shape the website consumes.
//   title    - the calendar event's title (the venue/stop name)
//   location - the event's Location field (the street address)
//   start/end - timed events: ISO-8601 UTC instants.
//               all-day events: "YYYY-MM-DD" dates, `end` exclusive (iCal's own rule).
export interface CalendarEvent {
  id: string;
  title: string;
  location: string;
  allDay: boolean;
  start: string;
  end: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

// All-day iCal dates are floating calendar dates; node-ical hands them back as
// a Date at local midnight of the *service's* timezone, so read them back with
// local getters (reading them as UTC would shift the day).
function dateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseEvents(icsText: string, from: Date, to: Date): CalendarEvent[] {
  const parsed = ical.parseICS(icsText);
  const out: CalendarEvent[] = [];

  for (const item of Object.values(parsed)) {
    if (!item || item.type !== 'VEVENT') continue;
    // Recurrence overrides and exceptions are applied by expandRecurringEvent
    // from the master event, so skip standalone override components here.
    if (item.recurrenceid) continue;
    if (item.status === 'CANCELLED') continue;

    const instances = ical.expandRecurringEvent(item, {
      from,
      to,
      expandOngoing: true,
    });

    for (const inst of instances) {
      const allDay = Boolean(inst.isFullDay);
      const start: Date = inst.start;
      const end: Date = inst.end ?? inst.start;
      out.push({
        id: `${item.uid}@${start.toISOString()}`,
        title: String(inst.summary ?? '').trim(),
        location: String(item.location ?? '').trim(),
        allDay,
        start: allDay ? dateOnly(start) : start.toISOString(),
        end: allDay ? dateOnly(end) : end.toISOString(),
      });
    }
  }

  return out.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}
