import { and, asc, desc, eq, ilike, or, ne } from 'drizzle-orm';
import { db } from '@/db';
import { members, registrationRequests, subUnits } from '@/db/schema';
import { normalizeEmail } from '@/lib/security/mask';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { memberCreateSchema, memberUpdateSchema } from '@/lib/validation/admin';
import { logActivity } from './activity.service';

export type AdminMemberRow = {
  id: string;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  birthDay: number;
  birthMonth: number;
  isActive: boolean;
  birthdayEmailEnabled: boolean;
  subUnitId: string;
  subUnitName: string;
  updatedAt: Date;
};

export async function listAdminMembers(opts: { q?: string; subUnitId?: string; status?: 'active' | 'inactive' | 'all' }) {
  const conditions = [];
  if (opts.status === 'active') conditions.push(eq(members.isActive, true));
  if (opts.status === 'inactive') conditions.push(eq(members.isActive, false));
  if (opts.subUnitId) conditions.push(eq(members.subUnitId, opts.subUnitId));
  if (opts.q?.trim()) {
    const q = `%${opts.q.trim()}%`;
    conditions.push(or(ilike(members.fullName, q), ilike(members.phoneNumber, q), ilike(members.email, q), ilike(subUnits.name, q))!);
  }
  const where = conditions.length ? and(...conditions) : undefined;

  return db
    .select({
      id: members.id,
      fullName: members.fullName,
      phoneNumber: members.phoneNumber,
      email: members.email,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
      birthdayEmailEnabled: members.birthdayEmailEnabled,
      subUnitId: members.subUnitId,
      subUnitName: subUnits.name,
      updatedAt: members.updatedAt,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(where)
    .orderBy(desc(members.updatedAt), asc(members.fullName))
    .limit(500);
}

export async function getAdminMemberById(id: string) {
  const rows = await db
    .select({
      id: members.id,
      fullName: members.fullName,
      phoneNumber: members.phoneNumber,
      email: members.email,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
      birthdayEmailEnabled: members.birthdayEmailEnabled,
      subUnitId: members.subUnitId,
      subUnitName: subUnits.name,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(eq(members.id, id))
    .limit(1);
  return rows[0] ?? null;
}

async function ensureSubUnitActive(subUnitId: string) {
  const rows = await db.select({ id: subUnits.id, isActive: subUnits.isActive }).from(subUnits).where(eq(subUnits.id, subUnitId)).limit(1);
  return rows[0] && rows[0].isActive ? rows[0] : null;
}

export async function adminCreateMember(raw: unknown, adminId: string) {
  const parsed = memberCreateSchema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Invalid member data.';
    return { ok: false as const, message: msg };
  }
  const d = parsed.data;
  const sub = await ensureSubUnitActive(d.subUnitId);
  if (!sub) return { ok: false as const, message: 'Selected sub-unit is inactive or missing.' };

  const phoneNormalized = normalizePhoneNumber(d.phoneNumber);
  if (!phoneNormalized) return { ok: false as const, message: 'Enter a valid phone number.' };
  const email = d.email?.trim() || null;
  const emailNormalized = normalizeEmail(email);

  const existing = await db.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1);
  if (existing[0]) return { ok: false as const, message: 'A member with this phone number already exists.' };

  try {
    const [created] = await db.insert(members).values({
      fullName: d.fullName.trim().replace(/\s+/g, ' '),
      phoneNumber: d.phoneNumber.trim(),
      phoneNormalized,
      email,
      emailNormalized,
      subUnitId: d.subUnitId,
      birthDay: d.birthDay,
      birthMonth: d.birthMonth,
      birthdayEmailEnabled: d.birthdayEmailEnabled,
      isActive: d.isActive,
    }).returning({ id: members.id });

    await logActivity({
      actorAdminId: adminId,
      actorType: 'ADMIN',
      action: 'MEMBER_CREATED',
      entityType: 'member',
      entityId: created.id,
      newValues: { ...d, phoneNormalized, emailNormalized },
    });
    return { ok: true as const, id: created.id };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') return { ok: false as const, message: 'A member with this phone number already exists.' };
    console.error('adminCreateMember error', err);
    return { ok: false as const, message: 'Unable to create member.' };
  }
}

export async function adminUpdateMember(id: string, raw: unknown, adminId: string) {
  const parsed = memberUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? 'Invalid member data.';
    return { ok: false as const, message: msg };
  }
  const d = parsed.data;
  const existingRows = await db.select().from(members).where(eq(members.id, id)).limit(1);
  const existing = existingRows[0];
  if (!existing) return { ok: false as const, message: 'Member not found.' };

  const sub = await ensureSubUnitActive(d.subUnitId);
  if (!sub) return { ok: false as const, message: 'Selected sub-unit is inactive or missing.' };

  const phoneNormalized = normalizePhoneNumber(d.phoneNumber);
  if (!phoneNormalized) return { ok: false as const, message: 'Enter a valid phone number.' };
  const email = d.email?.trim() || null;
  const emailNormalized = normalizeEmail(email);

  const conflict = await db.select({ id: members.id }).from(members).where(and(eq(members.phoneNormalized, phoneNormalized), ne(members.id, id))).limit(1);
  if (conflict[0]) return { ok: false as const, message: 'Another member already uses this phone number.' };

  // also protect against pending registration conflict on changed phone? not required but safe
  if (phoneNormalized !== existing.phoneNormalized) {
    const pendingReg = await db.select({ id: registrationRequests.id }).from(registrationRequests).where(and(eq(registrationRequests.phoneNormalized, phoneNormalized), eq(registrationRequests.status, 'PENDING'))).limit(1);
    if (pendingReg[0]) return { ok: false as const, message: 'This phone number has a pending registration request. Review it first.' };
  }

  const before = {
    fullName: existing.fullName, phoneNumber: existing.phoneNumber, phoneNormalized: existing.phoneNormalized,
    email: existing.email, emailNormalized: existing.emailNormalized, subUnitId: existing.subUnitId,
    birthDay: existing.birthDay, birthMonth: existing.birthMonth, birthdayEmailEnabled: existing.birthdayEmailEnabled, isActive: existing.isActive,
  };
  const after = {
    fullName: d.fullName.trim().replace(/\s+/g, ' '),
    phoneNumber: d.phoneNumber.trim(),
    phoneNormalized,
    email,
    emailNormalized,
    subUnitId: d.subUnitId,
    birthDay: d.birthDay,
    birthMonth: d.birthMonth,
    birthdayEmailEnabled: d.birthdayEmailEnabled,
    isActive: d.isActive,
  };

  try {
    await db.update(members).set({ ...after, updatedAt: new Date() }).where(eq(members.id, id));
    await logActivity({ actorAdminId: adminId, actorType: 'ADMIN', action: 'MEMBER_UPDATED', entityType: 'member', entityId: id, oldValues: before, newValues: after });
    return { ok: true as const };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') return { ok: false as const, message: 'Another member already uses this phone number.' };
    console.error('adminUpdateMember error', err);
    return { ok: false as const, message: 'Unable to update member.' };
  }
}

export async function adminSetMemberActive(id: string, isActive: boolean, adminId: string) {
  const rows = await db.select({ id: members.id, isActive: members.isActive, fullName: members.fullName }).from(members).where(eq(members.id, id)).limit(1);
  const m = rows[0];
  if (!m) return { ok: false as const, message: 'Member not found.' };
  if (m.isActive === isActive) return { ok: true as const };
  await db.update(members).set({ isActive, updatedAt: new Date() }).where(eq(members.id, id));
  await logActivity({
    actorAdminId: adminId,
    actorType: 'ADMIN',
    action: isActive ? 'MEMBER_ACTIVATED' : 'MEMBER_DEACTIVATED',
    entityType: 'member',
    entityId: id,
    oldValues: { isActive: m.isActive },
    newValues: { isActive },
  });
  return { ok: true as const };
}

export async function listActiveSubUnits() {
  return db.select({ id: subUnits.id, name: subUnits.name }).from(subUnits).where(eq(subUnits.isActive, true)).orderBy(asc(subUnits.displayOrder), asc(subUnits.name));
}

