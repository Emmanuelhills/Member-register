import { and, desc, eq, ne } from 'drizzle-orm';
import { db, txDb } from '@/db';
import { members, registrationRequests, subUnits } from '@/db/schema';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from './activity.service';

export type AdminRegistrationRow = {
  id: string;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  birthDay: number;
  birthMonth: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  subUnitName: string;
  subUnitId: string;
};

export async function listRegistrationRequests(status?: 'PENDING' | 'APPROVED' | 'REJECTED'): Promise<AdminRegistrationRow[]> {
  const where = status ? eq(registrationRequests.status, status) : undefined;
  const rows = await db
    .select({
      id: registrationRequests.id,
      fullName: registrationRequests.fullName,
      phoneNumber: registrationRequests.phoneNumber,
      email: registrationRequests.email,
      birthDay: registrationRequests.birthDay,
      birthMonth: registrationRequests.birthMonth,
      status: registrationRequests.status,
      rejectionReason: registrationRequests.rejectionReason,
      createdAt: registrationRequests.createdAt,
      reviewedAt: registrationRequests.reviewedAt,
      subUnitName: subUnits.name,
      subUnitId: subUnits.id,
    })
    .from(registrationRequests)
    .innerJoin(subUnits, eq(registrationRequests.subUnitId, subUnits.id))
    .where(where)
    .orderBy(desc(registrationRequests.createdAt))
    .limit(200);
  return rows;
}

export async function approveRegistrationRequest(input: { requestId: string; adminId: string; reviewNote?: string | null }) {
  try {
    return await txDb.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(registrationRequests)
        .where(eq(registrationRequests.id, input.requestId))
        .limit(1);
      const req = rows[0];
      if (!req) return { ok: false as const, message: 'Registration request not found.' };
      if (req.status !== 'PENDING') return { ok: false as const, message: 'This request has already been reviewed.' };

      const phoneNormalized = normalizePhoneNumber(req.phoneNumber);
      if (!phoneNormalized) return { ok: false as const, message: 'Request phone number is invalid.' };

      const existingMember = await tx.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1);
      if (existingMember[0]) {
        return { ok: false as const, message: 'A member with this phone number already exists. Reject or resolve the duplicate first.' };
      }

      const subUnitRows = await tx.select({ id: subUnits.id, isActive: subUnits.isActive }).from(subUnits).where(eq(subUnits.id, req.subUnitId)).limit(1);
      const sub = subUnitRows[0];
      if (!sub || !sub.isActive) {
        return { ok: false as const, message: 'Selected sub-unit is inactive or missing. Activate it or reject this request.' };
      }

      const [member] = await tx.insert(members).values({
        fullName: req.fullName,
        phoneNumber: req.phoneNumber,
        phoneNormalized,
        email: req.email,
        emailNormalized: normalizeEmail(req.email),
        subUnitId: req.subUnitId,
        birthDay: req.birthDay,
        birthMonth: req.birthMonth,
        birthdayEmailEnabled: true,
        isActive: true,
      }).returning({ id: members.id });

      await tx.update(registrationRequests).set({
        status: 'APPROVED',
        reviewedBy: input.adminId,
        reviewedAt: new Date(),
        rejectionReason: null,
      }).where(eq(registrationRequests.id, req.id));

      await tx.update(registrationRequests).set({
        status: 'REJECTED',
        reviewedBy: input.adminId,
        reviewedAt: new Date(),
        rejectionReason: 'Automatically rejected because another request for the same phone number was approved.',
      }).where(and(eq(registrationRequests.phoneNormalized, phoneNormalized), eq(registrationRequests.status, 'PENDING'), ne(registrationRequests.id, req.id)));

      return { ok: true as const, memberId: member.id, request: req };
    }).then(async (result) => {
      if (result.ok) {
        await logActivity({
          actorAdminId: input.adminId,
          actorType: 'ADMIN',
          action: 'REGISTRATION_APPROVED',
          entityType: 'registration_request',
          entityId: input.requestId,
          newValues: { memberId: result.memberId, fullName: result.request.fullName, phoneNormalized: normalizePhoneNumber(result.request.phoneNumber) },
        });
        await logActivity({
          actorAdminId: input.adminId,
          actorType: 'ADMIN',
          action: 'MEMBER_CREATED_FROM_REGISTRATION',
          entityType: 'member',
          entityId: result.memberId,
          newValues: { sourceRequestId: input.requestId },
        });
      }
      return result;
    });
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') {
      return { ok: false as const, message: 'Approval conflict: this phone number is already registered or another request won the race. Refresh and review.' };
    }
    console.error('approveRegistrationRequest error', err);
    return { ok: false as const, message: 'Unable to approve this request right now. Please try again.' };
  }
}

export async function rejectRegistrationRequest(input: { requestId: string; adminId: string; reason?: string | null }) {
  const rows = await db.select().from(registrationRequests).where(eq(registrationRequests.id, input.requestId)).limit(1);
  const req = rows[0];
  if (!req) return { ok: false as const, message: 'Registration request not found.' };
  if (req.status !== 'PENDING') return { ok: false as const, message: 'This request has already been reviewed.' };

  await db.update(registrationRequests).set({
    status: 'REJECTED',
    reviewedBy: input.adminId,
    reviewedAt: new Date(),
    rejectionReason: input.reason?.trim() || 'Rejected by administrator.',
  }).where(eq(registrationRequests.id, req.id));

  await logActivity({
    actorAdminId: input.adminId,
    actorType: 'ADMIN',
    action: 'REGISTRATION_REJECTED',
    entityType: 'registration_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: { status: 'REJECTED', reason: input.reason?.trim() || null },
  });

  return { ok: true as const };
}
