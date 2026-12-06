CREATE TYPE "public"."actor_type" AS ENUM('ADMIN', 'SYSTEM', 'PUBLIC');--> statement-breakpoint
CREATE TYPE "public"."admin_role" AS ENUM('SUPER_ADMIN', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."birthday_email_status" AS ENUM('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'SKIPPED', 'UNKNOWN');--> statement-breakpoint
CREATE TYPE "public"."request_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TABLE "activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_admin_id" uuid,
	"actor_type" "actor_type" NOT NULL,
	"action" varchar(100) NOT NULL,
	"entity_type" varchar(50) NOT NULL,
	"entity_id" uuid,
	"old_values" jsonb,
	"new_values" jsonb,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"email" varchar(255) NOT NULL,
	"email_normalized" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "admin_role" DEFAULT 'ADMIN' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "birthday_email_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"celebration_year" integer NOT NULL,
	"recipient_email" varchar(255) NOT NULL,
	"status" "birthday_email_status" DEFAULT 'PENDING' NOT NULL,
	"resend_email_id" varchar(255),
	"idempotency_key" varchar(255) NOT NULL,
	"error_message" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_event_id" varchar(255),
	"resend_email_id" varchar(255),
	"event_type" varchar(100) NOT NULL,
	"event_payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"phone_normalized" varchar(20) NOT NULL,
	"email" varchar(255),
	"email_normalized" varchar(255),
	"sub_unit_id" uuid NOT NULL,
	"birth_day" smallint NOT NULL,
	"birth_month" smallint NOT NULL,
	"birthday_email_enabled" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_birth_month_check" CHECK ("members"."birth_month" between 1 and 12),
	CONSTRAINT "members_birth_day_check" CHECK ("members"."birth_day" between 1 and 31),
	CONSTRAINT "members_birthdate_valid_check" CHECK ((
        ("members"."birth_month" in (1,3,5,7,8,10,12) and "members"."birth_day" between 1 and 31) or
        ("members"."birth_month" in (4,6,9,11) and "members"."birth_day" between 1 and 30) or
        ("members"."birth_month" = 2 and "members"."birth_day" between 1 and 29)
      )),
	CONSTRAINT "members_full_name_not_blank" CHECK (length(trim("members"."full_name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "registration_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"phone_normalized" varchar(20) NOT NULL,
	"email" varchar(255),
	"email_normalized" varchar(255),
	"sub_unit_id" uuid NOT NULL,
	"birth_day" smallint NOT NULL,
	"birth_month" smallint NOT NULL,
	"status" "request_status" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "registration_requests_birthdate_valid_check" CHECK ((
        ("registration_requests"."birth_month" in (1,3,5,7,8,10,12) and "registration_requests"."birth_day" between 1 and 31) or
        ("registration_requests"."birth_month" in (4,6,9,11) and "registration_requests"."birth_day" between 1 and 30) or
        ("registration_requests"."birth_month" = 2 and "registration_requests"."birth_day" between 1 and 29)
      ))
);
--> statement-breakpoint
CREATE TABLE "request_rate_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_type" varchar(50) NOT NULL,
	"identifier_hash" varchar(128) NOT NULL,
	"request_count" integer DEFAULT 1 NOT NULL,
	"window_started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"blocked_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sub_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"slug" varchar(120) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"description" text,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "update_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"proposed_data" jsonb NOT NULL,
	"previous_data" jsonb NOT NULL,
	"status" "request_status" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actor_admin_id_admins_id_fk" FOREIGN KEY ("actor_admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "birthday_email_logs" ADD CONSTRAINT "birthday_email_logs_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_sub_unit_id_sub_units_id_fk" FOREIGN KEY ("sub_unit_id") REFERENCES "public"."sub_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_requests" ADD CONSTRAINT "registration_requests_sub_unit_id_sub_units_id_fk" FOREIGN KEY ("sub_unit_id") REFERENCES "public"."sub_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_requests" ADD CONSTRAINT "registration_requests_reviewed_by_admins_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_admins_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "update_requests" ADD CONSTRAINT "update_requests_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "update_requests" ADD CONSTRAINT "update_requests_reviewed_by_admins_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_logs_created_idx" ON "activity_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "activity_logs_action_idx" ON "activity_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "activity_logs_entity_idx" ON "activity_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "activity_logs_actor_idx" ON "activity_logs" USING btree ("actor_admin_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admins_email_normalized_unique" ON "admins" USING btree ("email_normalized");--> statement-breakpoint
CREATE INDEX "admins_role_idx" ON "admins" USING btree ("role");--> statement-breakpoint
CREATE UNIQUE INDEX "birthday_email_logs_member_year_unique" ON "birthday_email_logs" USING btree ("member_id","celebration_year");--> statement-breakpoint
CREATE UNIQUE INDEX "birthday_email_logs_idempotency_unique" ON "birthday_email_logs" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "birthday_email_logs_status_idx" ON "birthday_email_logs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "birthday_email_logs_created_idx" ON "birthday_email_logs" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_events_provider_event_unique" ON "email_events" USING btree ("provider_event_id");--> statement-breakpoint
CREATE INDEX "email_events_resend_email_idx" ON "email_events" USING btree ("resend_email_id");--> statement-breakpoint
CREATE INDEX "email_events_type_idx" ON "email_events" USING btree ("event_type");--> statement-breakpoint
CREATE UNIQUE INDEX "members_phone_normalized_unique" ON "members" USING btree ("phone_normalized");--> statement-breakpoint
CREATE INDEX "members_sub_unit_idx" ON "members" USING btree ("sub_unit_id");--> statement-breakpoint
CREATE INDEX "members_active_idx" ON "members" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "members_birthday_idx" ON "members" USING btree ("birth_month","birth_day");--> statement-breakpoint
CREATE INDEX "members_email_normalized_idx" ON "members" USING btree ("email_normalized");--> statement-breakpoint
CREATE INDEX "registration_requests_status_idx" ON "registration_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "registration_requests_phone_norm_idx" ON "registration_requests" USING btree ("phone_normalized");--> statement-breakpoint
CREATE INDEX "registration_requests_created_idx" ON "registration_requests" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "registration_requests_pending_phone_unique" ON "registration_requests" USING btree ("phone_normalized") WHERE "registration_requests"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "request_rate_limits_type_identifier_unique" ON "request_rate_limits" USING btree ("request_type","identifier_hash");--> statement-breakpoint
CREATE INDEX "request_rate_limits_blocked_idx" ON "request_rate_limits" USING btree ("blocked_until");--> statement-breakpoint
CREATE UNIQUE INDEX "sub_units_slug_unique" ON "sub_units" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sub_units_name_unique" ON "sub_units" USING btree ("name");--> statement-breakpoint
CREATE INDEX "sub_units_active_order_idx" ON "sub_units" USING btree ("is_active","display_order");--> statement-breakpoint
CREATE INDEX "system_settings_updated_idx" ON "system_settings" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "update_requests_status_idx" ON "update_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "update_requests_member_idx" ON "update_requests" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "update_requests_created_idx" ON "update_requests" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "update_requests_pending_member_unique" ON "update_requests" USING btree ("member_id") WHERE "update_requests"."status" = 'PENDING';