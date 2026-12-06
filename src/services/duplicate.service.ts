import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { members, registrationRequests } from '@/db/schema';
import { normalizePhoneNumber } from '@/lib/validation/phone';

export async function checkDuplicatePhone(phoneRaw: string) {
  const phoneNormalized = normalizePhoneNumber(phoneRaw);
  if (!phoneNormalized) return { valid: false as const, phoneNormalized: null };
  const [member, pending] = await Promise.all([
    db.select({ id: members.id }).from(members).where(eq(members.phoneNormalized, phoneNormalized)).limit(1),
    db
      .select({ id: registrationRequests.id })
      .from(registrationRequests)
      .where(and(eq(registrationRequests.phoneNormalized, phoneNormalized), eq(registrationRequests.status, 'PENDING')))
      .limit(1),
  ]);
  return { valid: true as const, phoneNormalized, existsInMembers: !!member[0], existsInPending: !!pending[0] };
}
