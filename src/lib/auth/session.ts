import { cookies, headers } from 'next/headers';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '@/db';
import { adminSessions, admins } from '@/db/schema';
import { ADMIN_SESSION_COOKIE, generateSessionToken, hashSessionToken, sessionExpiryDate } from './session-token';
import { hashIdentifier, getClientIpFromHeaders } from '@/lib/security/request';

export type AuthAdmin = {
  id: string;
  fullName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
  isActive: boolean;
};

type SessionRow = {
  sessionId: string;
  expiresAt: Date;
  admin: AuthAdmin;
};

async function getRequestMeta() {
  const h = await headers();
  const ip = getClientIpFromHeaders(h);
  const ua = h.get('user-agent')?.slice(0, 500) ?? null;
  return { ipHash: hashIdentifier(ip), userAgent: ua };
}

export async function createAdminSession(adminId: string) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = sessionExpiryDate();
  const meta = await getRequestMeta();

  await db.insert(adminSessions).values({
    adminId,
    tokenHash,
    expiresAt,
    ipHash: meta.ipHash,
    userAgent: meta.userAgent,
    lastSeenAt: new Date(),
  });

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function deleteCurrentAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (token) {
    const tokenHash = hashSessionToken(token);
    await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
  }
  cookieStore.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(0),
  });
}

export async function getCurrentSession(): Promise<SessionRow | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const rows = await db
    .select({
      sessionId: adminSessions.id,
      expiresAt: adminSessions.expiresAt,
      adminId: admins.id,
      fullName: admins.fullName,
      email: admins.email,
      role: admins.role,
      isActive: admins.isActive,
    })
    .from(adminSessions)
    .innerJoin(admins, eq(adminSessions.adminId, admins.id))
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (!row.isActive) {
    // Deactivated admin: invalidate session immediately.
    await db.delete(adminSessions).where(eq(adminSessions.id, row.sessionId));
    cookieStore.set(ADMIN_SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', expires: new Date(0) });
    return null;
  }

  // Sliding touch (best-effort; no await blocking critical path too much)
  await db.update(adminSessions).set({ lastSeenAt: now }).where(eq(adminSessions.id, row.sessionId));

  return {
    sessionId: row.sessionId,
    expiresAt: row.expiresAt,
    admin: {
      id: row.adminId,
      fullName: row.fullName,
      email: row.email,
      role: row.role,
      isActive: row.isActive,
    },
  };
}

export async function getCurrentAdmin(): Promise<AuthAdmin | null> {
  const session = await getCurrentSession();
  return session?.admin ?? null;
}
