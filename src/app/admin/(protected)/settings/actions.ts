'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/guards';
import { upsertSetting } from '@/services/settings.service';
import { SETTINGS_KEYS } from '@/lib/constants';
import { logActivity } from '@/services/activity.service';

async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host) return;
  try { if (new URL(origin).host !== host) throw new Error('Invalid origin'); } catch { throw new Error('Invalid origin'); }
}
function str(fd: FormData, k: string) { const v = fd.get(k); return typeof v === 'string' ? v.trim() : ''; }
function bool(fd: FormData, k: string) { const v = fd.get(k); return v === 'on' || v === 'true' || v === '1'; }

export async function saveSettingsAction(formData: FormData): Promise<void> {
  await assertSameOrigin();
  const admin = await requireAdmin();

  const organization_name = str(formData, 'organization_name') || 'Church Media Team';
  const application_name = str(formData, 'application_name') || 'Media Team Register';
  const birthday_email_sender = str(formData, 'birthday_email_sender') || 'noreply@example.com';
  const birthday_email_time = '00:00'; // fixed by PRD
  const birthday_email_subject = str(formData, 'birthday_email_subject') || 'Happy Birthday, {{member_name}}!';
  const birthday_email_template = str(formData, 'birthday_email_template') || '';
  const directory_visibility = str(formData, 'directory_visibility') === 'RESTRICTED' ? 'RESTRICTED' : 'PUBLIC';

  const values: Array<[string, unknown, string?]> = [
    [SETTINGS_KEYS.ORGANIZATION_NAME, organization_name],
    [SETTINGS_KEYS.APPLICATION_NAME, application_name],
    [SETTINGS_KEYS.TIMEZONE, 'Africa/Lagos'],
    [SETTINGS_KEYS.BIRTHDAY_EMAIL_ENABLED, bool(formData, 'birthday_email_enabled')],
    [SETTINGS_KEYS.BIRTHDAY_EMAIL_TIME, birthday_email_time],
    [SETTINGS_KEYS.BIRTHDAY_EMAIL_SENDER, birthday_email_sender],
    [SETTINGS_KEYS.DIRECTORY_VISIBILITY, directory_visibility],
    [SETTINGS_KEYS.ALLOW_REGISTRATION_REQUESTS, bool(formData, 'allow_registration_requests')],
    [SETTINGS_KEYS.ALLOW_UPDATE_REQUESTS, bool(formData, 'allow_update_requests')],
    [SETTINGS_KEYS.BIRTHDAY_EMAIL_SUBJECT, birthday_email_subject],
    [SETTINGS_KEYS.BIRTHDAY_EMAIL_TEMPLATE, birthday_email_template],
    [SETTINGS_KEYS.ADMIN_DIGEST_ENABLED, bool(formData, 'admin_digest_enabled')],
    [SETTINGS_KEYS.SETUP_COMPLETED, bool(formData, 'setup_completed')],
  ];

  for (const [key, value] of values) {
    await upsertSetting(key, value, admin.id);
  }

  await logActivity({
    actorAdminId: admin.id,
    actorType: 'ADMIN',
    action: 'SETTINGS_UPDATED',
    entityType: 'system_settings',
    entityId: 'global',
    newValues: {
      organization_name,
      application_name,
      directory_visibility,
      allow_registration_requests: bool(formData, 'allow_registration_requests'),
      allow_update_requests: bool(formData, 'allow_update_requests'),
      birthday_email_enabled: bool(formData, 'birthday_email_enabled'),
      birthday_email_sender,
      admin_digest_enabled: bool(formData, 'admin_digest_enabled'),
      setup_completed: bool(formData, 'setup_completed'),
    },
  });

  revalidatePath('/admin/settings');
  revalidatePath('/');
  revalidatePath('/add-details');
  revalidatePath('/update-details');
  revalidatePath('/birthdays');
  redirect('/admin/settings?ok=Settings+saved');
}
