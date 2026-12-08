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

// Exact command Task 13 documents in the Dockerfile/docker-compose.yml -
// keep this string identical if either changes.
const REBUILD_COMMAND = 'docker compose build site && docker compose up -d site';

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function triggerRebuild(): void {
  exec(REBUILD_COMMAND, (error, stdout, stderr) => {
    if (error) {
      console.error('Rebuild failed:', error.message);
      if (stderr) console.error(stderr);
      return;
    }
    console.log('Rebuild complete.');
    if (stdout) console.log(stdout);
  });
}

async function handleDeploy(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readBody(req);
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
