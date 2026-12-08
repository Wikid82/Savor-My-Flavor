// docker/webhook/verify-signature.test.ts
import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyGithubSignature } from './verify-signature';

const secret = 'test-secret';
const payload = '{"ref":"refs/heads/main"}';

function sign(body: string, withSecret: string): string {
  return 'sha256=' + createHmac('sha256', withSecret).update(body).digest('hex');
}

describe('verifyGithubSignature', () => {
  it('accepts a correctly signed payload', () => {
    expect(verifyGithubSignature(payload, sign(payload, secret), secret)).toBe(true);
  });
  it('rejects a forged signature (too short, caught by the length guard)', () => {
    expect(verifyGithubSignature(payload, 'sha256=deadbeef', secret)).toBe(false);
  });
  it('rejects a missing signature', () => {
    expect(verifyGithubSignature(payload, undefined, secret)).toBe(false);
  });

  // The cases above never reach the actual timingSafeEqual comparison - a
  // too-short signature is rejected by the length guard, and a missing
  // header is rejected before any HMAC is computed. If the comparison
  // itself were replaced with `return true`, all three would still pass.
  // The cases below are full-length, correctly-hex-encoded signatures that
  // can only be rejected by the real comparison.
  it('rejects a full-length signature computed with the wrong secret', () => {
    const wrongSecretSig = sign(payload, 'a-different-secret');
    expect(verifyGithubSignature(payload, wrongSecretSig, secret)).toBe(false);
  });

  it('rejects a valid signature for a different (tampered) payload', () => {
    const tamperedPayload = '{"ref":"refs/heads/evil"}';
    const sigForOriginalPayload = sign(payload, secret);
    // Correct secret, correct length, but computed over different content
    // than what's actually being verified.
    expect(verifyGithubSignature(tamperedPayload, sigForOriginalPayload, secret)).toBe(false);
  });

  it('rejects a sha1= prefixed signature even with a correct-looking digest', () => {
    const sha1StyleSig = 'sha1=' + createHmac('sha256', secret).update(payload).digest('hex');
    expect(verifyGithubSignature(payload, sha1StyleSig, secret)).toBe(false);
  });

  it('rejects a same-length signature containing non-hex characters', () => {
    // Node's Buffer.from(str, 'hex') does not throw on invalid hex - it
    // stops decoding at the first invalid character and returns a SHORTER
    // buffer, which is then caught by the existing length-mismatch guard
    // rather than by timingSafeEqual itself. Confirmed here rather than
    // assumed: this case must still end up rejected either way.
    const correctHex = sign(payload, secret).slice('sha256='.length);
    const nonHexSameLength = 'g'.repeat(correctHex.length); // 'g' is not a hex digit
    expect(verifyGithubSignature(payload, `sha256=${nonHexSameLength}`, secret)).toBe(false);
  });
});
