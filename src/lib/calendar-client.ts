import type { CalendarEvent } from './calendar';

/** Loads upcoming stops from the calendar service; returns null if unavailable. */
export async function fetchEvents(): Promise<CalendarEvent[] | null> {
  try {
    const res = await fetch('/api/calendar');
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.events) ? data.events : null;
  } catch {
    return null;
  }
}
