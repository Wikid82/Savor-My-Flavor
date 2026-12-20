// Turns whatever calendar link the owner pastes into the iCal feed URL we can
// actually fetch. Accepts:
//   - a Google Calendar embed/share link  (.../calendar/embed?src=<id>)
//   - a Google "add calendar" link        (.../calendar/u/0?cid=<base64 id>, .../r?cid=...)
//   - a bare Google calendar ID           (name@gmail.com, xyz@group.calendar.google.com)
//   - an iCal feed URL (public or "secret address"), including webcal://
// Google only serves the public feed for a calendar set to "Make available to
// the public"; a private calendar needs its "Secret address in iCal format".

const GOOGLE_HOSTS = new Set(['calendar.google.com', 'www.google.com']);

function googleFeed(calendarId: string): string {
  return `https://calendar.google.com/calendar/ical/${encodeURIComponent(calendarId)}/public/basic.ics`;
}

export function resolveCalendarUrl(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error('calendar link is empty');

  // Bare calendar ID.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) && raw.includes('@') && !/\s/.test(raw)) {
    return googleFeed(raw);
  }

  // Strip wrapping quotes/brackets that sneak in when copy-pasting into .env.
  let candidate = raw.replace(/^["'<]+|["'>]+$/g, '');
  // webcal:// and webcals:// are just https feeds under another name.
  candidate = candidate.replace(/^webcals?:\/\//i, 'https://');
  // A link pasted without its scheme (calendar.google.com/...).
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) && /^[^\s/]+\.[^\s/]+\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error('calendar link is not a valid URL or calendar ID');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    // Only the scheme is reported - the rest of the link may be a secret.
    throw new Error(`calendar link must start with https:// (it starts with "${url.protocol}")`);
  }

  // Already a feed.
  if (url.pathname.includes('/calendar/ical/') || url.pathname.toLowerCase().endsWith('.ics')) {
    return url.toString();
  }

  if (GOOGLE_HOSTS.has(url.hostname)) {
    const src = url.searchParams.get('src');
    if (src) return googleFeed(src);
    const cid = url.searchParams.get('cid');
    if (cid) {
      const id = Buffer.from(cid, 'base64').toString('utf8');
      if (id.includes('@')) return googleFeed(id);
    }
  }

  throw new Error(
    'could not work out a calendar feed from that link; use the Google embed link, the calendar ID, or the iCal address',
  );
}
