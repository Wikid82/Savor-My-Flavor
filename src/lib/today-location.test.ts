import { describe, it, expect } from 'vitest';
import { getTodaysEntry, type ScheduleEntry } from './today-location';

const entries: ScheduleEntry[] = [
  { day: 'Monday', startTime: '11:00', endTime: '14:00', locationName: 'Downtown Plaza', address: '123 Main St' },
  { day: 'Tuesday', startTime: '11:00', endTime: '14:00', locationName: 'Riverside Park', address: '456 River Rd' },
];

describe('getTodaysEntry', () => {
  it('returns the entry matching the given weekday', () => {
    const monday = new Date('2026-12-07T12:00:00'); // a Monday
    expect(getTodaysEntry(entries, monday)?.locationName).toBe('Downtown Plaza');
  });
  it('returns null when no entry matches', () => {
    const sunday = new Date('2026-12-06T12:00:00'); // a Sunday
    expect(getTodaysEntry(entries, sunday)).toBeNull();
  });
});
