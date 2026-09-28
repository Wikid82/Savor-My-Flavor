# Builds the Savor My Flavor site (./site) with the emdash monorepo as build
# context. ./site is overlaid onto templates/marketing so workspace:* deps and
# the pnpm catalog still resolve. Adapted from emdash/Dockerfile.
FROM node:22-slim AS base

RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /app

# ---- Install dependencies ----
FROM base AS deps

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY patches/ patches/
COPY packages/ packages/
COPY templates/ templates/
COPY demos/ demos/
COPY docs/package.json docs/package.json
COPY e2e/fixture/package.json e2e/fixture/package.json

# Overlay only the site's package.json for install, so site source edits don't
# invalidate the (slow) dependency install layer. The full site is overlaid in
# the build stage below.
RUN rm -rf templates/marketing
COPY --from=site package.json templates/marketing/package.json

RUN sed -i '/slidev/d' pnpm-workspace.yaml
# The forms plugin is added to the overlaid site's package.json, which the
# emdash lockfile does not know about, so the lockfile must be allowed to update.
# pnpm store is kept in a BuildKit cache mount so reinstalls skip re-downloading.
RUN --mount=type=cache,id=smf-pnpm-store,target=/pnpm/store \
    pnpm install --no-frozen-lockfile --store-dir /pnpm/store

# ---- Build ----
FROM deps AS build

COPY . .

RUN sed -i '/slidev/d;/verifyDepsBeforeRun/d' pnpm-workspace.yaml

ENV NODE_OPTIONS=--max-old-space-size=4096

# Build the emdash packages BEFORE overlaying the site. `pnpm build` only builds
# ./packages/**, so this layer stays cached across site-only changes.
RUN pnpm build

# COPY . . brought the stock template back; re-apply the overlay
RUN rm -rf templates/marketing
COPY --from=site . templates/marketing/

RUN sed -i 's|file:./data.db|file:./data/data.db|' templates/marketing/astro.config.mjs

RUN pnpm --filter @emdash-cms/template-marketing build

RUN pnpm --filter @emdash-cms/template-marketing deploy /deploy --prod --legacy

RUN cp -r /app/templates/marketing/dist /deploy/dist
RUN cp -r /app/templates/marketing/seed /deploy/seed
RUN cp /app/templates/marketing/astro.config.mjs /deploy/astro.config.mjs

# ---- Runtime ----
FROM node:22-slim

WORKDIR /app
COPY --from=build /deploy .

RUN mkdir -p data uploads \
    && ln -s /app/node_modules/.pnpm/node_modules/kysely /app/node_modules/kysely

ENV HOST=0.0.0.0
ENV PORT=4321
EXPOSE 4321

CMD ["node", "./dist/server/entry.mjs"]
