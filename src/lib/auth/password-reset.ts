import { and, eq, isNull, gt } from 'drizzle-orm';
import { db } from '@/db';
import { adminPasswordResets, admins } from '@/db/schema';
import { hashSessionToken, generateSessionToken } from './session-token';

const RESET_TTL_MINUTES = 60;

export async function createPasswordResetToken(adminId: string, ipHash?: string | null) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);

  await db.insert(adminPasswordResets).values({
    adminId,
    tokenHash,
    expiresAt,
    ipHash: ipHash ?? null,
  });

  return { token, expiresAt };
}

export async function consumePasswordResetToken(token: string) {
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const rows = await db
    .select({
      id: adminPasswordResets.id,
      adminId: adminPasswordResets.adminId,
      expiresAt: adminPasswordResets.expiresAt,
      usedAt: adminPasswordResets.usedAt,
      adminIsActive: admins.isActive,
    })
    .from(adminPasswordResets)
    .innerJoin(admins, eq(adminPasswordResets.adminId, admins.id))
    .where(and(eq(adminPasswordResets.tokenHash, tokenHash), isNull(adminPasswordResets.usedAt), gt(adminPasswordResets.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row || !row.adminIsActive) return null;

  await db.update(adminPasswordResets).set({ usedAt: now }).where(eq(adminPasswordResets.id, row.id));
  return { adminId: row.adminId, resetId: row.id };
}
