# Savor My Flavor

Marketing website for a friend's food truck business. The owner is not technical and currently has only a Facebook page. This repo is both the site's source and its private backup.

## Client brief

- **Goal:** marketing and discovery, not direct ordering. No online checkout.
- **Typical content:** home/hero, menu, weekly schedule and current location, events and catering inquiry form, photo gallery, hours, contact, link to Facebook.
- **Maintainability comes first.** The owner edits the menu, schedule, and photos herself through the CMS (see below), without a developer. Code changes should keep that path working rather than routing routine content through files only a developer can edit.
- **Branding:** palette taken from the logo. No special font and no existing copy, so use a clean system/web-safe or Google font stack and ask before writing marketing copy.

  | Role | Color | Status |
  |---|---|---|
  | Orange (the chef in the logo) | `#e27844` | Fails WCAG AA on white for body text — never use for text, decorative/background use only. See `src/lib/contrast.ts`. |
  | Red (the logo text) | `#65181e` | Passes AA on white — used for headings and links. |
  | Dark grey | `#4a4a4a` (placeholder) | **TODO:** real value still needs to be picked from the logo in GIMP; never done. |
  | Light grey | `#e5e5e5` (placeholder) | **TODO:** same as above. |
  | White | `#ffffff` | |

  These live as Tailwind tokens (`brand-orange`, `brand-red`, `brand-grey-dark`, `brand-grey-light`) in `tailwind.config.mjs`, loaded into Tailwind v4 via the `@config` directive at the top of `src/styles/global.css`. Check WCAG AA contrast with `src/lib/contrast.ts` (`contrastRatio`) before pairing any two of these for text/background.

## Stack

- **Astro** (TypeScript) + **Tailwind CSS v4** + **DaisyUI**. No React/Vue — plain Astro components only.
- Tailwind v4 dropped the old JS-config format; `tailwind.config.mjs` is a compat shim (brand colors + the DaisyUI plugin) loaded only via the `@config "../../tailwind.config.mjs";` line in `src/styles/global.css`. Editing Tailwind colors/plugins means editing that file, not inventing a `tailwind.config.js`.
- **Content collections:** registered in `src/content.config.ts` using the modern `glob` loader API (Astro 7 requires this form, not the legacy `src/content/config.ts`-as-registration pattern). The actual zod schemas live in `src/content/config.ts`:
  - `menu`: `name`, `description` (optional), `price`, `category` — JSON files under `src/content/menu/`.
  - `schedule`: `day` (enum of weekday names), `startTime`, `endTime`, `locationName`, `address` — JSON files under `src/content/schedule/`.
- **Pages** (`src/pages/`):
  - `index.astro` — home/hero, placeholder copy.
  - `menu.astro` — reads the `menu` collection.
  - `schedule.astro` — weekly table plus today's location, via `src/lib/today-location.ts`'s `getTodaysEntry`; the map is a plain Google Maps iframe embed (no API key).
  - `catering.astro` — events/catering inquiry form. **Visual-only, intentionally not wired to any backend** — no action/method/fetch/submit handler. Submitting it does nothing. Blocked on the owner setting up a real business email; don't wire this until that exists.
  - `gallery.astro` — lists `public/images/gallery/*` via `import.meta.glob`, using only the glob's **keys** (filenames), never its loader functions, so Vite's asset pipeline doesn't fingerprint/inline the images and break the stable `/images/gallery/<filename>` URLs the CMS writes.
  - `contact.astro` — placeholder hours/contact info; the shared Facebook URL lives in `src/lib/site-info.ts` (`facebookUrl`, also a placeholder — confirm the real one with the owner).
- **Brand layout:** `src/layouts/Layout.astro` wraps every page.
- **CMS:** Decap CMS at `public/admin/` (`index.html` + `config.yml`), GitHub backend. The owner edits menu/schedule/gallery entries through a form UI that commits straight to this repo. `config.yml`'s `repo:` and `base_url:` are filled in (`Wikid82/Savor-My-Flavor`, `https://smftestsite.hatfieldhosted.com`), reverse-proxied via Charon to the `decap-oauth` service's `/auth`/`/callback` routes. Decap's GitHub login needs a registered GitHub OAuth App; its Client ID/Secret go in `.env` (see `.env.example`), consumed by the `decap-oauth` compose service.
- **Tests:** Vitest (`npm test`). Covers `src/lib/contrast.ts`, the zod schemas in `src/content/config.ts`, `src/lib/today-location.ts`, and `docker/webhook/verify-signature.ts`.

## Self-hosted infra (`docker-compose.yml`, runs on Jeremy's VPS)

Compose project name is pinned to `smf` (not the checkout directory's basename — the `webhook` service re-runs compose commands from inside its own container where the mounted path has a different basename, and an unpinned name would spin up a second, differently-named stack).

- **`site`** — the actual site. `Dockerfile` is a multi-stage build: `node:22.23.4-alpine` (not `node:20-alpine`, which is EOL and hit by CVE-2026-111497) compiles the Astro project to `dist/`, then `nginx:alpine` serves it. Container name `smf-site`, published on host port 8020.
- **`decap-oauth`** — image `alukovenko/decapcms-oauth2`, makes Decap's GitHub-login OAuth flow work (GitHub OAuth Apps can't do the token exchange purely client-side). Container name `smf-decap-oauth`. Needs `OAUTH_CLIENT_ID`/`OAUTH_CLIENT_SECRET` in `.env`; `TRUSTED_ORIGIN` reuses the existing `ORIGIN` value. (Previously ran `ghcr.io/njfamirm/decap-cms-github-backend`, replaced after its `/auth` route was found to hang indefinitely — a dead end in its now-archived HTTP framework dependency, not a config issue.)
- **`webhook`** (`docker/webhook/`) — GitHub's repo webhook (Settings > Webhooks) POSTs here on every push to `main`. The service verifies the request's HMAC-SHA256 signature (`verify-signature.ts`, constant-time comparison) against `WEBHOOK_SECRET`, then runs the rebuild command below. This is what makes an owner's CMS edit go live with no human in the loop. Has host Docker-socket access and the compose project directory bind-mounted read-only at the *same absolute path* it's checked out at (compose identifies "its own" containers partly by recorded working directory) — but only ever runs the one fixed command below, never anything derived from the request body.

**Webhook's rebuild command** (`docker/webhook/server.ts`'s `REBUILD_COMMAND`): pulls, builds, explicitly stops+removes the old `site` container, then retries `docker compose up -d site` (up to 20 times, 3s apart - a 60s margin) rather than a single attempt. This VPS runs rootless Docker, where published ports are proxied by a userspace process (rootlesskit) whose delay releasing a port after the container holding it is removed has been observed to vary from under a second to past 10 seconds - a single `up -d site` right after `rm -f site`, or too small a retry budget, can still hit "address already in use" even though removal had already completed cleanly. See the comment above `REBUILD_COMMAND` for the full explanation and the more durable fix (routing around the host port entirely) if this budget ever isn't enough either. The manual VS Code task below does NOT need this: it isn't triggered back-to-back by rapid pushes the way the webhook is, and hasn't shown the race in practice.

## Deploy workflow

- **Code changes** (anything other than CMS-managed content): rebuild manually via the `.vscode/tasks.json` "Rebuild site" task (`docker compose up -d --build`, all services — not the webhook's command above).
- **Content changes** (menu/schedule/photos, via the Decap CMS): the CMS commits straight to `main`, GitHub's webhook fires, and the `webhook` service rebuilds automatically. No manual step.

## Rules

- **Free only.** No paid plugins, themes, or services — true for the whole stack (Astro, Tailwind, DaisyUI, Decap CMS, the self-hosted OAuth proxy and webhook service are all free/open-source).
- **Back up before risky changes.** There's no database to dump anymore. Before a destructive git-history rewrite (rebase, filter-branch, force-push) or a risky `docker-compose.yml`/infra change, make sure the current state is committed or otherwise recoverable first.
- **Never commit secrets:** `.env` (OAuth client ID/secret, webhook secret, `ORIGIN`) is gitignored; `.env.example` holds only placeholders. There is no user database or `wp-config.php` equivalent to worry about in this stack.
- Don't add dependencies the owner would need a developer to manage. Keep the CMS schema (`public/admin/config.yml`) and content-collection schemas (`src/content/config.ts`) in sync if either changes.

## Still placeholder / explicitly deferred

Treat all of the following as **not real** — don't mistake them for finished content or infra, and ask before replacing placeholder copy:

- All marketing copy, everywhere it appears (home, menu, schedule, catering, contact) — flagged inline with HTML comments where it matters most (e.g. `catering.astro`). Ask the user before writing real copy.
- `brand-grey-dark` / `brand-grey-light` hex values in `tailwind.config.mjs` — still need to be picked from the logo in GIMP.
- The catering form (`src/pages/catering.astro`) — visual only, unwired. Blocked on the owner having a real business email.
- `public/admin/config.yml`'s `repo:` and `base_url:` — literal placeholders, need the real repo slug and the deployed OAuth proxy's URL.
- Registering the actual GitHub OAuth App and filling in `.env` from it.
- Giving the owner collaborator access to this repo — optional, only once she's comfortable with the site; until then Jeremy may keep handling content edits himself.
- `src/lib/site-info.ts`'s `facebookUrl` — placeholder, confirm the real page URL with the owner.

## Commands

```bash
npm install
npm run dev       # local dev server
npm run build     # astro build -> dist/
npm run preview   # preview the built dist/
npm test          # vitest run
```

Rebuild/restart the deployed site (same steps the webhook uses, see above for the retry caveat):

```bash
docker compose build site && docker compose stop site && docker compose rm -f site && docker compose up -d site
```

## Git backup

This repo is both the working source and the backup — there's no separate WordPress-era split between tracked custom code and ignored third-party/core files. `.gitignore` excludes `node_modules/`, `dist/`, `.astro/` (generated types), `.env`/`.env.*` (except `.env.example`), and OS/editor files. Everything else — `src/`, `public/` (including CMS-managed content and uploaded images), `docker/`, `docker-compose.yml`, `Dockerfile`, config files — is tracked normally.
