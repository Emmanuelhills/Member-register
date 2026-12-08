import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { birthdayEmailLogs, members } from '@/db/schema';

export async function listBirthdayEmailDeliveries(limit = 200) {
  return db
    .select({
      id: birthdayEmailLogs.id,
      celebrationYear: birthdayEmailLogs.celebrationYear,
      status: birthdayEmailLogs.status,
      recipientEmail: birthdayEmailLogs.recipientEmail,
      resendEmailId: birthdayEmailLogs.resendEmailId,
      errorMessage: birthdayEmailLogs.errorMessage,
      sentAt: birthdayEmailLogs.sentAt,
      createdAt: birthdayEmailLogs.createdAt,
      memberName: members.fullName,
      memberId: members.id,
    })
    .from(birthdayEmailLogs)
    .innerJoin(members, eq(birthdayEmailLogs.memberId, members.id))
    .orderBy(desc(birthdayEmailLogs.createdAt))
    .limit(limit);
}
