import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { members, registrationRequests, subUnits } from '@/db/schema';
import { registrationSchema } from '@/lib/validation/requests';
import { normalizePhoneNumber } from '@/lib/validation/phone';
import { normalizeEmail } from '@/lib/security/mask';
import { logActivity } from './activity.service';

export type ServiceResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; status: number; message: string; fieldErrors?: Record<string, string[]> };

export async function submitRegistrationRequest(raw: unknown): Promise<ServiceResult<{ id: string }>> {
  const parsed = registrationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, status: 400, message: 'Please correct the highlighted fields.', fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const input = parsed.data;
  if (input.website) {
    // Honeypot triggered: pretend success.
    return { ok: true, data: { id: '00000000-0000-0000-0000-000000000000' }, message: 'Request submitted.' };
  }

  const phoneNormalized = normalizePhoneNumber(input.phoneNumber);
  if (!phoneNormalized) return { ok: false, status: 400, message: 'Enter a valid phone number.' };
  const email = input.email?.trim() || null;
  const emailNormalized = normalizeEmail(email);

  const subUnit = await db.select().from(subUnits).where(eq(subUnits.id, input.subUnitId)).limit(1);
  if (!subUnit[0] || !subUnit[0].isActive) {
    return { ok: false, status: 400, message: 'Selected sub-unit is not available for new registrations.' };
  }

  // Duplicate checks against approved members and pending registrations.
  const [existingMember, pending] = await Promise.all([
    db.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1),
    db
      .select({ id: registrationRequests.id })
      .from(registrationRequests)
      .where(and(eq(registrationRequests.phoneNormalized, phoneNormalized), eq(registrationRequests.status, 'PENDING')))
      .limit(1),
  ]);

  if (existingMember[0] || pending[0]) {
    return {
      ok: false,
      status: 409,
      message: 'This phone number is already registered or has a pending request. If you need to change your details, use the Update My Details page.',
    };
  }

  try {
    const inserted = await db
      .insert(registrationRequests)
      .values({
        fullName: input.fullName.trim().replace(/\s+/g, ' '),
        phoneNumber: input.phoneNumber.trim(),
        phoneNormalized,
        email,
        emailNormalized,
        subUnitId: input.subUnitId,
        birthDay: input.birthDay,
        birthMonth: input.birthMonth,
        status: 'PENDING',
      })
      .returning({ id: registrationRequests.id });

    const request = inserted[0];
    await logActivity({
      actorType: 'PUBLIC',
      action: 'REGISTRATION_SUBMITTED',
      entityType: 'registration_request',
      entityId: request.id,
      newValues: {
        fullName: input.fullName.trim(),
        phoneNormalized,
        emailNormalized,
        subUnitId: input.subUnitId,
        birthDay: input.birthDay,
        birthMonth: input.birthMonth,
      },
    });

    return { ok: true, data: { id: request.id }, message: 'Your registration request has been submitted for administrator review.' };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    const message = err instanceof Error ? err.message : '';
    // DB unique constraint race safety.
    if (code === '23505' || message.includes('unique')) {
      return {
        ok: false,
        status: 409,
        message: 'This phone number is already registered or has a pending request. If you need to change your details, use the Update My Details page.',
      };
    }
    console.error('submitRegistrationRequest error', err);
    return { ok: false, status: 500, message: 'Unable to submit your request right now. Please try again later.' };
  }
}
