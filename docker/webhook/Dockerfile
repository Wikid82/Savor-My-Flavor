# Savor My Flavor - webhook-triggered rebuild service.
#
# Small standalone Node service: verifies a GitHub push webhook's HMAC-SHA256
# signature and, if valid and the push is to main, rebuilds/restarts the
# `site` compose service via the Docker CLI (needs the host's Docker socket
# mounted in - see docker-compose.yml).
#
# The docker CLI (but not a full Docker Engine) is installed so `exec`ing
# `docker compose ...` inside this container talks to the host daemon over
# the mounted socket.
#
# Runs as a non-root `webhook` user. The container still starts as root
# (entrypoint.sh needs it to read the mounted socket's GID and create a
# matching group), but entrypoint.sh drops to `webhook` via su-exec before
# the Node process itself ever runs - the app code never executes as root.
FROM node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb

# docker-cli-compose provides `docker compose`; docker-cli provides `docker`.
# su-exec drops privileges without the extra overhead/surface of a full su.
RUN apk add --no-cache docker-cli docker-cli-compose su-exec

RUN addgroup -S webhook && adduser -S -G webhook webhook

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY verify-signature.ts server.ts entrypoint.sh ./
RUN chmod +x entrypoint.sh

EXPOSE 8040

ENTRYPOINT ["/app/entrypoint.sh"]
