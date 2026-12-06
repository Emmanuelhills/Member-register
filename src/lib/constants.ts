export const APP_TIMEZONE = process.env.DEFAULT_TIMEZONE || 'Africa/Lagos';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const SETTINGS_KEYS = {
  ORGANIZATION_NAME: 'organization_name',
  APPLICATION_NAME: 'application_name',
  TIMEZONE: 'timezone',
  BIRTHDAY_EMAIL_ENABLED: 'birthday_email_enabled',
  BIRTHDAY_EMAIL_TIME: 'birthday_email_time',
  BIRTHDAY_EMAIL_SENDER: 'birthday_email_sender',
  DIRECTORY_VISIBILITY: 'directory_visibility',
  ALLOW_REGISTRATION_REQUESTS: 'allow_registration_requests',
  ALLOW_UPDATE_REQUESTS: 'allow_update_requests',
  BIRTHDAY_EMAIL_SUBJECT: 'birthday_email_subject',
  BIRTHDAY_EMAIL_TEMPLATE: 'birthday_email_template',
  ADMIN_DIGEST_ENABLED: 'admin_digest_enabled',
  SETUP_COMPLETED: 'setup_completed',
} as const;

export type DirectoryVisibility = 'PUBLIC' | 'RESTRICTED';
