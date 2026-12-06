import { db } from '@/db';
import { requestRateLimits } from '@/db/schema';
import { and, eq } from 'drizzle-orm';

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
};

export async function checkRateLimit(opts: {
  requestType: string;
  identifierHash: string;
  limit: number;
  windowSeconds: number;
  blockSeconds?: number;
}): Promise<RateLimitResult> {
  const now = new Date();
  const windowStartThreshold = new Date(now.getTime() - opts.windowSeconds * 1000);

  const existing = await db
    .select()
    .from(requestRateLimits)
    .where(and(eq(requestRateLimits.requestType, opts.requestType), eq(requestRateLimits.identifierHash, opts.identifierHash)))
    .limit(1);

  const row = existing[0];

  if (row?.blockedUntil && row.blockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((row.blockedUntil.getTime() - now.getTime()) / 1000),
    };
  }

  if (!row || row.windowStartedAt < windowStartThreshold) {
    await db
      .insert(requestRateLimits)
      .values({
        requestType: opts.requestType,
        identifierHash: opts.identifierHash,
        requestCount: 1,
        windowStartedAt: now,
        blockedUntil: null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [requestRateLimits.requestType, requestRateLimits.identifierHash],
        set: { requestCount: 1, windowStartedAt: now, blockedUntil: null, updatedAt: now },
      });
    return { allowed: true, remaining: Math.max(0, opts.limit - 1) };
  }

  const nextCount = row.requestCount + 1;
  const blocked = nextCount > opts.limit;
  const blockedUntil = blocked ? new Date(now.getTime() + (opts.blockSeconds ?? opts.windowSeconds) * 1000) : null;

  await db
    .update(requestRateLimits)
    .set({ requestCount: nextCount, blockedUntil, updatedAt: now })
    .where(and(eq(requestRateLimits.requestType, opts.requestType), eq(requestRateLimits.identifierHash, opts.identifierHash)));

  return {
    allowed: !blocked,
    remaining: Math.max(0, opts.limit - nextCount),
    retryAfterSeconds: blockedUntil ? Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000) : undefined,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = { 'X-RateLimit-Remaining': String(result.remaining) };
  if (result.retryAfterSeconds) headers['Retry-After'] = String(result.retryAfterSeconds);
  return headers;
}
