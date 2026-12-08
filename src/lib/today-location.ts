import type { z } from 'astro/zod';
import type { scheduleEntrySchema } from '../content/config';

export type ScheduleEntry = z.infer<typeof scheduleEntrySchema>;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function getTodaysEntry(entries: ScheduleEntry[], now: Date = new Date()): ScheduleEntry | null {
  const today = WEEKDAYS[now.getDay()];
  return entries.find((entry) => entry.day === today) ?? null;
}
