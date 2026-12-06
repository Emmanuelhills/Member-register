'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/guards';
import { approveUpdateRequest, rejectUpdateRequest } from '@/services/update-request-admin.service';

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
function getString(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

export async function approveUpdateRequestAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const requestId = getString(formData, 'requestId');
  if (!requestId) redirect('/admin/updates?status=PENDING&error=Missing+request');
  const result = await approveUpdateRequest({ requestId, adminId: admin.id });
  revalidatePath('/admin/updates');
  revalidatePath('/admin/members');
  revalidatePath('/admin/dashboard');
  if (!result.ok) redirect(`/admin/updates?status=PENDING&error=${encodeURIComponent(result.message)}`);
  redirect('/admin/updates?status=PENDING&ok=Update+request+approved');
}

export async function rejectUpdateRequestAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const requestId = getString(formData, 'requestId');
  if (!requestId) redirect('/admin/updates?status=PENDING&error=Missing+request');
  const reason = getString(formData, 'reason');
  const result = await rejectUpdateRequest({ requestId, adminId: admin.id, reason });
  revalidatePath('/admin/updates');
  revalidatePath('/admin/dashboard');
  if (!result.ok) redirect(`/admin/updates?status=PENDING&error=${encodeURIComponent(result.message)}`);
  redirect('/admin/updates?status=PENDING&ok=Update+request+rejected');
}
