import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  smallint,
  timestamp,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const adminRoleEnum = pgEnum('admin_role', ['SUPER_ADMIN', 'ADMIN']);
export const requestStatusEnum = pgEnum('request_status', ['PENDING', 'APPROVED', 'REJECTED']);
export const birthdayEmailStatusEnum = pgEnum('birthday_email_status', [
  'PENDING',
  'PROCESSING',
  'SENT',
  'FAILED',
  'SKIPPED',
  'UNKNOWN',
]);
export const actorTypeEnum = pgEnum('actor_type', ['ADMIN', 'SYSTEM', 'PUBLIC']);

export const subUnits = pgTable(
  'sub_units',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull(),
    description: text('description'),
    isActive: boolean('is_active').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('sub_units_slug_unique').on(t.slug),
    uniqueIndex('sub_units_name_unique').on(t.name),
    index('sub_units_active_order_idx').on(t.isActive, t.displayOrder),
  ],
);

export const members = pgTable(
  'members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
    phoneNormalized: varchar('phone_normalized', { length: 20 }).notNull(),
    email: varchar('email', { length: 255 }),
    emailNormalized: varchar('email_normalized', { length: 255 }),
    subUnitId: uuid('sub_unit_id')
      .notNull()
      .references(() => subUnits.id, { onDelete: 'restrict' }),
    birthDay: smallint('birth_day').notNull(),
    birthMonth: smallint('birth_month').notNull(),
    birthdayEmailEnabled: boolean('birthday_email_enabled').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('members_phone_normalized_unique').on(t.phoneNormalized),
    index('members_sub_unit_idx').on(t.subUnitId),
    index('members_active_idx').on(t.isActive),
    index('members_birthday_idx').on(t.birthMonth, t.birthDay),
    index('members_email_normalized_idx').on(t.emailNormalized),
    check('members_birth_month_check', sql`${t.birthMonth} between 1 and 12`),
    check('members_birth_day_check', sql`${t.birthDay} between 1 and 31`),
    check(
      'members_birthdate_valid_check',
      sql`(
        (${t.birthMonth} in (1,3,5,7,8,10,12) and ${t.birthDay} between 1 and 31) or
        (${t.birthMonth} in (4,6,9,11) and ${t.birthDay} between 1 and 30) or
        (${t.birthMonth} = 2 and ${t.birthDay} between 1 and 29)
      )`,
    ),
    check('members_full_name_not_blank', sql`length(trim(${t.fullName})) > 0`),
  ],
);

export const admins = pgTable(
  'admins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    emailNormalized: varchar('email_normalized', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    role: adminRoleEnum('role').notNull().default('ADMIN'),
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('admins_email_normalized_unique').on(t.emailNormalized),
    index('admins_role_idx').on(t.role),
  ],
);

export const registrationRequests = pgTable(
  'registration_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
    phoneNormalized: varchar('phone_normalized', { length: 20 }).notNull(),
    email: varchar('email', { length: 255 }),
    emailNormalized: varchar('email_normalized', { length: 255 }),
    subUnitId: uuid('sub_unit_id')
      .notNull()
      .references(() => subUnits.id, { onDelete: 'restrict' }),
    birthDay: smallint('birth_day').notNull(),
    birthMonth: smallint('birth_month').notNull(),
    status: requestStatusEnum('status').notNull().default('PENDING'),
    reviewedBy: uuid('reviewed_by').references(() => admins.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('registration_requests_status_idx').on(t.status),
    index('registration_requests_phone_norm_idx').on(t.phoneNormalized),
    index('registration_requests_created_idx').on(t.createdAt),
    // Prevent duplicate pending registrations for same normalized phone.
    uniqueIndex('registration_requests_pending_phone_unique')
      .on(t.phoneNormalized)
      .where(sql`${t.status} = 'PENDING'`),
    check(
      'registration_requests_birthdate_valid_check',
      sql`(
        (${t.birthMonth} in (1,3,5,7,8,10,12) and ${t.birthDay} between 1 and 31) or
        (${t.birthMonth} in (4,6,9,11) and ${t.birthDay} between 1 and 30) or
        (${t.birthMonth} = 2 and ${t.birthDay} between 1 and 29)
      )`,
    ),
  ],
);

export const updateRequests = pgTable(
  'update_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    proposedData: jsonb('proposed_data').$type<Record<string, unknown>>().notNull(),
    previousData: jsonb('previous_data').$type<Record<string, unknown>>().notNull(),
    status: requestStatusEnum('status').notNull().default('PENDING'),
    reviewedBy: uuid('reviewed_by').references(() => admins.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('update_requests_status_idx').on(t.status),
    index('update_requests_member_idx').on(t.memberId),
    index('update_requests_created_idx').on(t.createdAt),
    // Prevent conflicting pending updates for the same member.
    uniqueIndex('update_requests_pending_member_unique')
      .on(t.memberId)
      .where(sql`${t.status} = 'PENDING'`),
  ],
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorAdminId: uuid('actor_admin_id').references(() => admins.id, { onDelete: 'set null' }),
    actorType: actorTypeEnum('actor_type').notNull(),
    action: varchar('action', { length: 100 }).notNull(),
    entityType: varchar('entity_type', { length: 50 }).notNull(),
    entityId: uuid('entity_id'),
    oldValues: jsonb('old_values').$type<Record<string, unknown> | null>(),
    newValues: jsonb('new_values').$type<Record<string, unknown> | null>(),
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('activity_logs_created_idx').on(t.createdAt),
    index('activity_logs_action_idx').on(t.action),
    index('activity_logs_entity_idx').on(t.entityType, t.entityId),
    index('activity_logs_actor_idx').on(t.actorAdminId),
  ],
);

export const birthdayEmailLogs = pgTable(
  'birthday_email_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    celebrationYear: integer('celebration_year').notNull(),
    recipientEmail: varchar('recipient_email', { length: 255 }).notNull(),
    status: birthdayEmailStatusEnum('status').notNull().default('PENDING'),
    resendEmailId: varchar('resend_email_id', { length: 255 }),
    idempotencyKey: varchar('idempotency_key', { length: 255 }).notNull(),
    errorMessage: text('error_message'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('birthday_email_logs_member_year_unique').on(t.memberId, t.celebrationYear),
    uniqueIndex('birthday_email_logs_idempotency_unique').on(t.idempotencyKey),
    index('birthday_email_logs_status_idx').on(t.status),
    index('birthday_email_logs_created_idx').on(t.createdAt),
  ],
);

export const adminSessions = pgTable(
  'admin_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    ipHash: text('ip_hash'),
    userAgent: text('user_agent'),
  },
  (t) => [
    uniqueIndex('admin_sessions_token_hash_unique').on(t.tokenHash),
    index('admin_sessions_admin_idx').on(t.adminId),
    index('admin_sessions_expires_idx').on(t.expiresAt),
  ],
);

export const adminPasswordResets = pgTable(
  'admin_password_resets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    ipHash: text('ip_hash'),
  },
  (t) => [
    uniqueIndex('admin_password_resets_token_hash_unique').on(t.tokenHash),
    index('admin_password_resets_admin_idx').on(t.adminId),
    index('admin_password_resets_expires_idx').on(t.expiresAt),
  ],
);
export const systemSettings = pgTable(
  'system_settings',
  {
    key: varchar('key', { length: 100 }).primaryKey(),
    value: jsonb('value').$type<unknown>().notNull(),
    description: text('description'),
    updatedBy: uuid('updated_by').references(() => admins.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('system_settings_updated_idx').on(t.updatedAt)],
);

export const emailEvents = pgTable(
  'email_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerEventId: varchar('provider_event_id', { length: 255 }),
    resendEmailId: varchar('resend_email_id', { length: 255 }),
    eventType: varchar('event_type', { length: 100 }).notNull(),
    eventPayload: jsonb('event_payload').$type<Record<string, unknown>>().notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('email_events_provider_event_unique').on(t.providerEventId),
    index('email_events_resend_email_idx').on(t.resendEmailId),
    index('email_events_type_idx').on(t.eventType),
  ],
);

export const requestRateLimits = pgTable(
  'request_rate_limits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestType: varchar('request_type', { length: 50 }).notNull(),
    identifierHash: varchar('identifier_hash', { length: 128 }).notNull(),
    requestCount: integer('request_count').notNull().default(1),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    blockedUntil: timestamp('blocked_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('request_rate_limits_type_identifier_unique').on(t.requestType, t.identifierHash),
    index('request_rate_limits_blocked_idx').on(t.blockedUntil),
  ],
);

export type SubUnit = typeof subUnits.$inferSelect;
export type NewSubUnit = typeof subUnits.$inferInsert;
export type Member = typeof members.$inferSelect;
export type NewMember = typeof members.$inferInsert;
export type Admin = typeof admins.$inferSelect;
export type RegistrationRequest = typeof registrationRequests.$inferSelect;
export type UpdateRequest = typeof updateRequests.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type BirthdayEmailLog = typeof birthdayEmailLogs.$inferSelect;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type AdminSession = typeof adminSessions.$inferSelect;
export type NewAdminSession = typeof adminSessions.$inferInsert;
export type AdminPasswordReset = typeof adminPasswordResets.$inferSelect;


