import { z } from 'zod';
import { birthDaySchema, birthMonthSchema, isValidBirthday, nameSchema, optionalEmailSchema, phoneSchema, uuidSchema } from './common';
import { isValidPhoneNumber } from './phone';

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password is required.'),
});

export const adminCreateSchema = z.object({
  fullName: nameSchema,
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(10, 'Password must be at least 10 characters.'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN']),
});

export const memberCreateSchema = z
  .object({
    fullName: nameSchema,
    phoneNumber: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid phone number.'),
    email: optionalEmailSchema,
    subUnitId: uuidSchema,
    birthDay: birthDaySchema,
    birthMonth: birthMonthSchema,
    birthdayEmailEnabled: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .refine((d) => isValidBirthday(d.birthDay, d.birthMonth), {
    message: 'Enter a valid birthday (month/day).',
    path: ['birthDay'],
  });

export const memberUpdateSchema = memberCreateSchema;

export const subUnitSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const settingsSchema = z.object({
  organization_name: z.string().trim().min(2).max(150),
  application_name: z.string().trim().min(2).max(150),
  timezone: z.literal('Africa/Lagos'),
  birthday_email_enabled: z.boolean(),
  birthday_email_time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use HH:MM format.'),
  birthday_email_sender: z.string().trim().email().max(255),
  directory_visibility: z.enum(['PUBLIC', 'RESTRICTED']),
  allow_registration_requests: z.boolean(),
  allow_update_requests: z.boolean(),
  birthday_email_subject: z.string().trim().min(3).max(200),
  birthday_email_template: z.string().trim().min(10).max(10000),
  admin_digest_enabled: z.boolean(),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type MemberCreateInput = z.infer<typeof memberCreateSchema>;
export type SubUnitInput = z.infer<typeof subUnitSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
