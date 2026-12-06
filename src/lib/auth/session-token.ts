import crypto from 'crypto';

export const ADMIN_SESSION_COOKIE = 'cmr_admin_session';
export const SESSION_TTL_DAYS = 14;

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function sessionExpiryDate(from = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}
