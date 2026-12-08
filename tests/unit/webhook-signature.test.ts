import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { verifySvixSignature } from '@/lib/security/webhook-signature';

function makeSig(secret: string, payload: string, id: string, timestamp: string) {
  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const signed = `${id}.${timestamp}.${payload}`;
  const sig = crypto.createHmac('sha256', secretBytes).update(signed).digest('base64');
  return `v1,${sig}`;
}

describe('verifySvixSignature', () => {
  it('verifies a valid signature', () => {
    const rawSecret = crypto.randomBytes(32).toString('base64');
    const secret = `whsec_${rawSecret}`;
    const payload = JSON.stringify({ type: 'email.delivered', data: { id: 'abc' } });
    const id = 'msg_123';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = makeSig(secret, payload, id, timestamp);
    expect(verifySvixSignature(secret, payload, { id, timestamp, signature })).toBe(true);
  });

  it('rejects invalid signature', () => {
    const rawSecret = crypto.randomBytes(32).toString('base64');
    const secret = `whsec_${rawSecret}`;
    const payload = '{"ok":true}';
    const id = 'msg_123';
    const timestamp = String(Math.floor(Date.now() / 1000));
    expect(verifySvixSignature(secret, payload, { id, timestamp, signature: 'v1,badsig' })).toBe(false);
  });
});
