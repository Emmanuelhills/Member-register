import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { members, subUnits, updateRequests, registrationRequests } from '@/db/schema';
import { updateRequestSchema, verifyPhoneSchema } from '@/lib/validation/requests';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from './activity.service';

export type ServiceResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; status: number; message: string; fieldErrors?: Record<string, string[]> };

export async function lookupMemberForUpdate(raw: unknown): Promise<ServiceResult<{ found: boolean; prefill?: Record<string, unknown> }>> {
  const parsed = verifyPhoneSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, status: 400, message: 'Enter a valid phone number.' };
  }
  if (parsed.data.website) {
    return { ok: true, data: { found: false }, message: 'No member record found for this phone number.' };
  }

  const phoneNormalized = normalizePhoneNumber(parsed.data.phoneNumber);
  if (!phoneNormalized) return { ok: false, status: 400, message: 'Enter a valid phone number.' };

  const rows = await db
    .select({
      id: members.id,
      fullName: members.fullName,
      phoneNumber: members.phoneNumber,
      email: members.email,
      subUnitId: members.subUnitId,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
      subUnitName: subUnits.name,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(eq(members.phoneNormalized, phoneNormalized))
    .limit(1);

  const member = rows[0];
  if (!member || !member.isActive) {
    return { ok: true, data: { found: false }, message: 'No member record found for this phone number. Please use "Add your Details" to register.' };
  }

  return {
    ok: true,
    data: {
      found: true,
      prefill: {
        fullName: member.fullName,
        phoneNumber: member.phoneNumber,
        email: '', // do not expose stored email; user can re-enter if updating
        subUnitId: member.subUnitId,
        birthDay: member.birthDay,
        birthMonth: member.birthMonth,
        subUnitName: member.subUnitName,
      },
    },
  };
}

export async function submitUpdateRequest(raw: unknown): Promise<ServiceResult<{ id: string }>> {
  const parsed = updateRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, status: 400, message: 'Please correct the highlighted fields.', fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const input = parsed.data;
  if (input.website) {
    return { ok: true, data: { id: '00000000-0000-0000-0000-000000000000' }, message: 'Request submitted.' };
  }

  const lookupNormalized = normalizePhoneNumber(input.phoneLookup);
  if (!lookupNormalized) return { ok: false, status: 400, message: 'Enter a valid registered phone number.' };

  const memberRows = await db.select().from(members).where(eq(members.phoneNormalized, lookupNormalized)).limit(1);
  const member = memberRows[0];
  if (!member || !member.isActive) {
    return { ok: false, status: 404, message: 'No member record found for this phone number. Please use "Add your Details" to register.' };
  }

  const subUnit = await db.select({ id: subUnits.id, isActive: subUnits.isActive }).from(subUnits).where(eq(subUnits.id, input.subUnitId)).limit(1);
  if (!subUnit[0] || !subUnit[0].isActive) {
    return { ok: false, status: 400, message: 'Selected sub-unit is not available.' };
  }

  const proposedPhoneNormalized = normalizePhoneNumber(input.phoneNumber);
  if (!proposedPhoneNormalized) return { ok: false, status: 400, message: 'Enter a valid phone number.' };
  const proposedEmail = input.email?.trim() || null;
  const proposedEmailNormalized = normalizeEmail(proposedEmail);

  if (proposedPhoneNormalized !== member.phoneNormalized) {
    const [phoneOwner, pendingReg] = await Promise.all([
      db.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, proposedPhoneNormalized)).limit(1),
      db.select({ id: registrationRequests.id }).from(registrationRequests).where(and(eq(registrationRequests.phoneNormalized, proposedPhoneNormalized), eq(registrationRequests.status, 'PENDING'))).limit(1),
    ]);
    if (phoneOwner[0] && phoneOwner[0].id !== member.id) {
      return { ok: false, status: 409, message: 'The new phone number is already in use by another member.' };
    }
    if (pendingReg[0]) {
      return { ok: false, status: 409, message: 'The new phone number already has a pending registration request.' };
    }
  }

  const previousData = {
    fullName: member.fullName,
    phoneNumber: member.phoneNumber,
    phoneNormalized: member.phoneNormalized,
    email: member.email,
    emailNormalized: member.emailNormalized,
    subUnitId: member.subUnitId,
    birthDay: member.birthDay,
    birthMonth: member.birthMonth,
  };
  const proposedData = {
    fullName: input.fullName.trim().replace(/\s+/g, ' '),
    phoneNumber: input.phoneNumber.trim(),
    phoneNormalized: proposedPhoneNormalized,
    email: proposedEmail,
    emailNormalized: proposedEmailNormalized,
    subUnitId: input.subUnitId,
    birthDay: input.birthDay,
    birthMonth: input.birthMonth,
  };

  const unchanged =
    previousData.fullName === proposedData.fullName &&
    previousData.phoneNumber === proposedData.phoneNumber &&
    previousData.phoneNormalized === proposedData.phoneNormalized &&
    (previousData.email ?? null) === (proposedData.email ?? null) &&
    (previousData.emailNormalized ?? null) === (proposedData.emailNormalized ?? null) &&
    previousData.subUnitId === proposedData.subUnitId &&
    previousData.birthDay === proposedData.birthDay &&
    previousData.birthMonth === proposedData.birthMonth;
  if (unchanged) {
    return { ok: false, status: 400, message: 'No changes were detected. Please update at least one field before submitting.' };
  }

  try {
    const inserted = await db.insert(updateRequests).values({
      memberId: member.id,
      previousData,
      proposedData,
      status: 'PENDING',
    }).returning({ id: updateRequests.id });

    await logActivity({
      actorType: 'PUBLIC',
      action: 'UPDATE_REQUEST_SUBMITTED',
      entityType: 'update_request',
      entityId: inserted[0].id,
      newValues: { memberId: member.id, proposedData },
    });

    return { ok: true, data: { id: inserted[0].id }, message: 'Your update request has been submitted for administrator review.' };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    const message = err instanceof Error ? err.message : '';
    if (code === '23505' || message.toLowerCase().includes('unique')) {
      return { ok: false, status: 409, message: 'You already have a pending update request. Please wait for an administrator to review it.' };
    }
    console.error('submitUpdateRequest error', err);
    return { ok: false, status: 500, message: 'Unable to submit your update request right now. Please try again later.' };
  }
}
