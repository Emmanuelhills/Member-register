import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { birthdayEmailLogs, members, subUnits } from '@/db/schema';
import { getLagosDateParts, matchesBirthday, formatBirthday } from '@/lib/dates/birthdays';
import { getAllSettings } from './settings.service';
import { sendBirthdayEmail } from '@/lib/email/resend';
import { logActivity } from './activity.service';

export type BirthdayRunResult = {
  date: { year: number; month: number; day: number; timezone: 'Africa/Lagos' };
  totalCandidates: number;
  sent: number;
  skipped: number;
  failed: number;
  alreadySent: number;
  details: Array<{ memberId: string; fullName: string; status: string; reason?: string }>;
};

function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? '');
}

export async function runBirthdayEmailJob(opts?: { force?: boolean; dryRun?: boolean }): Promise<BirthdayRunResult> {
  const settings = await getAllSettings();
  const nowParts = getLagosDateParts(new Date());
  const result: BirthdayRunResult = {
    date: { ...nowParts, timezone: 'Africa/Lagos' },
    totalCandidates: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    alreadySent: 0,
    details: [],
  };

  if (!settings.birthday_email_enabled && !opts?.force) {
    await logActivity({
      actorType: 'SYSTEM',
      action: 'BIRTHDAY_JOB_SKIPPED_DISABLED',
      entityType: 'system',
      newValues: { date: result.date },
    });
    return result;
  }

  const celebrants = await db
    .select({
      id: members.id,
      fullName: members.fullName,
      email: members.email,
      emailNormalized: members.emailNormalized,
      birthdayEmailEnabled: members.birthdayEmailEnabled,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
      subUnitName: subUnits.name,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(eq(members.isActive, true));

  const todays = celebrants.filter((m) =>
    matchesBirthday({ birthDay: m.birthDay, birthMonth: m.birthMonth, targetMonth: nowParts.month, targetDay: nowParts.day, targetYear: nowParts.year }),
  );
  result.totalCandidates = todays.length;

  for (const m of todays) {
    const idempotencyKey = `birthday:${m.id}:${nowParts.year}`;
    const recipient = m.emailNormalized || m.email;

    if (!m.birthdayEmailEnabled) {
      await upsertLog({ memberId: m.id, year: nowParts.year, recipientEmail: recipient || '', status: 'SKIPPED', idempotencyKey, errorMessage: 'Birthday emails disabled for member.' });
      result.skipped++;
      result.details.push({ memberId: m.id, fullName: m.fullName, status: 'SKIPPED', reason: 'Birthday emails disabled for member' });
      continue;
    }

    if (!recipient) {
      await upsertLog({ memberId: m.id, year: nowParts.year, recipientEmail: '', status: 'SKIPPED', idempotencyKey, errorMessage: 'No email address on record.' });
      result.skipped++;
      result.details.push({ memberId: m.id, fullName: m.fullName, status: 'SKIPPED', reason: 'No email address' });
      continue;
    }

    const existing = await db
      .select()
      .from(birthdayEmailLogs)
      .where(and(eq(birthdayEmailLogs.memberId, m.id), eq(birthdayEmailLogs.celebrationYear, nowParts.year)))
      .limit(1);

    if (existing[0] && ['SENT', 'PROCESSING', 'UNKNOWN'].includes(existing[0].status)) {
      result.alreadySent++;
      result.details.push({ memberId: m.id, fullName: m.fullName, status: existing[0].status, reason: 'Already processed for this year' });
      continue;
    }

    await upsertLog({ memberId: m.id, year: nowParts.year, recipientEmail: recipient, status: 'PROCESSING', idempotencyKey, errorMessage: null });

    if (opts?.dryRun) {
      result.details.push({ memberId: m.id, fullName: m.fullName, status: 'DRY_RUN' });
      continue;
    }

    const vars = {
      member_name: m.fullName,
      sub_unit: m.subUnitName,
      birthday_date: formatBirthday(m.birthDay, m.birthMonth),
      organization_name: settings.organization_name,
    };
    const subject = renderTemplate(settings.birthday_email_subject, vars);
    const html = renderTemplate(settings.birthday_email_template, vars);

    try {
      const sendResult = await sendBirthdayEmail({
        to: recipient,
        subject,
        html,
        from: settings.birthday_email_sender,
        idempotencyKey,
      });

      await upsertLog({
        memberId: m.id,
        year: nowParts.year,
        recipientEmail: recipient,
        status: 'SENT',
        idempotencyKey,
        resendEmailId: sendResult.id ?? null,
        errorMessage: null,
        sentAt: new Date(),
      });

      await logActivity({
        actorType: 'SYSTEM',
        action: 'BIRTHDAY_EMAIL_SENT',
        entityType: 'member',
        entityId: m.id,
        newValues: { recipient, celebrationYear: nowParts.year, resendEmailId: sendResult.id ?? null },
      });

      result.sent++;
      result.details.push({ memberId: m.id, fullName: m.fullName, status: 'SENT' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown send error';
      const status = /timeout|aborted|ETIMEDOUT|network/i.test(message) ? 'UNKNOWN' : 'FAILED';
      await upsertLog({
        memberId: m.id,
        year: nowParts.year,
        recipientEmail: recipient,
        status,
        idempotencyKey,
        errorMessage: message,
      });

      await logActivity({
        actorType: 'SYSTEM',
        action: 'BIRTHDAY_EMAIL_FAILED',
        entityType: 'member',
        entityId: m.id,
        newValues: { recipient, celebrationYear: nowParts.year, error: message, status },
      });

      result.failed++;
      result.details.push({ memberId: m.id, fullName: m.fullName, status, reason: message });
    }
  }

  await logActivity({
    actorType: 'SYSTEM',
    action: 'BIRTHDAY_JOB_COMPLETED',
    entityType: 'system',
    newValues: { ...result, details: undefined, detailCount: result.details.length },
  });

  return result;
}

async function upsertLog(input: {
  memberId: string;
  year: number;
  recipientEmail: string;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'SKIPPED' | 'UNKNOWN';
  idempotencyKey: string;
  resendEmailId?: string | null;
  errorMessage?: string | null;
  sentAt?: Date | null;
}) {
  await db
    .insert(birthdayEmailLogs)
    .values({
      memberId: input.memberId,
      celebrationYear: input.year,
      recipientEmail: input.recipientEmail,
      status: input.status,
      idempotencyKey: input.idempotencyKey,
      resendEmailId: input.resendEmailId ?? null,
      errorMessage: input.errorMessage ?? null,
      sentAt: input.sentAt ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [birthdayEmailLogs.memberId, birthdayEmailLogs.celebrationYear],
      set: {
        recipientEmail: input.recipientEmail,
        status: input.status,
        idempotencyKey: input.idempotencyKey,
        resendEmailId: input.resendEmailId ?? null,
        errorMessage: input.errorMessage ?? null,
        sentAt: input.sentAt ?? null,
        updatedAt: new Date(),
      },
    });
}

export async function listBirthdayEmailLogs(opts: { page?: number; pageSize?: number }) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
  const offset = (page - 1) * pageSize;
  const rows = await db
    .select({
      id: birthdayEmailLogs.id,
      memberId: birthdayEmailLogs.memberId,
      memberName: members.fullName,
      celebrationYear: birthdayEmailLogs.celebrationYear,
      recipientEmail: birthdayEmailLogs.recipientEmail,
      status: birthdayEmailLogs.status,
      resendEmailId: birthdayEmailLogs.resendEmailId,
      errorMessage: birthdayEmailLogs.errorMessage,
      sentAt: birthdayEmailLogs.sentAt,
      createdAt: birthdayEmailLogs.createdAt,
    })
    .from(birthdayEmailLogs)
    .innerJoin(members, eq(birthdayEmailLogs.memberId, members.id))
    .orderBy(desc(birthdayEmailLogs.createdAt))
    .limit(pageSize)
    .offset(offset);
  return { items: rows, page, pageSize };
}
