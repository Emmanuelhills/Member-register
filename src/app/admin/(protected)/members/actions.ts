'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/guards';
import { adminCreateMember, adminSetMemberActive, adminUpdateMember } from '@/services/member-admin.service';

async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host) return;
  try { if (new URL(origin).host !== host) throw new Error('Invalid origin'); } catch { throw new Error('Invalid origin'); }
}
function str(fd: FormData, k: string) { const v = fd.get(k); return typeof v === 'string' ? v : ''; }
function bool(fd: FormData, k: string) { const v = fd.get(k); return v === 'on' || v === 'true' || v === '1'; }
function int(fd: FormData, k: string) { const n = Number(str(fd, k)); return Number.isFinite(n) ? n : NaN; }

function payloadFromForm(fd: FormData) {
  return {
    fullName: str(fd, 'fullName'),
    phoneNumber: str(fd, 'phoneNumber'),
    email: str(fd, 'email') || undefined,
    subUnitId: str(fd, 'subUnitId'),
    birthDay: int(fd, 'birthDay'),
    birthMonth: int(fd, 'birthMonth'),
    birthdayEmailEnabled: bool(fd, 'birthdayEmailEnabled'),
    isActive: bool(fd, 'isActive'),
  };
}

export async function createMemberAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const result = await adminCreateMember(payloadFromForm(formData), admin.id);
  if (!result.ok) redirect(`/admin/members/new?error=${encodeURIComponent(result.message)}`);
  revalidatePath('/admin/members');
  revalidatePath('/admin/dashboard');
  redirect('/admin/members?ok=Member+created');
}

export async function updateMemberAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const id = str(formData, 'id');
  if (!id) redirect('/admin/members?error=Missing+member+id');
  const result = await adminUpdateMember(id, payloadFromForm(formData), admin.id);
  if (!result.ok) redirect(`/admin/members/${id}?error=${encodeURIComponent(result.message)}`);
  revalidatePath('/admin/members');
  revalidatePath(`/admin/members/${id}`);
  revalidatePath('/admin/dashboard');
  redirect(`/admin/members/${id}?ok=Member+updated`);
}

export async function toggleMemberActiveAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const id = str(formData, 'id');
  const next = str(formData, 'next') === 'active';
  if (!id) redirect('/admin/members?error=Missing+member+id');
  const result = await adminSetMemberActive(id, next, admin.id);
  revalidatePath('/admin/members');
  revalidatePath(`/admin/members/${id}`);
  revalidatePath('/admin/dashboard');
  if (!result.ok) redirect(`/admin/members?error=${encodeURIComponent(result.message)}`);
  redirect(`/admin/members?ok=${encodeURIComponent(next ? 'Member activated' : 'Member deactivated')}`);
}
