'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { db } from '@/db';
import { admins } from '@/db/schema';
import { requireSuperAdmin } from '@/lib/auth/guards';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from '@/services/activity.service';
import { hashPassword } from '@/lib/auth/password';
import { createPasswordResetToken } from '@/lib/auth/password-reset';
import { sendTestEmail } from '@/lib/email/resend';
import { getClientIpFromHeaders, hashIdentifier } from '@/lib/security/request';

export type AdminActionState = { ok: boolean; message?: string };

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

const createAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(150),
  email: z.string().trim().email('Enter a valid email address.'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN']),
});

export async function createAdminAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await assertSameOrigin();
  const actor = await requireSuperAdmin();
  const parsed = createAdminSchema.safeParse({
    fullName: String(formData.get('fullName') ?? ''),
    email: String(formData.get('email') ?? ''),
    role: String(formData.get('role') ?? 'ADMIN'),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.errors[0]?.message ?? 'Invalid input.' };

  const emailNormalized = normalizeEmail(parsed.data.email);
  if (!emailNormalized) return { ok: false, message: 'Invalid email address.' };

  const existing = await db.select({ id: admins.id }).from(admins).where(eq(admins.emailNormalized, emailNormalized)).limit(1);
  if (existing[0]) return { ok: false, message: 'An admin with this email already exists.' };

  // Create with random unusable password; admin must set via reset link.
  const randomSecret = `${Date.now()}-${Math.random()}-${crypto.randomUUID()}`;
  const passwordHash = await hashPassword(randomSecret);
  const [created] = await db.insert(admins).values({
    fullName: parsed.data.fullName,
    email: parsed.data.email.trim(),
    emailNormalized,
    passwordHash,
    role: parsed.data.role,
    isActive: true,
  }).returning({ id: admins.id, email: admins.email, fullName: admins.fullName });

  const h = await headers();
  const ipHash = hashIdentifier(getClientIpFromHeaders(h));
  const { token } = await createPasswordResetToken(created.id, ipHash);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  const resetUrl = `${baseUrl.replace(/\/$/, '')}/admin/reset-password?token=${encodeURIComponent(token)}`;

  let delivery: 'email' | 'console' | 'failed' = 'console';
  const from = process.env.RESEND_FROM_EMAIL;
  const resendKey = process.env.RESEND_API_KEY;
  if (from && resendKey) {
    try {
      await sendTestEmail({
        to: created.email,
        from,
        subject: 'Your admin account - set your password',
        html: `<p>Hello ${created.fullName},</p><p>An administrator account has been created for you.</p><p><a href=\"${resetUrl}\">Set your password</a></p><p>This link expires in 60 minutes.</p>`,
      });
      delivery = 'email';
    } catch (e) {
      console.error('Create admin reset email failed', e);
      delivery = 'failed';
    }
  } else {
    if (process.env.NODE_ENV !== 'production') console.warn('Admin invite/reset link (email not configured):', resetUrl);
    delivery = 'console';
  }

  await logActivity({
    actorAdminId: actor.id,
    actorType: 'ADMIN',
    action: 'ADMIN_CREATED',
    entityType: 'admin',
    entityId: created.id,
    newValues: { email: emailNormalized, role: parsed.data.role, delivery },
  });

  revalidatePath('/admin/administrators');
  if (delivery === 'failed') return { ok: false, message: 'Admin created, but reset email failed to send. Use "Send reset link" again.' };
  return { ok: true, message: delivery === 'email' ? 'Admin created and password setup email sent.' : 'Admin created. Email is not configured; reset link was written to server logs (dev only).' };
}

export async function toggleAdminActiveAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const actor = await requireSuperAdmin();
  const adminId = String(formData.get('adminId') ?? '');
  const nextActive = String(formData.get('nextActive') ?? '') === 'true';
  if (!adminId) return;
  if (adminId === actor.id && !nextActive) return; // prevent self-deactivation

  const rows = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
  const target = rows[0];
  if (!target) return;

  // Prevent deactivating the last active super admin
  if (target.role === 'SUPER_ADMIN' && target.isActive && !nextActive) {
    const [{ activeCount }] = await db.select({ activeCount: sql<number>`count(*)::int` }).from(admins).where(sql`${admins.role} = 'SUPER_ADMIN' and ${admins.isActive} = true`);
    if (activeCount <= 1) return;
  }

  await db.update(admins).set({ isActive: nextActive, updatedAt: new Date() }).where(eq(admins.id, adminId));
  await logActivity({
    actorAdminId: actor.id,
    actorType: 'ADMIN',
    action: nextActive ? 'ADMIN_ACTIVATED' : 'ADMIN_DEACTIVATED',
    entityType: 'admin',
    entityId: adminId,
    oldValues: { isActive: target.isActive },
    newValues: { isActive: nextActive },
  });
  revalidatePath('/admin/administrators');
}

export async function updateAdminRoleAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const actor = await requireSuperAdmin();
  const adminId = String(formData.get('adminId') ?? '');
  const role = String(formData.get('role') ?? '');
  if (!adminId || (role !== 'ADMIN' && role !== 'SUPER_ADMIN')) return;
  if (adminId === actor.id && role !== 'SUPER_ADMIN') return; // prevent self-demotion

  const rows = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
  const target = rows[0];
  if (!target || target.role === role) return;

  if (target.role === 'SUPER_ADMIN' && role === 'ADMIN') {
    const [{ activeCount }] = await db.select({ activeCount: sql<number>`count(*)::int` }).from(admins).where(sql`${admins.role} = 'SUPER_ADMIN' and ${admins.isActive} = true`);
    if (target.isActive && activeCount <= 1) return;
  }

  await db.update(admins).set({ role, updatedAt: new Date() }).where(eq(admins.id, adminId));
  await logActivity({
    actorAdminId: actor.id,
    actorType: 'ADMIN',
    action: 'ADMIN_ROLE_CHANGED',
    entityType: 'admin',
    entityId: adminId,
    oldValues: { role: target.role },
    newValues: { role },
  });
  revalidatePath('/admin/administrators');
}

export async function sendAdminResetLinkAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const actor = await requireSuperAdmin();
  const adminId = String(formData.get('adminId') ?? '');
  if (!adminId) return;
  const rows = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
  const target = rows[0];
  if (!target || !target.isActive) return;

  const h = await headers();
  const ipHash = hashIdentifier(getClientIpFromHeaders(h));
  const { token, expiresAt } = await createPasswordResetToken(target.id, ipHash);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  const resetUrl = `${baseUrl.replace(/\/$/, '')}/admin/reset-password?token=${encodeURIComponent(token)}`;

  const from = process.env.RESEND_FROM_EMAIL;
  const resendKey = process.env.RESEND_API_KEY;
  let delivery: 'email' | 'console' | 'failed' = 'console';
  if (from && resendKey) {
    try {
      await sendTestEmail({ to: target.email, from, subject: 'Reset your admin password', html: `<p>Hello ${target.fullName},</p><p>An administrator requested a password reset for your account.</p><p><a href=\"${resetUrl}\">Reset your password</a></p><p>This link expires in 60 minutes.</p>` });
      delivery = 'email';
    } catch (e) {
      console.error('Admin reset link send failed', e);
      delivery = 'failed';
    }
  } else if (process.env.NODE_ENV !== 'production') {
    console.warn('Admin reset link (email not configured):', resetUrl);
  }

  await logActivity({ actorAdminId: actor.id, actorType: 'ADMIN', action: 'ADMIN_PASSWORD_RESET_LINK_SENT', entityType: 'admin', entityId: target.id, newValues: { expiresAt: expiresAt.toISOString(), delivery } });
  revalidatePath('/admin/administrators');
}

