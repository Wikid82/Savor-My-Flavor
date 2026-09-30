# Savor My Flavor

Marketing website for a friend's food truck business. The owner is not technical and currently has only a Facebook page. The site is a blank canvas; this repo is also a private backup of the site.

## Client brief

- **Goal:** marketing and discovery, not direct ordering. No online checkout.
- **Typical content:** home/hero, menu, weekly schedule and current location, events and catering inquiry form, photo gallery, hours, contact, link to Facebook.
- **Maintainability comes first.** The owner will need to edit text, photos, the menu and the schedule without help. Prefer core blocks, patterns and editable template parts over custom code. Avoid anything that needs a developer to update routine content.
- **Branding:** palette taken from the logo. No special font and no existing copy, so use a clean system/web-safe or Google font stack and ask before writing marketing copy.

  | Role | Color |
  |---|---|
  | Orange (the chef in the logo) | `#e27844` |
  | Red (the logo text) | `#65181e` |
  | Dark grey | TBD (pick from the logo in GIMP) |
  | Light grey | TBD (pick from the logo in GIMP) |
  | White | `#ffffff` |

  Define these as `theme.json` color presets, and check text/background contrast (WCAG AA) before using them together. Orange on white is a likely failure for body text.

## Stack

- WordPress (latest) + MySQL, run with Docker Compose (`docker-compose.yml`).
- Containers: `SMF-Site` (WordPress, http://localhost:8383) and `SMF-DB` (MySQL). Network: `SMF`.
- Bind-mounted volumes, set in `.env` (never commit `.env`):
  - `wordpress/` -> `/var/www/html`
  - `db/` -> `/var/lib/mysql` (root-owned files; not readable by the `jeremy` user)
- Active theme: Twenty Twenty-Five (temporary). Plugins: TLP Food Menu (active), Akismet (inactive).
- The earlier Astro/EmDash attempt was abandoned; it lives only in git history (commit `7a21988`). Do not restore it.

## Theme plan

Build a **standalone block theme from scratch** at `wordpress/wp-content/themes/savor-my-flavor/` (no parent theme): `theme.json`, `templates/`, `parts/`, `patterns/`, `style.css`. Edit theme files on disk, not in the Site Editor, so the work is versioned. Use the `wp-block-themes` and `wp-patterns` skills. This folder must be un-ignored in `.gitignore` when it's created, since all of `wp-content/themes` is ignored by default.

## Rules

- **Free only.** No pro plugins or themes, no paid dependencies, no upsell nags.
- **Back up before risky changes.** Run `scripts/backup-db.sh` before removing plugins or themes, running `search-replace`, or migrating data.
- **Never commit secrets or user data:** `.env`, `wp-config.php`, timestamped dumps in `backup/`, or the `wp_users` table.
- Don't add plugins the owner can't manage. Prefer few, well-maintained plugins.

## Commands

WP-CLI isn't in the site image. Run it with a throwaway container that shares the site's volumes:

```bash
wp() { docker run --rm --user 33:33 --network SMF --volumes-from SMF-Site \
  --env-file <(docker exec SMF-Site env | grep '^WORDPRESS_DB') wordpress:cli wp "$@"; }
wp plugin list
wp theme activate savor-my-flavor
```

Database backup (writes a timestamped dump plus `backup/db-latest.sql`, excluding `wp_users`):

```bash
./scripts/backup-db.sh
```

The app DB user can't lock tables, so dumps aren't transaction-consistent. Run it when nobody is editing.

Restoring `db-latest.sql` onto a fresh DB has no users. Recreate an admin with `wp user create`.

## Git backup

Tracked: `docker-compose.yml`, `renovate.json`, `scripts/`, `wordpress/wp-content/uploads`, `wordpress/wp-content/fonts`, `wordpress-manifest.txt`, `backup/db-latest.sql`, and the custom theme.

Ignored: `.env`, `db/`, WordPress core, `wp-config.php`, third-party plugins and themes, `.claude/`, timestamped `backup/*.sql`.

After installing or removing a theme or plugin, regenerate `wordpress-manifest.txt` (name and version of everything installed) and commit it.

## Skills

WordPress skills are symlinked into `.claude/skills/` from a clone of `WordPress/agent-skills` (update with `git pull` in `.claude/skills/agent-skills`). Most relevant here: `wp-block-themes`, `wp-patterns`, `wp-block-development`, `wp-plugin-development`, `wp-wpcli-and-ops`, `wp-performance`, `wordpress-router`. Skills load at session start.
