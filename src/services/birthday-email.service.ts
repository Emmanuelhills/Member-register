import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { birthdayEmailLogs, members, subUnits } from '@/db/schema';
import { getLagosDateParts, formatBirthday, matchesBirthday } from '@/lib/dates/birthdays';
import { getAllSettings } from '@/services/settings.service';
import { sendBirthdayEmail } from '@/lib/email/resend';
import { logActivity } from './activity.service';

type RunResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  dateKey: string;
  celebrationYear: number;
  considered: number;
  created: number;
  sent: number;
  failed: number;
  skippedNoEmail: number;
  alreadyHandled: number;
};

function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '');
}

export async function runBirthdayEmailJob(opts?: { force?: boolean; triggeredByAdminId?: string }): Promise<RunResult> {
  const settings = await getAllSettings();
  const now = new Date();
  const lagos = getLagosDateParts(now);
  const dateKey = `${lagos.year}-${String(lagos.month).padStart(2, '0')}-${String(lagos.day).padStart(2, '0')}`;
  const celebrationYear = lagos.year;

  if (!settings.birthday_email_enabled && !opts?.force) {
    return { ok: true, skipped: true, reason: 'Birthday emails are disabled in settings.', dateKey, celebrationYear, considered: 0, created: 0, sent: 0, failed: 0, skippedNoEmail: 0, alreadyHandled: 0 };
  }

  const activeMembers = await db
    .select({
      id: members.id,
      fullName: members.fullName,
      email: members.email,
      subUnitName: subUnits.name,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      birthdayEmailEnabled: members.birthdayEmailEnabled,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(and(eq(members.isActive, true), eq(subUnits.isActive, true), eq(members.birthdayEmailEnabled, true)));

  const todays = activeMembers.filter((m) => matchesBirthday({
    birthDay: m.birthDay,
    birthMonth: m.birthMonth,
    targetMonth: lagos.month,
    targetDay: lagos.day,
    targetYear: lagos.year,
  }));

  let created = 0;
  let sent = 0;
  let failed = 0;
  let skippedNoEmail = 0;
  let alreadyHandled = 0;

  for (const m of todays) {
    const toEmail = m.email?.trim() || null;
    const idempotencyKey = `birthday:${m.id}:${celebrationYear}`;

    if (!toEmail) {
      const inserted = await db.insert(birthdayEmailLogs).values({
        memberId: m.id,
        celebrationYear,
        recipientEmail: 'missing@invalid.local',
        status: 'SKIPPED',
        idempotencyKey,
        errorMessage: 'Member has no email address.',
      }).onConflictDoNothing().returning({ id: birthdayEmailLogs.id });
      if (inserted[0]) { skippedNoEmail++; created++; } else { alreadyHandled++; }
      continue;
    }

    const [row] = await db.insert(birthdayEmailLogs).values({
      memberId: m.id,
      celebrationYear,
      recipientEmail: toEmail,
      status: 'PENDING',
      idempotencyKey,
    }).onConflictDoNothing().returning({ id: birthdayEmailLogs.id, status: birthdayEmailLogs.status });

    let deliveryId = row?.id;
    if (!deliveryId) {
      const existing = await db.select().from(birthdayEmailLogs)
        .where(and(eq(birthdayEmailLogs.memberId, m.id), eq(birthdayEmailLogs.celebrationYear, celebrationYear)))
        .limit(1);
      const ex = existing[0];
      if (!ex) continue;
      if (ex.status === 'SENT' || ex.status === 'SKIPPED') { alreadyHandled++; continue; }
      deliveryId = ex.id;
    } else {
      created++;
    }

    await db.update(birthdayEmailLogs).set({ status: 'PROCESSING', updatedAt: new Date(), errorMessage: null }).where(eq(birthdayEmailLogs.id, deliveryId));

    const vars = {
      member_name: m.fullName,
      organization_name: settings.organization_name,
      sub_unit: m.subUnitName,
      birthday_date: formatBirthday(m.birthDay, m.birthMonth),
    };
    const subject = renderTemplate(settings.birthday_email_subject || 'Happy Birthday, {{member_name}}!', vars);
    const html = renderTemplate(settings.birthday_email_template || '<p>Happy Birthday, {{member_name}}!</p>', vars);

    try {
      const sentRes = await sendBirthdayEmail({
        to: toEmail,
        from: settings.birthday_email_sender,
        subject,
        html,
        idempotencyKey,
      });
      await db.update(birthdayEmailLogs).set({
        status: 'SENT',
        resendEmailId: sentRes.id,
        sentAt: new Date(),
        updatedAt: new Date(),
        errorMessage: null,
        recipientEmail: toEmail,
      }).where(eq(birthdayEmailLogs.id, deliveryId));
      sent++;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown send error';
      await db.update(birthdayEmailLogs).set({
        status: 'FAILED',
        errorMessage: message.slice(0, 1000),
        updatedAt: new Date(),
        recipientEmail: toEmail,
      }).where(eq(birthdayEmailLogs.id, deliveryId));
      failed++;
    }
  }

  await logActivity({
    actorAdminId: opts?.triggeredByAdminId ?? null,
    actorType: opts?.triggeredByAdminId ? 'ADMIN' : 'SYSTEM',
    action: 'BIRTHDAY_EMAIL_JOB_RUN',
    entityType: 'birthday_email_log',
    entityId: dateKey,
    newValues: { dateKey, celebrationYear, considered: todays.length, created, sent, failed, skippedNoEmail, alreadyHandled },
  });

  return { ok: true, dateKey, celebrationYear, considered: todays.length, created, sent, failed, skippedNoEmail, alreadyHandled };
}

