// docker/webhook/server.ts
//
// Minimal HTTP server exposing POST /deploy for GitHub's repo webhook.
// On a verified push to refs/heads/main, rebuilds and restarts the `site`
// compose service by shelling out to the Docker CLI via the Docker socket
// mounted into this container (see docker-compose.yml). Any other request -
// wrong path, wrong method, missing/invalid signature, or a push to a
// branch other than main - gets a response and no side effect.
//
// Security notes:
//   - Signature verification happens before anything else touches the
//     payload's content (ref, etc.), and before any shell command runs.
//   - The rebuild command is a fixed string, never built from request data,
//     so there is no command-injection surface from the webhook payload.
//   - Unexpected errors are caught so a malformed request can never crash
//     the process or leak a stack trace to the caller.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { exec } from 'node:child_process';
import { verifyGithubSignature } from './verify-signature.ts';

const PORT = Number(process.env.PORT ?? 8040);
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

if (!WEBHOOK_SECRET) {
  // Fail fast and loud - never listen without a secret configured, since
  // that would make verifyGithubSignature reject everything (or worse, if
  // ever changed to tolerate an empty secret).
  console.error('WEBHOOK_SECRET is not set. Refusing to start.');
  process.exit(1);
}

// Exact command Task 13/docker-compose.yml's `webhook` service document -
// keep this string identical if either changes. Pulls origin/main first
// (--ff-only, so a diverged local checkout fails loudly instead of being
// force-merged) so that Decap's GitHub commits actually reach this
// checkout before the rebuild - without the pull, this command would only
// ever rebuild whatever was already on disk. This is deliberately NOT the
// same command .vscode/tasks.json's manual "Rebuild site" task runs - that
// one rebuilds local, possibly-uncommitted developer changes and must
// never silently pull over them.
// This host runs rootless Docker, where published ports are proxied through
// a separate userspace process (rootlesskit) rather than the kernel. Even
// after `docker compose stop site && docker compose rm -f site` fully
// completes (confirmed in logs - "Removed" logged before the next step
// runs), rootlesskit can take a while longer to actually close its listener
// on 8020: `up -d site` right after a clean removal has been observed to
// fail on "address already in use" anywhere from under a second up past 10
// seconds later, with nothing else on the host holding that port - the lag
// is variable, not a fixed short delay. A first version of this retry loop
// used 5 attempts / 2s apart (10s total) and still wasn't always enough.
// 20 attempts / 3s apart (60s total) gives a much wider margin; if it's
// still not enough, the real fix is to stop publishing a host port for
// `site` at all and have the reverse proxy reach it over the `smf` Docker
// network by container name instead (no host port = no rootlesskit lag to
// race), the same way the webhook/decap-oauth setup could.
const REBUILD_COMMAND = [
  'git pull --ff-only origin main',
  'docker compose build site',
  'docker compose stop site',
  'docker compose rm -f site',
  'n=0; until docker compose up -d site; do n=$((n+1)); if [ "$n" -ge 20 ]; then exit 1; fi; echo "up -d site failed (attempt $n/20) - likely still waiting on rootlesskit to release port 8020, retrying in 3s..." >&2; sleep 3; done',
].join(' && ');

// GitHub webhook payloads are at most 25 MB. Reject anything larger while
// still reading it, rather than buffering an unbounded body into memory -
// this endpoint is reachable over the internet (once behind the reverse
// proxy) and unauthenticated until the signature on the full body is
// checked, so an oversized request shouldn't even get that far.
const MAX_BODY_BYTES = 25 * 1024 * 1024;

class PayloadTooLargeError extends Error {}

// Writes the 413 response itself (rather than just rejecting and letting
// the caller write it) before destroying the request's socket - once the
// socket is destroyed, the response can no longer be written.
function readBody(req: IncomingMessage, res: ServerResponse): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        if (!res.headersSent) {
          res.writeHead(413, { 'Content-Type': 'text/plain' });
          res.end('payload too large');
        }
        req.destroy();
        reject(new PayloadTooLargeError('payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// Serializes rebuilds so overlapping webhook deliveries (e.g. a CMS
// content save plus a media upload firing within seconds of each other)
// never run two concurrent `git pull`/`docker compose up` invocations
// against the same checkout and container - which can collide on
// .git/index.lock or on recreating the same container. If a rebuild is
// requested while one is already running, it's not dropped: a flag is set
// to run exactly one more rebuild immediately after the current one
// finishes, rather than starting a second overlapping run.
let rebuildInProgress = false;
let rebuildQueued = false;

function runRebuild(): void {
  rebuildInProgress = true;
  exec(REBUILD_COMMAND, (error, stdout, stderr) => {
    if (error) {
      console.error('Rebuild failed:', error.message);
      if (stderr) console.error(stderr);
    } else {
      console.log('Rebuild complete.');
      if (stdout) console.log(stdout);
    }

    rebuildInProgress = false;
    if (rebuildQueued) {
      rebuildQueued = false;
      runRebuild();
    }
  });
}

function triggerRebuild(): void {
  if (rebuildInProgress) {
    rebuildQueued = true;
    return;
  }
  runRebuild();
}

async function handleDeploy(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readBody(req, res);
  const signature = req.headers['x-hub-signature-256'];
  const signatureHeader = Array.isArray(signature) ? signature[0] : signature;

  if (!verifyGithubSignature(body, signatureHeader, WEBHOOK_SECRET!)) {
    res.writeHead(401, { 'Content-Type': 'text/plain' });
    res.end('invalid signature');
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('invalid payload');
    return;
  }

  const ref = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).ref : undefined;

  if (ref !== 'refs/heads/main') {
    // Signature is valid but this isn't a push to main (e.g. a different
    // branch, or a non-push event) - acknowledge without rebuilding.
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ignored: not a push to main');
    return;
  }

  res.writeHead(202, { 'Content-Type': 'text/plain' });
  res.end('rebuild triggered');
  triggerRebuild();
}

const server = createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/deploy') {
    handleDeploy(req, res).catch((err) => {
      // readBody already writes the 413 response itself before rejecting
      // with this - nothing left to do here but avoid logging it as an
      // unexpected error.
      if (err instanceof PayloadTooLargeError) {
        return;
      }
      console.error('Unexpected error handling /deploy:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('internal error');
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
});

server.listen(PORT, () => {
  console.log(`Webhook rebuild service listening on port ${PORT}`);
});
