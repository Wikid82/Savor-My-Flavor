// docker/webhook/verify-signature.ts
//
// Verifies that a webhook payload was genuinely signed by GitHub, using the
// X-Hub-Signature-256 header GitHub sends ("sha256=<hex hmac>"). Comparison
// is constant-time (crypto.timingSafeEqual) to avoid a timing side-channel
// that could let an attacker recover the correct signature byte-by-byte.
//
// Any malformed input (missing header, wrong prefix, wrong length) returns
// false cleanly rather than throwing - timingSafeEqual throws on a length
// mismatch, so that case is guarded explicitly below.
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyGithubSignature(
  payload: string,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature || !signature.startsWith('sha256=')) {
    return false;
  }

  const providedHex = signature.slice('sha256='.length);
  const expectedHex = createHmac('sha256', secret).update(payload).digest('hex');

  let providedBuf: Buffer;
  let expectedBuf: Buffer;
  try {
    providedBuf = Buffer.from(providedHex, 'hex');
    expectedBuf = Buffer.from(expectedHex, 'hex');
  } catch {
    return false;
  }

  if (providedBuf.length !== expectedBuf.length || providedBuf.length === 0) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}
