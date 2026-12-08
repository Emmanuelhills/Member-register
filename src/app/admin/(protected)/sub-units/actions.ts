'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/guards';
import { createSubUnit, setSubUnitActive, updateSubUnit } from '@/services/subunit-admin.service';

async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host) return;
  try { if (new URL(origin).host !== host) throw new Error('Invalid origin'); } catch { throw new Error('Invalid origin'); }
}
function str(fd: FormData, k: string) { const v = fd.get(k); return typeof v === 'string' ? v : ''; }
function bool(fd: FormData, k: string) { const v = fd.get(k); return v === 'on' || v === 'true' || v === '1'; }
function num(fd: FormData, k: string) { const n = Number(str(fd, k)); return Number.isFinite(n) ? n : 0; }

export async function createSubUnitAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const result = await createSubUnit({
    name: str(formData, 'name'),
    description: str(formData, 'description'),
    displayOrder: num(formData, 'displayOrder'),
    isActive: bool(formData, 'isActive'),
  }, admin.id);
  revalidatePath('/admin/sub-units');
  revalidatePath('/');
  revalidatePath('/add-details');
  revalidatePath('/update-details');
  if (!result.ok) redirect(`/admin/sub-units?error=${encodeURIComponent(result.message)}`);
  redirect('/admin/sub-units?ok=Sub-unit+created');
}

export async function updateSubUnitAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const id = str(formData, 'id');
  const result = await updateSubUnit(id, {
    name: str(formData, 'name'),
    description: str(formData, 'description'),
    displayOrder: num(formData, 'displayOrder'),
    isActive: bool(formData, 'isActive'),
  }, admin.id);
  revalidatePath('/admin/sub-units');
  revalidatePath('/');
  revalidatePath('/add-details');
  revalidatePath('/update-details');
  if (!result.ok) redirect(`/admin/sub-units?error=${encodeURIComponent(result.message)}`);
  redirect('/admin/sub-units?ok=Sub-unit+updated');
}

export async function toggleSubUnitActiveAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  const id = str(formData, 'id');
  const next = str(formData, 'next') === 'active';
  const result = await setSubUnitActive(id, next, admin.id);
  revalidatePath('/admin/sub-units');
  revalidatePath('/');
  revalidatePath('/add-details');
  revalidatePath('/update-details');
  if (!result.ok) redirect(`/admin/sub-units?error=${encodeURIComponent(result.message)}`);
  redirect(`/admin/sub-units?ok=${encodeURIComponent(next ? 'Sub-unit activated' : 'Sub-unit deactivated')}`);
}
