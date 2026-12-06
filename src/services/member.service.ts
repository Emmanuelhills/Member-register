import { and, asc, eq, ilike, or, count } from 'drizzle-orm';
import { db } from '@/db';
import { members, subUnits } from '@/db/schema';
import { maskEmail, maskPhone } from '@/lib/security/mask';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { normalizeEmail } from '@/lib/security/mask';
import type { MemberCreateInput } from '@/lib/validation/admin';

export type PublicMember = {
  id: string;
  fullName: string;
  subUnitId: string;
  subUnitName: string;
  emailMasked: string | null;
  phoneMasked: string | null;
  birthDay: number;
  birthMonth: number;
};

export async function listPublicMembers(opts: {
  q?: string;
  subUnitId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const conditions = [eq(members.isActive, true), eq(subUnits.isActive, true)];
  if (opts.subUnitId) conditions.push(eq(members.subUnitId, opts.subUnitId));
  if (opts.q?.trim()) {
    const q = `%${opts.q.trim()}%`;
    conditions.push(or(ilike(members.fullName, q), ilike(subUnits.name, q))!);
  }

  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: members.id,
        fullName: members.fullName,
        subUnitId: members.subUnitId,
        subUnitName: subUnits.name,
        email: members.email,
        phoneNumber: members.phoneNumber,
        birthDay: members.birthDay,
        birthMonth: members.birthMonth,
      })
      .from(members)
      .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
      .where(where)
      .orderBy(asc(members.fullName))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ value: count() })
      .from(members)
      .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
      .where(where),
  ]);

  const items: PublicMember[] = rows.map((r) => ({
    id: r.id,
    fullName: r.fullName,
    subUnitId: r.subUnitId,
    subUnitName: r.subUnitName,
    emailMasked: maskEmail(r.email),
    phoneMasked: maskPhone(r.phoneNumber),
    birthDay: r.birthDay,
    birthMonth: r.birthMonth,
  }));

  const total = Number(totalRows[0]?.value ?? 0);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getMemberByNormalizedPhone(phoneNormalized: string) {
  const rows = await db.select().from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1);
  return rows[0] ?? null;
}

export async function getMemberById(id: string) {
  const rows = await db.select().from(members).where(eq(members.id, id)).limit(1);
  return rows[0] ?? null;
}

export function buildMemberWritePayload(input: MemberCreateInput) {
  const phoneNormalized = normalizePhoneNumber(input.phoneNumber);
  if (!phoneNormalized) throw new Error('Invalid phone number.');
  const email = input.email?.trim() || null;
  return {
    fullName: input.fullName.trim().replace(/\s+/g, ' '),
    phoneNumber: input.phoneNumber.trim(),
    phoneNormalized,
    email,
    emailNormalized: normalizeEmail(email),
    subUnitId: input.subUnitId,
    birthDay: input.birthDay,
    birthMonth: input.birthMonth,
    birthdayEmailEnabled: input.birthdayEmailEnabled ?? true,
    isActive: input.isActive ?? true,
    updatedAt: new Date(),
  };
}
