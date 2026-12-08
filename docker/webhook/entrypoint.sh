#!/bin/sh
# Drops from root to the unprivileged `webhook` user before running the
# server, after granting that user access to the mounted Docker socket.
#
# The socket's group GID varies per host, so it can't be baked into the
# image at build time: this script reads the actual GID of the mounted
# socket at container start, creates (or reuses) a matching local group,
# adds `webhook` to it, then execs the server as `webhook` via su-exec -
# never as root.
set -e

SOCK=/var/run/docker.sock

if [ -S "$SOCK" ]; then
  SOCK_GID=$(stat -c '%g' "$SOCK")
  if ! getent group "$SOCK_GID" >/dev/null 2>&1; then
    addgroup -g "$SOCK_GID" dockersock
  fi
  GROUP_NAME=$(getent group "$SOCK_GID" | cut -d: -f1)
  addgroup webhook "$GROUP_NAME" 2>/dev/null || true
fi

# Use the absolute path to tsx/server.ts (rather than "npm run start",
# which resolves server.ts relative to the process's cwd) because
# docker-compose.yml deliberately sets this container's working_dir to the
# bind-mounted compose project directory, not /app - the rebuild command
# this server shells out to must run from there, not from /app.
exec su-exec webhook /app/node_modules/.bin/tsx /app/server.ts
