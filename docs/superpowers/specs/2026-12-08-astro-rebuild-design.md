# Savor My Flavor: rebuild on Astro + Tailwind

## Intent

The WordPress build felt old and clunky, and WordPress was never the
right fit for a site that's pure marketing/discovery with no checkout.
Starting over as a static site built with Astro, styled with Tailwind.
The driving requirement carried over from the original brief doesn't
change: the owner (not technical) must be able to update the menu,
the weekly schedule/location, and photos himself, without calling
Jeremy every time.

## Goals

- Marketing/discovery site, no online ordering or checkout.
- Pages: home/hero, menu, weekly schedule + current location (with a
  map), events/catering inquiry (visual only for now, see below),
  photo gallery, hours, contact, link to the Facebook page.
- The owner can edit the menu, the schedule/locations, and photos
  through a simple web admin, without touching code or calling Jeremy.
- Framework/code changes are rebuilt and deployed manually: a
  Dockerfile plus a VS Code task Jeremy runs after changes land. No
  CI pipeline for code changes yet.
- Content edits (menu, schedule, photos) made by the owner through
  the CMS go live on their own, via a small webhook-triggered rebuild
  — see Approaches, deploy — so a content edit never depends on
  Jeremy noticing and rebuilding by hand.
- This repo is already dedicated solely to this site (not shared with
  Jeremy's other homelab infra), and stays the backup and version
  history for it.
- Already live on a homelab test subdomain
  (`testsite.<homelabdomain>.com`), reachable over the internet
  through Jeremy's existing reverse proxy — needed since GitHub's
  OAuth login (for the CMS) requires a publicly reachable callback
  URL. A real domain replaces it only if the owner likes the finished
  site.
- Free only: no paid plugins, themes, or hosted services.
- Branding carried over from the original brief: palette from the
  logo (orange `#e27844`, red `#65181e`, dark/light grey still to be
  picked from the logo in GIMP), a clean system/Google font stack (no
  existing copy or font direction yet), WCAG AA contrast checked
  before any color pairing ships, especially orange on white for body
  text.

## Non-goals

- No online ordering, checkout, or payment of any kind.
- No visitor accounts or logins — the only login is the owner's, to
  edit content.
- No hosted database or server-rendered backend for content — content
  stays as files in this git repo, edited through a git-backed CMS.
- No React/Vue-style component framework — Astro's own templating plus
  Tailwind covers the UI needs here.
- No working catering/inquiry form submission yet (see Approaches,
  catering form) — it ships as a real-looking form that doesn't send
  anywhere, until the owner has a real business email to receive it.

## Anti-goals

Ways this could "work" but still miss the point:

- The owner still has to call or text Jeremy to add a schedule stop or
  change a menu price — defeats the entire reason for rebuilding.
- The deploy or CMS setup is too fragile or unfamiliar for Jeremy to
  maintain months from now without re-deriving how it works.
- The site quietly grows a database, a paid tier, or a third-party
  account dependency that wasn't planned for.

## Constraints

- Free only — no paid plugins/themes/services (carried over from the
  original project rules).
- Self-hosted on Jeremy's VPS, everything in Docker.
- No online checkout.
- Owner's content edits must land as real git commits, not just a
  change sitting in a database or a container's filesystem.
- Palette and contrast rules from the brief, above.

## Approaches

**Framework:** Astro, decided going in — not re-litigated here.
**Language:** TypeScript — picked. Astro ships with it by default, and
it pairs well with content collections, which define their schema in
code: a typo in a schedule/menu field gets caught before a bad build
instead of after. The small client-side "today's location" script
stays plain browser JS either way, since TS there just compiles down
at build time.

**Styling/components** — Tailwind CSS plus a component layer:
- *DaisyUI* (Tailwind plugin, pure CSS, no JS): picked. Gives ready
  cards/buttons/nav without pulling in a JS framework.
- *Flowbite*: similar components, but some need Alpine.js — more
  moving parts than this site needs.
- *Plain Tailwind, no component library*: more hand-building of every
  UI piece for no real benefit here.

**Structured content (menu, schedule, locations)** — needs more
structure than prose:
- *Astro content collections* (JSON/YAML, or Markdown with frontmatter
  fields), rendered by small Astro components: picked. A weekly
  schedule or a menu list isn't prose; this keeps it as structured
  data a CMS can edit as a form, not free-text Markdown.
- *Plain Markdown pages*: fine for prose (About, etc.), wrong shape
  for schedule/menu data.
- Map: a plain Google Maps iframe embed of the current stop's address
  — picked, no API key needed. Leaflet/OpenStreetMap stays an option
  later if a plain embed looks too bare.

**Owner-editable CMS** — the core requirement, and the one with real
trade-offs given self-hosting (no Netlify to provide free git-gateway
auth):
- *Decap CMS, GitHub backend*: picked. Adds a `/admin` page; the owner
  logs in via GitHub OAuth and edits content through a form UI. Edits
  commit straight to this repo on GitHub. Needs one extra small
  container (an open-source OAuth proxy, since there's no Netlify to
  supply that for free) but keeps "an edit is a real git commit" true
  automatically — no step for Jeremy to remember or do by hand.
- *Keystatic, local mode*: runs the admin UI as a route inside the
  Astro app itself, writing straight to the container's filesystem.
  No OAuth app to register, just a password gate on the route — but
  edits land in the running container, not in git, until something
  commits them back. Rejected: pushes the "did this get backed up"
  problem onto Jeremy instead of solving it.
- *Hosted headless CMS* (Sanity, Strapi, etc.): more infrastructure
  and another external account than a food truck site needs. Rejected.

**Catering/events inquiry form** — the site is static, so a real
submission needs *something* to receive it:
- *Self-hosted form endpoint, built visual-only for now*: picked. The
  form exists and looks real on the page, but doesn't send anywhere
  yet. Wiring it to a small self-hosted endpoint (emailing a real
  business inbox over SMTP) is a deferred step once the owner commits
  to a real domain and sets up a real business email.
- *Third-party form service* (Web3Forms, Formspree, etc.): no infra on
  Jeremy's end, but an external account/dependency and a free tier
  that could change terms later. Rejected in favor of self-hosting
  everything else already.
- *Plain `mailto:` link*: no backend at all, but dumps the visitor
  into their own email client — clunkier than a real-looking form.
  Rejected; the visual-only form gets the better UX now and the real
  backend later, for about the same effort.

**Hosting/deploy** — decided going in: self-hosted on Jeremy's VPS,
Docker, same pattern as the rest of his homelab. Currently a homelab
test subdomain, already public through Jeremy's reverse proxy; a real
domain only if the owner likes the finished site. Code/framework
changes rebuild manually via a Dockerfile and a VS Code task — no CI
for those yet, that can come later if it's needed. Content edits are
different: a GitHub webhook fires a small container on the VPS that
rebuilds and redeploys automatically on push, so an owner's edit goes
live without Jeremy doing anything — picked specifically to avoid the
"owner edits a form, nothing happens until Jeremy notices" gap a
fully-manual deploy would leave.

**"Current location" on a static site** — the schedule is build-time
data, but which stop counts as "today's" changes daily without a
rebuild:
- *Plain client-side JavaScript* that reads today's date against the
  schedule data already on the page and picks the matching entry:
  picked. No rebuild, no cron job, no framework — just a small script,
  consistent with the "no React/Vue" call above.
- *Rebuild on a timer* (e.g. nightly) to bake in "today" at build
  time: rejected, adds a recurring job on the VPS for something a few
  lines of JS handles at zero infrastructure cost.

## What's left to the builder

- Confirm the test subdomain's reverse-proxy entry has TLS (HTTPS)
  enabled, since GitHub's OAuth callback should be HTTPS — a quick
  check against Jeremy's existing reverse-proxy setup, not a new
  decision.
- Owner collaborator access to the repo (so he can log into the CMS
  himself) is optional and comes later, once he's comfortable with the
  site — Jeremy may end up handling content edits himself instead,
  which is fine; the CMS/webhook setup works the same either way.
- Exact menu collection schema (categories, items, prices, any dietary
  tags) — keep it simple to start; the owner will tell us what the
  real menu needs once there's a draft to react to.
- Exact schedule/location entry shape — one entry per day/stop: day,
  time range, location name, address (for the map embed).
- The dark/light grey hex values are still marked TBD in the brief —
  someone needs to open the logo file in GIMP and pick them; that's a
  Jeremy task, not something to invent here.
- No real site copy exists yet — ask before writing any marketing text
  for the owner, per the existing brief.
- Old WordPress files, containers, and this repo's WordPress-era
  tracked paths get removed as part of this rebuild (fresh start, per
  the request that kicked this off) — the only old-WordPress asset
  worth a look first is the backup DB dump already covered by the
  existing `.gitignore`/backup rules, nothing else is being carried
  forward since the test photos/logo weren't real assets.
