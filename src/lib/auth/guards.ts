import { redirect } from 'next/navigation';
import { getCurrentAdmin } from './session';

export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

export async function requireSuperAdmin() {
  const admin = await requireAdmin();
  if (admin.role !== 'SUPER_ADMIN') redirect('/admin/dashboard?error=forbidden');
  return admin;
}

export async function requireAdminApi() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return { ok: false as const, response: new Response(JSON.stringify({ ok: false, message: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } }) };
  }
  return { ok: true as const, admin };
}

export async function requireSuperAdminApi() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth;
  if (auth.admin.role !== 'SUPER_ADMIN') {
    return { ok: false as const, response: new Response(JSON.stringify({ ok: false, message: 'Forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } }) };
  }
  return auth;
}
