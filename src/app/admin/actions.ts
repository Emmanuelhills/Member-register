'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { admins } from '@/db/schema';
import { adminLoginSchema } from '@/lib/validation/admin';
import { verifyPassword } from '@/lib/auth/password';
import { createAdminSession, deleteCurrentAdminSession, getCurrentAdmin } from '@/lib/auth/session';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from '@/services/activity.service';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getClientIpFromHeaders, hashIdentifier } from '@/lib/security/request';
import { headers } from 'next/headers';

export type ActionState = { ok: boolean; message?: string };

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = {
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  };
  const parsed = adminLoginSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Invalid email or password.' };

  const h = await headers();
  const ipHash = hashIdentifier(getClientIpFromHeaders(h));
  const rl = await checkRateLimit({ requestType: 'admin_login', identifierHash: ipHash, limit: 10, windowSeconds: 15 * 60, blockSeconds: 15 * 60 });
  if (!rl.allowed) return { ok: false, message: 'Too many login attempts. Please try again later.' };

  const emailNormalized = normalizeEmail(parsed.data.email);
  if (!emailNormalized) return { ok: false, message: 'Invalid email or password.' };

  const rows = await db.select().from(admins).where(eq(admins.emailNormalized, emailNormalized)).limit(1);
  const admin = rows[0];
  if (!admin || !admin.isActive) {
    return { ok: false, message: 'Invalid email or password.' };
  }

  const valid = await verifyPassword(parsed.data.password, admin.passwordHash);
  if (!valid) {
    await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_LOGIN_FAILED', entityType: 'admin', entityId: admin.id, ipHash });
    return { ok: false, message: 'Invalid email or password.' };
  }

  await db.update(admins).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(admins.id, admin.id));
  await createAdminSession(admin.id);
  await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_LOGIN', entityType: 'admin', entityId: admin.id, ipHash });

  redirect('/admin/dashboard');
}

export async function logoutAction() {
  const admin = await getCurrentAdmin();
  await deleteCurrentAdminSession();
  if (admin) {
    await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_LOGOUT', entityType: 'admin', entityId: admin.id });
  }
  redirect('/admin/login');
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, 'Password must be at least 10 characters.'),
  confirmPassword: z.string().min(1),
}).refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { ok: false, message: 'Unauthorized.' };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get('currentPassword') ?? ''),
    newPassword: String(formData.get('newPassword') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.errors[0]?.message ?? 'Invalid input.' };

  const rows = await db.select().from(admins).where(eq(admins.id, admin.id)).limit(1);
  const row = rows[0];
  if (!row) return { ok: false, message: 'Unauthorized.' };

  const valid = await verifyPassword(parsed.data.currentPassword, row.passwordHash);
  if (!valid) return { ok: false, message: 'Current password is incorrect.' };

  const { hashPassword } = await import('@/lib/auth/password');
  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(admins).set({ passwordHash, updatedAt: new Date() }).where(eq(admins.id, admin.id));
  await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_CHANGED', entityType: 'admin', entityId: admin.id });

  return { ok: true, message: 'Password updated successfully.' };
}

