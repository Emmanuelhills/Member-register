import { and, desc, eq } from 'drizzle-orm';
import { db, txDb } from '@/db';
import { members, registrationRequests, subUnits, updateRequests } from '@/db/schema';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from './activity.service';

export type AdminUpdateRequestRow = {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  previousData: Record<string, unknown>;
  proposedData: Record<string, unknown>;
  currentSubUnitName: string;
};

export async function listUpdateRequests(status?: 'PENDING' | 'APPROVED' | 'REJECTED'): Promise<AdminUpdateRequestRow[]> {
  const where = status ? eq(updateRequests.status, status) : undefined;
  const rows = await db
    .select({
      id: updateRequests.id,
      memberId: updateRequests.memberId,
      memberName: members.fullName,
      memberPhone: members.phoneNumber,
      status: updateRequests.status,
      rejectionReason: updateRequests.rejectionReason,
      createdAt: updateRequests.createdAt,
      reviewedAt: updateRequests.reviewedAt,
      previousData: updateRequests.previousData,
      proposedData: updateRequests.proposedData,
      currentSubUnitName: subUnits.name,
    })
    .from(updateRequests)
    .innerJoin(members, eq(updateRequests.memberId, members.id))
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(where)
    .orderBy(desc(updateRequests.createdAt))
    .limit(200);

  return rows as AdminUpdateRequestRow[];
}

function asString(v: unknown) { return typeof v === 'string' ? v : ''; }
function asInt(v: unknown) { return typeof v === 'number' ? v : Number(v); }

export async function approveUpdateRequest(input: { requestId: string; adminId: string }) {
  try {
    return await txDb.transaction(async (tx) => {
      const rows = await tx.select().from(updateRequests).where(eq(updateRequests.id, input.requestId)).limit(1);
      const req = rows[0];
      if (!req) return { ok: false as const, message: 'Update request not found.' };
      if (req.status !== 'PENDING') return { ok: false as const, message: 'This request has already been reviewed.' };

      const memberRows = await tx.select().from(members).where(eq(members.id, req.memberId)).limit(1);
      const member = memberRows[0];
      if (!member) return { ok: false as const, message: 'Member record no longer exists.' };

      const proposed = (req.proposedData ?? {}) as Record<string, unknown>;
      const fullName = asString(proposed.fullName).trim().replace(/\s+/g, ' ');
      const phoneNumber = asString(proposed.phoneNumber).trim();
      const phoneNormalized = normalizePhoneNumber(phoneNumber);
      const email = asString(proposed.email).trim() || null;
      const emailNormalized = normalizeEmail(email);
      const subUnitId = asString(proposed.subUnitId);
      const birthDay = asInt(proposed.birthDay);
      const birthMonth = asInt(proposed.birthMonth);

      if (!fullName || !phoneNormalized || !subUnitId || !birthDay || !birthMonth) {
        return { ok: false as const, message: 'Proposed update data is incomplete or invalid.' };
      }

      const sub = await tx.select({ id: subUnits.id, isActive: subUnits.isActive }).from(subUnits).where(eq(subUnits.id, subUnitId)).limit(1);
      if (!sub[0] || !sub[0].isActive) return { ok: false as const, message: 'Selected sub-unit is inactive or missing.' };

      if (phoneNormalized !== member.phoneNormalized) {
        const [phoneOwner, pendingReg] = await Promise.all([
          tx.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1),
          tx.select({ id: registrationRequests.id }).from(registrationRequests).where(and(eq(registrationRequests.phoneNormalized, phoneNormalized), eq(registrationRequests.status, 'PENDING'))).limit(1),
        ]);
        if (phoneOwner[0] && phoneOwner[0].id !== member.id) {
          return { ok: false as const, message: 'Cannot approve: proposed phone number is already used by another member.' };
        }
        if (pendingReg[0]) {
          return { ok: false as const, message: 'Cannot approve: proposed phone number has a pending registration request.' };
        }
      }

      const before = {
        fullName: member.fullName,
        phoneNumber: member.phoneNumber,
        phoneNormalized: member.phoneNormalized,
        email: member.email,
        emailNormalized: member.emailNormalized,
        subUnitId: member.subUnitId,
        birthDay: member.birthDay,
        birthMonth: member.birthMonth,
      };

      await tx.update(members).set({
        fullName,
        phoneNumber,
        phoneNormalized,
        email,
        emailNormalized,
        subUnitId,
        birthDay,
        birthMonth,
        updatedAt: new Date(),
      }).where(eq(members.id, member.id));

      await tx.update(updateRequests).set({
        status: 'APPROVED',
        reviewedBy: input.adminId,
        reviewedAt: new Date(),
        rejectionReason: null,
      }).where(eq(updateRequests.id, req.id));

      return { ok: true as const, memberId: member.id, before, after: { fullName, phoneNumber, phoneNormalized, email, emailNormalized, subUnitId, birthDay, birthMonth } };
    }).then(async (result) => {
      if (result.ok) {
        await logActivity({
          actorAdminId: input.adminId,
          actorType: 'ADMIN',
          action: 'UPDATE_REQUEST_APPROVED',
          entityType: 'update_request',
          entityId: input.requestId,
          oldValues: result.before,
          newValues: result.after,
        });
        await logActivity({
          actorAdminId: input.adminId,
          actorType: 'ADMIN',
          action: 'MEMBER_UPDATED_FROM_REQUEST',
          entityType: 'member',
          entityId: result.memberId,
          oldValues: result.before,
          newValues: result.after,
        });
      }
      return result;
    });
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') {
      return { ok: false as const, message: 'Approval conflict: phone number is already in use. Refresh and review.' };
    }
    console.error('approveUpdateRequest error', err);
    return { ok: false as const, message: 'Unable to approve this update request right now.' };
  }
}

export async function rejectUpdateRequest(input: { requestId: string; adminId: string; reason?: string | null }) {
  const rows = await db.select().from(updateRequests).where(eq(updateRequests.id, input.requestId)).limit(1);
  const req = rows[0];
  if (!req) return { ok: false as const, message: 'Update request not found.' };
  if (req.status !== 'PENDING') return { ok: false as const, message: 'This request has already been reviewed.' };

  await db.update(updateRequests).set({
    status: 'REJECTED',
    reviewedBy: input.adminId,
    reviewedAt: new Date(),
    rejectionReason: input.reason?.trim() || 'Rejected by administrator.',
  }).where(eq(updateRequests.id, req.id));

  await logActivity({
    actorAdminId: input.adminId,
    actorType: 'ADMIN',
    action: 'UPDATE_REQUEST_REJECTED',
    entityType: 'update_request',
    entityId: req.id,
    oldValues: { status: req.status },
    newValues: { status: 'REJECTED', reason: input.reason?.trim() || null },
  });

  return { ok: true as const };
}
