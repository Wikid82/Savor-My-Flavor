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

# The bind-mounted project directory (docker-compose.yml's "${PWD}:${PWD}")
# is owned by whatever UID owns the checkout on the host, which generally
# isn't this container's `webhook` user's UID. Git refuses to operate
# ("dubious ownership") on a repo it doesn't own unless that path is
# explicitly marked safe. This container only ever runs the one fixed
# `git pull --ff-only origin main` against this exact path (see server.ts),
# so trusting it here is scoped to that single, known use.
#
# --global here means "webhook"'s own gitconfig (this container has no
# other users), written before we drop to that user below.
su-exec webhook git config --global --add safe.directory "$PWD"

# safe.directory above only satisfies git's ownership check - it does NOT
# grant actual Unix write permission on the directory. `git pull` needs to
# write inside $PWD/.git (fetch objects, update refs, etc.), and this
# container's `webhook` user is a different UID than whatever host user
# owns the checkout. Same approach as the Docker socket above: join
# whatever group owns the mounted directory, so `webhook` gets write
# access IF that directory is group-writable on the host.
#
# This is a real precondition, not automatic: on the VPS, the checked-out
# project directory must actually be group-writable (e.g. `chmod -R g+w`
# once, or cloned with a shared group) for the webhook's `git pull` step
# to succeed. If it isn't, `git pull` will fail with a permission error
# and the rebuild will be logged as failed (see server.ts's exec callback)
# rather than silently doing nothing - but nothing here can fix host-side
# directory permissions from inside the image, since that's specific to
# how Jeremy's VPS checkout was created.
if [ -d "$PWD" ]; then
  DIR_GID=$(stat -c '%g' "$PWD")
  if ! getent group "$DIR_GID" >/dev/null 2>&1; then
    addgroup -g "$DIR_GID" projectdir 2>/dev/null || true
  fi
  DIR_GROUP_NAME=$(getent group "$DIR_GID" | cut -d: -f1)
  [ -n "$DIR_GROUP_NAME" ] && addgroup webhook "$DIR_GROUP_NAME" 2>/dev/null || true
fi

# Use the absolute path to tsx/server.ts (rather than "npm run start",
# which resolves server.ts relative to the process's cwd) because
# docker-compose.yml deliberately sets this container's working_dir to the
# bind-mounted compose project directory, not /app - the rebuild command
# this server shells out to must run from there, not from /app.
exec su-exec webhook /app/node_modules/.bin/tsx /app/server.ts
