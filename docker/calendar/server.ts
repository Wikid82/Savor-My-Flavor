import { createServer } from 'node:http';
import { parseEvents, type CalendarEvent } from './events';
import { resolveCalendarUrl } from './calendar-url';

// Serves the truck's upcoming stops as JSON, built from an iCal feed.
//
// Why this exists: the site is static HTML, so it can't read the iCal feed
// itself - Google Calendar (and most providers) don't send CORS headers, and
// a private calendar's feed URL is a secret that must not ship to browsers or
// the public repo.
// This service fetches the feed server-side, expands recurring events, caches
// the result, and the site's nginx proxies GET /api/calendar to it.

const CALENDAR_LINK = process.env.CALENDAR_URL ?? '';
const PORT = Number(process.env.PORT ?? 8050);
const CACHE_MS = Number(process.env.CACHE_SECONDS ?? 900) * 1000;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_ICS_BYTES = 10 * 1024 * 1024;

let ICS_URL: string;
try {
  ICS_URL = resolveCalendarUrl(CALENDAR_LINK);
} catch (err) {
  console.error(`CALENDAR_URL is not usable: ${(err as Error).message}`);
  process.exit(1);
}

let cache: { at: number; events: CalendarEvent[] } | null = null;
let inflight: Promise<CalendarEvent[]> | null = null;

async function refresh(): Promise<CalendarEvent[]> {
  const res = await fetch(ICS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`calendar feed returned HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > MAX_ICS_BYTES) throw new Error('calendar feed too large');

  // Window: from the start of last month to ~6 months out, which covers the
  // month grid's previous/next navigation and home page "today".
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 7, 1);
  const events = parseEvents(text, from, to);
  cache = { at: Date.now(), events };
  return events;
}

async function getEvents(): Promise<CalendarEvent[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.events;
  inflight ??= refresh().finally(() => {
    inflight = null;
  });
  try {
    return await inflight;
  } catch (err) {
    // Serve stale data rather than an empty calendar if the feed is briefly down.
    if (cache) {
      console.error('refresh failed, serving stale cache:', (err as Error).message);
      return cache.events;
    }
    throw err;
  }
}

createServer(async (req, res) => {
  const path = (req.url ?? '').split('?')[0];
  if (req.method !== 'GET' || (path !== '/events' && path !== '/healthz')) {
    res.writeHead(404).end();
    return;
  }
  if (path === '/healthz') {
    res.writeHead(200).end('ok');
    return;
  }
  try {
    const events = await getEvents();
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    });
    res.end(JSON.stringify({ events }));
  } catch (err) {
    console.error('calendar error:', (err as Error).message);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'calendar unavailable' }));
  }
}).listen(PORT, () => console.log(`calendar service listening on :${PORT}`));
