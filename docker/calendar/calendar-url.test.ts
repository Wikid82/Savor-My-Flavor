import { describe, it, expect } from 'vitest';
import { resolveCalendarUrl } from './calendar-url';

const ID = 'abc123@group.calendar.google.com';
const FEED = 'https://calendar.google.com/calendar/ical/abc123%40group.calendar.google.com/public/basic.ics';

describe('resolveCalendarUrl', () => {
  it('handles a Google embed link', () => {
    expect(resolveCalendarUrl(`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(ID)}&ctz=America%2FNew_York`)).toBe(FEED);
  });
  it('handles an add-calendar (cid) link', () => {
    const cid = Buffer.from(ID).toString('base64').replace(/=+$/, '');
    expect(resolveCalendarUrl(`https://calendar.google.com/calendar/u/0?cid=${cid}`)).toBe(FEED);
  });
  it('handles a bare calendar id', () => {
    expect(resolveCalendarUrl(ID)).toBe(FEED);
    expect(resolveCalendarUrl('truck@gmail.com')).toBe('https://calendar.google.com/calendar/ical/truck%40gmail.com/public/basic.ics');
  });
  it('passes iCal feed urls through, including the secret address and webcal://', () => {
    const secret = 'https://calendar.google.com/calendar/ical/abc123%40gmail.com/private-xyz/basic.ics';
    expect(resolveCalendarUrl(secret)).toBe(secret);
    expect(resolveCalendarUrl('webcal://example.com/truck.ics')).toBe('https://example.com/truck.ics');
  });
  it('rejects links it cannot use', () => {
    expect(() => resolveCalendarUrl('')).toThrow();
    expect(() => resolveCalendarUrl('https://example.com/some-page')).toThrow();
    expect(() => resolveCalendarUrl('ftp://example.com/a.ics')).toThrow();
  });
});
