'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { db } from '@/db';
import { admins } from '@/db/schema';
import { adminLoginSchema } from '@/lib/validation/admin';
import { verifyPassword, hashPassword } from '@/lib/auth/password';
import { createAdminSession, deleteCurrentAdminSession, getCurrentAdmin } from '@/lib/auth/session';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from '@/services/activity.service';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getClientIpFromHeaders, hashIdentifier } from '@/lib/security/request';
import { createPasswordResetToken, consumePasswordResetToken } from '@/lib/auth/password-reset';
import { sendTestEmail } from '@/lib/email/resend';

async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host) return;
  try {
    const o = new URL(origin);
    if (o.host !== host) throw new Error('Invalid origin');
  } catch {
    throw new Error('Invalid origin');
  }
}
export type ActionState = { ok: boolean; message?: string };

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertSameOrigin();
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
  await assertSameOrigin();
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
  await assertSameOrigin();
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

  const passwordHashValue = await hashPassword(parsed.data.newPassword);
  await db.update(admins).set({ passwordHash: passwordHashValue, updatedAt: new Date() }).where(eq(admins.id, admin.id));

  // Invalidate other sessions after password change, then recreate current session.
  const { adminSessions } = await import('@/db/schema');
  await db.delete(adminSessions).where(eq(adminSessions.adminId, admin.id));
  await createAdminSession(admin.id);

  await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_CHANGED', entityType: 'admin', entityId: admin.id });

  return { ok: true, message: 'Password updated successfully.' };
}

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertSameOrigin();
  const parsed = forgotPasswordSchema.safeParse({ email: String(formData.get('email') ?? '') });
  // Always return generic success to avoid account enumeration.
  if (!parsed.success) return { ok: true, message: 'If an admin account exists for that email, a password reset link has been sent.' };

  const h = await headers();
  const ipHash = hashIdentifier(getClientIpFromHeaders(h));
  const rl = await checkRateLimit({ requestType: 'admin_password_reset_request', identifierHash: ipHash, limit: 5, windowSeconds: 15 * 60, blockSeconds: 15 * 60 });
  if (!rl.allowed) return { ok: true, message: 'If an admin account exists for that email, a password reset link has been sent.' };

  const emailNormalized = normalizeEmail(parsed.data.email);
  if (!emailNormalized) return { ok: true, message: 'If an admin account exists for that email, a password reset link has been sent.' };

  const rows = await db.select().from(admins).where(eq(admins.emailNormalized, emailNormalized)).limit(1);
  const admin = rows[0];
  if (!admin || !admin.isActive) {
    return { ok: true, message: 'If an admin account exists for that email, a password reset link has been sent.' };
  }

  const { token, expiresAt } = await createPasswordResetToken(admin.id, ipHash);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  const resetUrl = `${baseUrl.replace(/\/$/, '')}/admin/reset-password?token=${encodeURIComponent(token)}`;

  try {
    const from = process.env.RESEND_FROM_EMAIL;
    const resendKey = process.env.RESEND_API_KEY;
    if (from && resendKey) {
      await sendTestEmail({
        to: admin.email,
        from,
        subject: 'Reset your admin password',
        html: `<p>Hello ${admin.fullName},</p><p>We received a request to reset your admin password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 60 minutes. If you did not request this, you can ignore this email.</p>`,
      });
      await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_RESET_REQUESTED', entityType: 'admin', entityId: admin.id, ipHash, newValues: { expiresAt: expiresAt.toISOString(), delivery: 'email' } });
    } else {
      // No email configured in dev; log for local bootstrap only (never in production).
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Password reset link (email not configured):', resetUrl);
      }
      await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_RESET_REQUESTED', entityType: 'admin', entityId: admin.id, ipHash, newValues: { expiresAt: expiresAt.toISOString(), delivery: 'console' } });
    }
  } catch (err) {
    console.error('Password reset email failed', err);
    await logActivity({ actorAdminId: admin.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_RESET_REQUEST_FAILED', entityType: 'admin', entityId: admin.id, ipHash });
  }

  return { ok: true, message: 'If an admin account exists for that email, a password reset link has been sent.' };
}

const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(10, 'Password must be at least 10 characters.'),
  confirmPassword: z.string().min(1),
}).refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertSameOrigin();
  const parsed = resetPasswordSchema.safeParse({
    token: String(formData.get('token') ?? ''),
    newPassword: String(formData.get('newPassword') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.errors[0]?.message ?? 'Invalid or expired reset link.' };

  const consumed = await consumePasswordResetToken(parsed.data.token);
  if (!consumed) return { ok: false, message: 'This reset link is invalid or has expired.' };

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(admins).set({ passwordHash, updatedAt: new Date() }).where(eq(admins.id, consumed.adminId));

  // Invalidate existing sessions after password reset.
  const { adminSessions } = await import('@/db/schema');
  await db.delete(adminSessions).where(eq(adminSessions.adminId, consumed.adminId));

  await logActivity({ actorAdminId: consumed.adminId, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_RESET_COMPLETED', entityType: 'admin', entityId: consumed.adminId });

  return { ok: true, message: 'Password reset successful. You can now sign in.' };
}





