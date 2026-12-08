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
FROM node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS builder

WORKDIR /app

# Install dependencies first so this layer is cached unless package*.json
# change.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: serve ----
FROM nginx:alpine3.24@sha256:7fc0fb4af7bf006aeb31aea88069976060f8f0a0a86b667126742cc17f4e31ae

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
