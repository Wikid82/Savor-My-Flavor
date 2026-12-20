# Savor My Flavor - production image for the Astro static site.
#
# Multi-stage build: compile the Astro project to static HTML/CSS/JS in a
# Node build stage, then serve the result with nginx. No Node runtime (and
# none of its dependencies) ships in the final image.
#
# Rebuild/restart manually (Task 15's VS Code task runs this exact
# command):
#   docker compose build site && docker compose up -d site
# The Task 14 webhook runs a DIFFERENT, longer command that pulls from
# origin/main first - see docker-compose.yml's `webhook` service for why.

# ---- Stage 1: build ----
# node:20-alpine (as the task brief specified) is EOL and affected by
# CVE-2026-111497 (Brotli decoder OOB write/RCE); package.json also requires
# Node >=22.23.4. Using a patched 22.x release instead - still Alpine-based,
# same build steps.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder

WORKDIR /app

# Install dependencies first so this layer is cached unless package*.json
# change.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: serve ----
FROM nginx:alpine3.24@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8

COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
