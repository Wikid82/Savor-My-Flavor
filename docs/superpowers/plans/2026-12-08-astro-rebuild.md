# Savor My Flavor Astro Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the WordPress build with a static Astro + Tailwind site, with a git-backed CMS (Decap) the owner can use to edit the menu, schedule, and photos without touching code or calling Jeremy.

**Architecture:** A static Astro site (TypeScript, Tailwind + DaisyUI, no JS framework) reads structured content from Astro content collections (menu, schedule). Decap CMS, backed by GitHub, gives the owner a form UI at `/admin` that commits content edits straight to this repo; a small webhook-triggered rebuild service on the VPS redeploys automatically on push, so an edit never depends on Jeremy. Code changes still rebuild/deploy manually via Docker + a VS Code task.

**Tech Stack:** Astro (TypeScript), Tailwind CSS, DaisyUI, Zod (content schemas), Vitest (unit tests), Decap CMS, Docker/Docker Compose, nginx (static serving).

**Spec:** `docs/superpowers/specs/2026-12-08-astro-rebuild-design.md`

## Global Constraints

- Free only: no paid plugins, themes, or hosted services.
- Self-hosted on Jeremy's VPS, in Docker, same pattern as the rest of his homelab.
- No online ordering, checkout, or payment of any kind.
- Owner content edits must land as real git commits, not just a database row or a container filesystem change.
- Brand palette: orange `#e27844`, red `#65181e`, white `#ffffff`; dark/light grey are still TBD (pick from the logo in GIMP) — use a documented placeholder until Jeremy supplies real values.
- TypeScript for all Astro/site code (Astro's default); the browser-side "today's location" script may stay plain JS at runtime, TS at source.
- No React/Vue-style component framework — Tailwind + DaisyUI + Astro templating only.
- The catering/events form ships visual-only; no backend wiring until the owner has a real business email.

## Review Focus

- No schedule entry matches today's weekday — the page must say something sensible ("check our Facebook for today's spot"), not show a blank or crash. Tested in Task 4.
- A forged or unsigned webhook request hits the rebuild endpoint — it must be rejected, not trigger a rebuild for anyone who finds the URL. Tested in Task 14.
- A menu item is saved with a missing/negative price or an empty category — the content schema must reject it at build time, not render "undefined" on the live page. Tested in Task 3.
- An owner uploads a photo through the CMS and it doesn't land where the Astro build actually reads images from — gallery looks "successfully" updated in the CMS but nothing changes on the live site. Verified in Task 11.
- The chosen palette pairing for body text (likely dark grey or red on white, not orange on white per the brief's own warning) fails WCAG AA contrast — must be checked against the actual hex values, not assumed. Tested in Task 2.

---

## File Structure

```
src/
  content/
    config.ts            # menu + schedule collection schemas (Task 3)
    menu/*.json           # sample menu items
    schedule/*.json        # sample schedule entries
  lib/
    today-location.ts     # pure function: pick today's schedule entry (Task 4)
    today-location.test.ts
    contrast.ts            # WCAG contrast ratio helper (Task 2)
    contrast.test.ts
  layouts/
    Layout.astro           # base layout: nav, footer, font/colors (Task 2)
  pages/
    index.astro             # Task 5
    menu.astro               # Task 6
    schedule.astro            # Task 7
    catering.astro             # Task 8
    gallery.astro               # Task 9
    contact.astro                 # Task 10
tailwind.config.mjs         # brand colors + DaisyUI plugin (Task 1, 2)
public/
  admin/
    index.html             # Decap CMS app shell (Task 11)
    config.yml               # Decap collections config (Task 11)
docker/
  oauth-proxy/              # self-hosted GitHub OAuth provider (Task 12)
  webhook/
    server.ts               # rebuild webhook receiver (Task 14)
    verify-signature.ts
    verify-signature.test.ts
Dockerfile                  # multi-stage build + nginx (Task 13)
docker-compose.yml           # site + oauth-proxy + webhook services (Task 12-14)
.vscode/tasks.json             # manual rebuild task (Task 15)
CLAUDE.md                      # rewritten for the new stack (Task 16)
renovate.json                   # npm + Docker image tracking (Task 17)
```

---

### Task 1: Repo cleanup and Astro/TypeScript/Tailwind/DaisyUI scaffold

**Files:**
- Remove: `wordpress/`, `db/`, `backup/*.sql`, `wordpress-manifest.txt`, `scripts/`, `.gitignore` (old contents)
- Create: fresh Astro project at repo root (`package.json`, `astro.config.mjs`, `tsconfig.json`, `src/pages/index.astro` default, `tailwind.config.mjs`), new `.gitignore`

**Interfaces:**
- Produces: a working `npm run build` / `npm run dev` Astro project with Tailwind and DaisyUI wired into `tailwind.config.mjs`'s `plugins` array, for every later task to build pages against.

- [ ] **Step 1: Remove old WordPress-era files**

This is destructive — confirm with Jeremy before running. Nothing real is being lost (confirmed in brainstorming: test placeholders only).

```bash
rm -rf wordpress db backup/*.sql wordpress-manifest.txt scripts
git rm -r --cached wordpress-manifest.txt 2>/dev/null; true
```

- [ ] **Step 2: Scaffold Astro with the TypeScript strict template**

```bash
npm create astro@latest . -- --template minimal --typescript strict --no-install --yes
npm install
```
Expected: `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/pages/index.astro` created.

- [ ] **Step 3: Add the official Tailwind integration**

```bash
npx astro add tailwind --yes
```
Expected: `tailwind.config.mjs` created, `astro.config.mjs` updated with the Tailwind integration.

- [ ] **Step 4: Add DaisyUI as a Tailwind plugin**

```bash
npm install -D daisyui
```
Add `daisyui` to the `plugins` array in `tailwind.config.mjs`.

- [ ] **Step 5: Verify the build succeeds**

Run: `npm run build`
Expected: build succeeds with the default scaffolded page, no errors.

- [ ] **Step 6: Write a new `.gitignore` for the Node/Astro project**

Cover: `node_modules/`, `dist/`, `.env`, `.astro/`. Keep the existing project rule: never commit secrets.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Replace WordPress build with Astro + Tailwind + DaisyUI scaffold"
```

---

### Task 2: Brand theme — Tailwind tokens, base layout, contrast check

**Files:**
- Modify: `tailwind.config.mjs`
- Create: `src/layouts/Layout.astro`, `src/lib/contrast.ts`, `src/lib/contrast.test.ts`
- Modify: `package.json` (add `vitest` dev dependency)

**Interfaces:**
- Produces: `contrastRatio(hex1: string, hex2: string): number` in `src/lib/contrast.ts`, Tailwind theme colors `brand-orange` (`#e27844`), `brand-red` (`#65181e`), `brand-grey-dark` (placeholder `#4a4a4a`, flagged TODO), `brand-grey-light` (placeholder `#e5e5e5`, flagged TODO), and `<Layout>` component every page task wraps its content in.

- [ ] **Step 1: Install Vitest**

```bash
npm install -D vitest
```
Add `"test": "vitest run"` to `package.json` scripts.

- [ ] **Step 2: Write the failing contrast tests**

```ts
// src/lib/contrast.test.ts
import { describe, it, expect } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('returns 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });
  it('returns 1 for identical colors', () => {
    expect(contrastRatio('#e27844', '#e27844')).toBeCloseTo(1, 1);
  });
  it('fails WCAG AA (4.5) for brand orange on white body text', () => {
    expect(contrastRatio('#e27844', '#ffffff')).toBeLessThan(4.5);
  });
  it('passes WCAG AA (4.5) for brand red on white', () => {
    expect(contrastRatio('#65181e', '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `contrastRatio` not defined.

- [ ] **Step 4: Implement `contrastRatio(hex1: string, hex2: string): number` in `src/lib/contrast.ts`**

Standard WCAG relative-luminance formula: convert each hex to sRGB, linearize, compute relative luminance, return `(L1 + 0.05) / (L2 + 0.05)` with `L1` the lighter of the two.

- [ ] **Step 5: Run to verify it passes**

Run: `npm run test`
Expected: PASS, confirming orange-on-white indeed fails AA (matches the brief's own warning) and red-on-white passes — use red (not orange) for body text on white.

- [ ] **Step 6: Add brand colors to `tailwind.config.mjs`**

```js
theme: {
  extend: {
    colors: {
      'brand-orange': '#e27844',
      'brand-red': '#65181e',
      'brand-grey-dark': '#4a4a4a', // TODO(jeremy): replace with real value picked from the logo in GIMP
      'brand-grey-light': '#e5e5e5', // TODO(jeremy): replace with real value picked from the logo in GIMP
    },
  },
},
```

- [ ] **Step 7: Create `src/layouts/Layout.astro`**

A base layout: `<html>`/`<head>` with a system/Google font stack (no custom font chosen yet), a DaisyUI `navbar` with links to Home/Menu/Schedule/Catering/Gallery/Contact, a footer with a Facebook link placeholder, and a `<slot />` for page content. Body text uses `brand-red` or `brand-grey-dark` on white, never `brand-orange` directly, per Step 5's result.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Add brand theme tokens, base layout, and WCAG contrast check"
```

---

### Task 3: Content collections — menu and schedule schemas

**Files:**
- Create: `src/content/config.ts`, `src/content/config.test.ts`, `src/content/menu/gyro-plate.json` (sample), `src/content/schedule/monday.json` (sample)

**Interfaces:**
- Produces: `menuCollection` and `scheduleCollection` exported from `src/content/config.ts` as `collections = { menu, schedule }`, with field names `name`, `description`, `price`, `category` (menu) and `day`, `startTime`, `endTime`, `locationName`, `address` (schedule) — every later task reading content uses these exact field names.

- [ ] **Step 1: Write the failing schema tests**

```ts
// src/content/config.test.ts
import { describe, it, expect } from 'vitest';
import { menuItemSchema, scheduleEntrySchema } from './config';

describe('menuItemSchema', () => {
  it('accepts a valid item', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: 'Entrees' })).not.toThrow();
  });
  it('rejects a negative price', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: -1, category: 'Entrees' })).toThrow();
  });
  it('rejects an empty category', () => {
    expect(() => menuItemSchema.parse({ name: 'Gyro Plate', price: 11.5, category: '' })).toThrow();
  });
});

describe('scheduleEntrySchema', () => {
  it('accepts a valid entry', () => {
    expect(() => scheduleEntrySchema.parse({
      day: 'Monday', startTime: '11:00', endTime: '14:00',
      locationName: 'Downtown Plaza', address: '123 Main St',
    })).not.toThrow();
  });
  it('rejects an invalid day', () => {
    expect(() => scheduleEntrySchema.parse({
      day: 'Someday', startTime: '11:00', endTime: '14:00',
      locationName: 'Downtown Plaza', address: '123 Main St',
    })).toThrow();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `menuItemSchema`/`scheduleEntrySchema` not exported.

- [ ] **Step 3: Implement the schemas and collections in `src/content/config.ts`**

```ts
import { defineCollection, z } from 'astro:content';

export const menuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  category: z.string().min(1),
});

export const scheduleEntrySchema = z.object({
  day: z.enum(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']),
  startTime: z.string(),
  endTime: z.string(),
  locationName: z.string().min(1),
  address: z.string().min(1),
});

const menu = defineCollection({ type: 'data', schema: menuItemSchema });
const schedule = defineCollection({ type: 'data', schema: scheduleEntrySchema });

export const collections = { menu, schedule };
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Add one sample item per collection**

`src/content/menu/gyro-plate.json` and `src/content/schedule/monday.json` with realistic placeholder values, so later page tasks have something to render.

- [ ] **Step 6: Run the Astro build to confirm the collections type-check**

Run: `npm run build`
Expected: succeeds, no content-schema errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add menu and schedule content collections with validated schemas"
```

---

### Task 4: Today's-location picker

**Files:**
- Create: `src/lib/today-location.ts`, `src/lib/today-location.test.ts`

**Interfaces:**
- Consumes: `scheduleEntrySchema`'s inferred type from Task 3's `src/content/config.ts` (`day`, `startTime`, `endTime`, `locationName`, `address`) — import the type from there (`z.infer<typeof scheduleEntrySchema>`), don't redefine it.
- Produces: `getTodaysEntry(entries: ScheduleEntry[], now?: Date): ScheduleEntry | null`, consumed by Task 7's schedule page.

- [ ] **Step 1: Write the failing tests**

```ts
// src/lib/today-location.test.ts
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `getTodaysEntry` not defined.

- [ ] **Step 3: Implement `getTodaysEntry` in `src/lib/today-location.ts`**

Export `type ScheduleEntry = z.infer<typeof scheduleEntrySchema>` imported from `../content/config`. Compute the weekday name for `now` (default `new Date()`) and return the first entry whose `day` matches, or `null` if none do.

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add pure function to pick today's schedule entry"
```

---

### Task 5: Home/hero page

**Files:**
- Create: `src/pages/index.astro`

**Interfaces:**
- Consumes: `Layout.astro` (Task 2).

- [ ] **Step 1: Build the hero section**

Wrap in `<Layout>`. A hero with the business name (placeholder copy, marked for Jeremy to confirm with the owner — no real copy exists yet per the spec), a DaisyUI `hero` component, and a prominent link to the schedule page ("Find us today").

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: succeeds; manually load `/` in `npm run dev` and confirm the hero renders with DaisyUI styling.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add home/hero page"
```

---

### Task 6: Menu page

**Files:**
- Create: `src/pages/menu.astro`

**Interfaces:**
- Consumes: `getCollection('menu')` (Astro content API) using Task 3's `menu` collection; `Layout.astro` (Task 2).

- [ ] **Step 1: Render the menu grouped by category**

Wrap in `<Layout>`. Call `getCollection('menu')`, group items by `category`, render each group as a DaisyUI `card` grid showing `name`, `description`, and `price` (formatted as currency).

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: succeeds; `npm run dev` shows the Task 3 sample item rendered under its category.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add menu page rendering the menu content collection"
```

---

### Task 7: Schedule and current-location page

**Files:**
- Create: `src/pages/schedule.astro`

**Interfaces:**
- Consumes: `getCollection('schedule')` (Task 3), `getTodaysEntry` (Task 4), `Layout.astro` (Task 2).

- [ ] **Step 1: Render the weekly schedule and today's stop**

Wrap in `<Layout>`. Call `getCollection('schedule')`, map the result's `.data` field off each entry (`getCollection` returns `{ id, data }` objects; `getTodaysEntry` expects the flat `ScheduleEntry` shape), and pass that array to `getTodaysEntry`. If it returns an entry, show its `locationName`/`address` plus a plain Google Maps iframe embed (`https://maps.google.com/maps?q=<url-encoded address>&output=embed`, no API key). If it returns `null`, show a fallback message ("No stop scheduled today — check our Facebook page") per Review Focus. Render the full week below as a simple DaisyUI table.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: succeeds; `npm run dev` shows the map and today's entry for whichever weekday the sample data covers, and the fallback message on days with no match.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add schedule page with today's-location map and weekly table"
```

---

### Task 8: Catering/events inquiry page (visual-only)

**Files:**
- Create: `src/pages/catering.astro`

**Interfaces:**
- Consumes: `Layout.astro` (Task 2).

- [ ] **Step 1: Build the inquiry form**

Wrap in `<Layout>`. A DaisyUI-styled form (name, email, event date, event size, message) with a submit button. No `action`/`method` wired to anything — per the spec, this ships visual-only until the owner has a real business email. Add an HTML comment noting that explicitly for whoever edits this next.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: succeeds; `npm run dev` shows a real-looking, unwired form.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add visual-only catering/events inquiry form"
```

---

### Task 9: Photo gallery page

**Files:**
- Create: `src/pages/gallery.astro`, `public/images/gallery/.gitkeep`

**Interfaces:**
- Consumes: `Layout.astro` (Task 2). Produces: `public/images/gallery/` as the folder Task 11's CMS media config must point at.

- [ ] **Step 1: Build a simple image grid**

Wrap in `<Layout>`. Read image filenames from `public/images/gallery/` at build time (Astro's `import.meta.glob` on `public/images/gallery/*.{jpg,jpeg,png,webp}`, or a simple static list if glob on `public/` isn't available — in that case use `src/assets/gallery/*` with Astro's `<Image />` instead) and render a responsive DaisyUI grid of thumbnails linking to full-size images.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: succeeds with zero images present (empty grid, no error).

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add photo gallery page"
```

---

### Task 10: Hours, contact, and Facebook link

**Files:**
- Create: `src/pages/contact.astro`
- Modify: `src/layouts/Layout.astro` (footer Facebook link)

**Interfaces:**
- Consumes: `Layout.astro` (Task 2).

- [ ] **Step 1: Build the contact page**

Wrap in `<Layout>`. Static hours table (placeholder hours, marked for Jeremy to confirm with the owner), a contact method (placeholder email/phone, marked likewise), and a link to the Facebook page (placeholder URL).

- [ ] **Step 2: Wire the footer's Facebook link**

Replace the footer placeholder from Task 2 with the same Facebook URL constant used on the contact page (define it once, e.g. in `src/lib/site-info.ts`, imported by both).

- [ ] **Step 3: Verify the build**

Run: `npm run build`
Expected: succeeds.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add contact/hours page and wire footer Facebook link"
```

---

### Task 11: Decap CMS admin UI

**Files:**
- Create: `public/admin/index.html`, `public/admin/config.yml`

**Interfaces:**
- Consumes: Task 3's exact field names (`name`, `description`, `price`, `category` for menu; `day`, `startTime`, `endTime`, `locationName`, `address` for schedule) and Task 9's `public/images/gallery/` folder.
- Produces: a `backend.name: github` config read by Task 12's OAuth proxy (`base_url`/`auth_endpoint` must point at that service's eventual URL — use a placeholder env-style value and note it needs the real deployed OAuth proxy URL filled in after Task 12).

- [ ] **Step 1: Create `public/admin/index.html`**

Standard Decap CMS app shell: an empty `<body>` plus a script tag loading the Decap CMS bundle from its CDN URL (or `npm install decap-cms-app` and import it, implementer's choice — CDN is simplest for a static site with no bundler step for this one page).

- [ ] **Step 2: Create `public/admin/config.yml`**

```yaml
backend:
  name: github
  repo: <owner>/<repo>   # TODO: fill in before deploy
  branch: main
  base_url: <oauth-proxy-url>   # TODO: fill in after Task 12 deploys the OAuth proxy
media_folder: public/images/gallery
public_folder: /images/gallery
collections:
  - name: menu
    label: Menu Items
    folder: src/content/menu
    create: true
    extension: json
    format: json
    fields:
      - { label: Name, name: name, widget: string }
      - { label: Description, name: description, widget: text, required: false }
      - { label: Price, name: price, widget: number, value_type: float }
      - { label: Category, name: category, widget: string }
  - name: schedule
    label: Weekly Schedule
    folder: src/content/schedule
    create: true
    extension: json
    format: json
    fields:
      - { label: Day, name: day, widget: select, options: [Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday] }
      - { label: Start Time, name: startTime, widget: string }
      - { label: End Time, name: endTime, widget: string }
      - { label: Location Name, name: locationName, widget: string }
      - { label: Address, name: address, widget: string }
```

- [ ] **Step 3: Verify field names match Task 3 exactly**

Re-read `src/content/config.ts` and confirm every `name:` value above matches a schema field name one-for-one — this is the check this task owns per Review Focus (CMS writes data the Astro build can actually read).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add Decap CMS admin UI for menu, schedule, and gallery media"
```

---

### Task 12: Self-hosted GitHub OAuth proxy service

**Files:**
- Create: `docker-compose.yml` (new), `.env.example` (document required vars, never commit real values)

**Interfaces:**
- Produces: a `decap-oauth` service reachable at a stable internal URL, which Task 11's `config.yml` `base_url` must be updated to point at once deployed.

Prerequisite (manual, not code): Jeremy registers a GitHub OAuth App for this repo and obtains a client ID/secret before this task can be deployed — note this in the step, it isn't something to automate here.

- [ ] **Step 1: Pick a maintained self-hosted Decap/Netlify-CMS GitHub OAuth provider**

Choose any actively-maintained open-source implementation of the standard Decap GitHub OAuth proxy protocol (implementer's call — several exist; verify it's still maintained before picking).

- [ ] **Step 2: Add it as a `decap-oauth` service in `docker-compose.yml`**

Env vars from `.env` (never committed): `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `ORIGIN` (the public site URL, e.g. `https://testsite.<homelabdomain>.com`). Document these in `.env.example` with placeholder values.

- [ ] **Step 3: Verify it starts**

Run: `docker compose up -d decap-oauth` then check its logs show it listening, no crash on missing/placeholder env vars being treated as a config error (not a silent failure).

- [ ] **Step 4: Update `public/admin/config.yml`'s `base_url`**

Point it at wherever this service is reachable (e.g. a reverse-proxy path on the test subdomain).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add self-hosted GitHub OAuth proxy for Decap CMS"
```

---

### Task 13: Production Dockerfile and site service

**Files:**
- Create: `Dockerfile`
- Modify: `docker-compose.yml` (add `site` service)

**Interfaces:**
- Consumes: the Astro project from Task 1 (`npm run build` producing `dist/`).
- Produces: a `site` service serving the built static files, which Task 14's webhook service restarts after a rebuild.

- [ ] **Step 1: Write a multi-stage `Dockerfile`**

Stage 1 (`node:20-alpine`): `npm ci`, `npm run build`. Stage 2 (`nginx:alpine`): copy `dist/` from stage 1 into nginx's static root, expose port 80.

- [ ] **Step 2: Add the `site` service to `docker-compose.yml`**

Build from the `Dockerfile`, map to the port the existing reverse proxy expects for the test subdomain.

- [ ] **Step 3: Verify it builds and serves**

Run: `docker compose build site && docker compose up -d site`
Expected: container starts; `curl localhost:<port>` returns the home page's HTML.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add production Dockerfile and site service"
```

---

### Task 14: Webhook-triggered rebuild service

**Files:**
- Create: `docker/webhook/server.ts`, `docker/webhook/verify-signature.ts`, `docker/webhook/verify-signature.test.ts`, `docker/webhook/package.json`, `docker/webhook/Dockerfile`
- Modify: `docker-compose.yml` (add `webhook` service)

**Interfaces:**
- Consumes: Task 13's `site` service (rebuilds/restarts it on a verified push event).
- Produces: a `webhook` service with an HTTP endpoint (e.g. `POST /deploy`) for the GitHub repo's webhook settings.

- [ ] **Step 1: Write the failing signature-verification tests**

```ts
// docker/webhook/verify-signature.test.ts
import { describe, it, expect } from 'vitest';
import { verifyGithubSignature } from './verify-signature';

const secret = 'test-secret';
const payload = '{"ref":"refs/heads/main"}';

describe('verifyGithubSignature', () => {
  it('accepts a correctly signed payload', () => {
    const crypto = require('node:crypto');
    const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
    expect(verifyGithubSignature(payload, sig, secret)).toBe(true);
  });
  it('rejects a forged signature', () => {
    expect(verifyGithubSignature(payload, 'sha256=deadbeef', secret)).toBe(false);
  });
  it('rejects a missing signature', () => {
    expect(verifyGithubSignature(payload, undefined, secret)).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test` (in `docker/webhook/`)
Expected: FAIL — `verifyGithubSignature` not defined.

- [ ] **Step 3: Implement `verifyGithubSignature(payload: string, signature: string | undefined, secret: string): boolean` in `docker/webhook/verify-signature.ts`**

Compute the HMAC-SHA256 of `payload` with `secret`, compare to the `sha256=`-prefixed `signature` using a constant-time comparison (`crypto.timingSafeEqual`); return `false` if `signature` is missing or malformed.

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Implement `docker/webhook/server.ts`**

A minimal HTTP server exposing `POST /deploy`: reads the raw body and the `X-Hub-Signature-256` header, calls `verifyGithubSignature`; on success and `ref === 'refs/heads/main'`, shells out to rebuild and restart the `site` service (`docker compose build site && docker compose up -d site`, via the Docker socket mounted into this container); on failure, responds `401` and does nothing else.

- [ ] **Step 6: Add the `webhook` service to `docker-compose.yml`**

Env var `WEBHOOK_SECRET` from `.env` (documented in `.env.example`, never committed — must match the secret configured on the GitHub repo's webhook settings). Mount the Docker socket so it can rebuild `site`.

- [ ] **Step 7: Verify end-to-end locally**

Run: `docker compose up -d webhook`, then `curl` the `/deploy` endpoint with a correctly-signed test payload and confirm a `site` rebuild is triggered; `curl` again with a bad signature and confirm `401` with no rebuild.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Add webhook-triggered rebuild service for content edits"
```

---

### Task 15: VS Code task for manual rebuild

**Files:**
- Create: `.vscode/tasks.json`

**Interfaces:**
- Consumes: Task 13's `docker compose build site && docker compose up -d site` command.

- [ ] **Step 1: Add a VS Code task**

A task named "Rebuild site" running `docker compose build site && docker compose up -d site`, for Jeremy to trigger manually after code changes (not content changes, which use Task 14's webhook).

- [ ] **Step 2: Verify it runs**

Run the task from VS Code's command palette (or `code --list-tasks` if scripting), confirm it executes the same command Task 13 verified manually.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "Add VS Code task for manual site rebuild"
```

---

### Task 16: Rewrite CLAUDE.md for the new stack

**Files:**
- Modify: `CLAUDE.md`

**Interfaces:**
- Consumes: the final state of every prior task (stack, commands, services, rules) to describe accurately.

- [ ] **Step 1: Rewrite `CLAUDE.md`**

Replace the WordPress-era content with: the new stack (Astro/TypeScript/Tailwind/DaisyUI), the client brief (unchanged goals/non-goals from the spec), the brand palette (including the still-TBD grey values and where to pick them), the Decap CMS setup and how an owner's edit reaches the live site (webhook → rebuild), the manual-rebuild VS Code task for code changes, the catering form's visual-only status and what unblocks wiring it up, and updated "free only"/"back up before risky changes" rules adapted to the new stack (e.g. back up before `search-replace`-equivalent git history rewrites, not WP-CLI). Remove WP-CLI command references, Docker container names (`SMF-Site`/`SMF-DB`) that no longer exist, and the theme-plan section (superseded by this plan).

- [ ] **Step 2: Commit**

```bash
git add -A
git commit -m "Rewrite CLAUDE.md for the Astro rebuild"
```

---

### Task 17: Track dependencies in Renovate

**Files:**
- Modify: `renovate.json`

**Interfaces:**
- Consumes: `package.json` (Task 1-2's npm deps), `Dockerfile` and `docker/webhook/Dockerfile` (Tasks 13-14's base images), `docker-compose.yml` (Task 12's OAuth proxy image).

- [ ] **Step 1: Read the current `renovate.json`**

Confirm what ecosystems it already enables (it predates this rebuild, so it was tuned for a WordPress/Docker-only repo).

- [ ] **Step 2: Update `renovate.json`**

Ensure the npm manager covers the root `package.json` and `docker/webhook/package.json`, and the dockerfile/docker-compose managers cover `Dockerfile`, `docker/webhook/Dockerfile`, and the `decap-oauth` image pin in `docker-compose.yml`. Keep existing scheduling/grouping conventions already in the file rather than inventing new ones.

- [ ] **Step 3: Validate the config**

Run: `npx --yes renovate-config-validator renovate.json`
Expected: passes with no errors.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Track new npm and Docker dependencies in Renovate"
```
