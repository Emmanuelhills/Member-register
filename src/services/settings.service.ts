import { db } from '@/db';
import { systemSettings } from '@/db/schema';
import { SETTINGS_KEYS, type DirectoryVisibility } from '@/lib/constants';

export type AppSettings = {
  organization_name: string;
  application_name: string;
  timezone: 'Africa/Lagos';
  birthday_email_enabled: boolean;
  birthday_email_time: string;
  birthday_email_sender: string;
  directory_visibility: DirectoryVisibility;
  allow_registration_requests: boolean;
  allow_update_requests: boolean;
  birthday_email_subject: string;
  birthday_email_template: string;
  admin_digest_enabled: boolean;
  setup_completed: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  organization_name: 'Church Media Team',
  application_name: 'Media Team Register',
  timezone: 'Africa/Lagos',
  birthday_email_enabled: true,
  birthday_email_time: '00:00',
  birthday_email_sender: 'noreply@example.com',
  directory_visibility: 'PUBLIC',
  allow_registration_requests: true,
  allow_update_requests: true,
  birthday_email_subject: 'Happy Birthday, {{member_name}}!',
  birthday_email_template:
    '<p>Dear {{member_name}},</p><p>Happy Birthday from the {{organization_name}} family! We celebrate you today ({{birthday_date}}) and thank God for your life and service in the {{sub_unit}}.</p><p>May this new year bring you joy, strength, and grace.</p><p>With love,<br/>{{organization_name}}</p>',
  admin_digest_enabled: false,
  setup_completed: false,
};

export async function getAllSettings(): Promise<AppSettings> {
  try {
    const rows = await db.select().from(systemSettings);
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      organization_name: (map.get(SETTINGS_KEYS.ORGANIZATION_NAME) as string) ?? DEFAULT_SETTINGS.organization_name,
      application_name: (map.get(SETTINGS_KEYS.APPLICATION_NAME) as string) ?? DEFAULT_SETTINGS.application_name,
      timezone: 'Africa/Lagos',
      birthday_email_enabled: (map.get(SETTINGS_KEYS.BIRTHDAY_EMAIL_ENABLED) as boolean) ?? DEFAULT_SETTINGS.birthday_email_enabled,
      birthday_email_time: (map.get(SETTINGS_KEYS.BIRTHDAY_EMAIL_TIME) as string) ?? DEFAULT_SETTINGS.birthday_email_time,
      birthday_email_sender: (map.get(SETTINGS_KEYS.BIRTHDAY_EMAIL_SENDER) as string) ?? DEFAULT_SETTINGS.birthday_email_sender,
      directory_visibility: (map.get(SETTINGS_KEYS.DIRECTORY_VISIBILITY) as DirectoryVisibility) ?? DEFAULT_SETTINGS.directory_visibility,
      allow_registration_requests: (map.get(SETTINGS_KEYS.ALLOW_REGISTRATION_REQUESTS) as boolean) ?? DEFAULT_SETTINGS.allow_registration_requests,
      allow_update_requests: (map.get(SETTINGS_KEYS.ALLOW_UPDATE_REQUESTS) as boolean) ?? DEFAULT_SETTINGS.allow_update_requests,
      birthday_email_subject: (map.get(SETTINGS_KEYS.BIRTHDAY_EMAIL_SUBJECT) as string) ?? DEFAULT_SETTINGS.birthday_email_subject,
      birthday_email_template: (map.get(SETTINGS_KEYS.BIRTHDAY_EMAIL_TEMPLATE) as string) ?? DEFAULT_SETTINGS.birthday_email_template,
      admin_digest_enabled: (map.get(SETTINGS_KEYS.ADMIN_DIGEST_ENABLED) as boolean) ?? DEFAULT_SETTINGS.admin_digest_enabled,
      setup_completed: (map.get(SETTINGS_KEYS.SETUP_COMPLETED) as boolean) ?? DEFAULT_SETTINGS.setup_completed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function getSetting<K extends keyof AppSettings>(key: K): Promise<AppSettings[K]> {
  const all = await getAllSettings();
  return all[key];
}

export async function upsertSetting(key: string, value: unknown, updatedBy?: string, description?: string) {
  await db
    .insert(systemSettings)
    .values({
      key,
      value,
      updatedBy: updatedBy ?? null,
      description: description ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value,
        updatedBy: updatedBy ?? null,
        ...(description !== undefined ? { description } : {}),
        updatedAt: new Date(),
      },
    });
}
