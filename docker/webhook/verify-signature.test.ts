// docker/webhook/verify-signature.test.ts
import { describe, it, expect } from 'vitest';
import { verifyGithubSignature } from './verify-signature';

const secret = 'test-secret';
const payload = '{"ref":"refs/heads/main"}';

describe('verifyGithubSignature', () => {
  it('accepts a correctly signed payload', () => {
    const crypto = require('node:crypto');
    const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
    expect(verifyGithubSignature(payload, sig, secret)).toBe(true);
  });
  it('rejects a forged signature', () => {
    expect(verifyGithubSignature(payload, 'sha256=deadbeef', secret)).toBe(false);
  });
  it('rejects a missing signature', () => {
    expect(verifyGithubSignature(payload, undefined, secret)).toBe(false);
  });
});
