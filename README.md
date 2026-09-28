# Savor My Flavor

Website for Savor My Flavor, a restaurant / food truck / bakery, built on [emdash](https://emdashcms.com).

## Layout

- `site/` is an Astro + emdash site derived from emdash's `templates/marketing`. It is overlaid onto that template at build time.
- `Dockerfile` builds it using the sibling `../emdash` checkout as the build context (`workspace:*` and pnpm catalog deps resolve from there).
- `docker-compose.yml` runs it on port 4321 with `smf-data` (SQLite) and `smf-uploads` volumes.

## Deploy

```
docker compose up -d --build        # keep data
docker compose down -v && docker compose up -d --build   # wipe data and re-seed
```

VS Code tasks for both are in `.vscode/tasks.json`.

- Code and styling changes need a rebuild. Content edits in `/_emdash/admin` do not.
- `site/seed/seed.json` only loads into an empty database, so seed changes need the wipe.
- Dependency versions come from emdash; `renovate.json` ignores `site/package.json` and the Dockerfile.

## Configuration

| Env var | Purpose |
| --- | --- |
| `EMDASH_SITE_URL` | Public https origin. Required for setup; used for passkeys and links. |
| `SMF_NOINDEX` | `true` (default) adds `noindex, nofollow`. Set `false` at launch. |

## Content

Pages: Home (`/`), Menu (`/menu`), Contact (`/contact`). Menu items, hours, testimonials, FAQ answers and emails are placeholders marked as such.
