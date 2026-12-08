import crypto from 'crypto';

export function verifySvixSignature(secret: string, payload: string, headers: { id: string; timestamp: string; signature: string }) {
  const secretBytes = Buffer.from(secret.startsWith('whsec_') ? secret.slice(6) : secret, 'base64');
  const signedContent = `${headers.id}.${headers.timestamp}.${payload}`;
  const expected = crypto.createHmac('sha256', secretBytes).update(signedContent).digest('base64');
  const sigs = headers.signature.split(' ').map((p) => p.split(',')[1]).filter(Boolean);
  return sigs.some((sig) => {
    try { return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)); } catch { return false; }
  });
}
