'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/guards';
import { runBirthdayEmailJob } from '@/services/birthday-email.service';
import { sendTestEmail } from '@/lib/email/resend';
import { getAllSettings } from '@/services/settings.service';

async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host) return;
  try { if (new URL(origin).host !== host) throw new Error('Invalid origin'); } catch { throw new Error('Invalid origin'); }
}
function str(fd: FormData, k: string) { const v = fd.get(k); return typeof v === 'string' ? v.trim() : ''; }

export async function runBirthdayJobNowAction(): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();
  try {
    const result = await runBirthdayEmailJob({ force: true, triggeredByAdminId: admin.id });
    revalidatePath('/admin/birthdays');
    revalidatePath('/admin/email-logs');
    revalidatePath('/admin/dashboard');
    const msg = `Run complete (${result.dateKey}). considered=${result.considered}, sent=${result.sent}, failed=${result.failed}, skipped=${result.skippedNoEmail}, alreadyHandled=${result.alreadyHandled}`;
    redirect(`/admin/birthdays?ok=${encodeURIComponent(msg)}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Birthday job failed.';
    redirect(`/admin/birthdays?error=${encodeURIComponent(msg)}`);
  }
}

export async function sendBirthdayTestEmailAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  await requireAdmin();
  const to = str(formData, 'to');
  if (!to) redirect('/admin/birthdays?error=Enter+a+test+email+address');
  try {
    const settings = await getAllSettings();
    const subject = `[TEST] ${settings.birthday_email_subject.replace('{{member_name}}', 'Test Member')}`;
    const html = settings.birthday_email_template
      .replaceAll('{{member_name}}', 'Test Member')
      .replaceAll('{{organization_name}}', settings.organization_name)
      .replaceAll('{{sub_unit}}', 'Media Team')
      .replaceAll('{{birthday_date}}', '1 January');
    await sendTestEmail({ to, subject, html, from: settings.birthday_email_sender });
    redirect(`/admin/birthdays?ok=${encodeURIComponent(`Test email sent to ${to}`)}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Test email failed.';
    redirect(`/admin/birthdays?error=${encodeURIComponent(msg)}`);
  }
}
