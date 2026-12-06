import { z } from 'zod';
import { birthDaySchema, birthMonthSchema, isValidBirthday, nameSchema, optionalEmailSchema, phoneSchema, uuidSchema } from './common';
import { isValidPhoneNumber } from './phone';

export const registrationSchema = z
  .object({
    fullName: nameSchema,
    phoneNumber: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid phone number.'),
    email: optionalEmailSchema,
    subUnitId: uuidSchema,
    birthDay: birthDaySchema,
    birthMonth: birthMonthSchema,
    // honeypot - must be empty
    website: z.string().max(0).optional().or(z.literal('')),
  })
  .refine((d) => isValidBirthday(d.birthDay, d.birthMonth), {
    message: 'Enter a valid birthday (month/day).',
    path: ['birthDay'],
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;

export const verifyPhoneSchema = z.object({
  phoneNumber: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid phone number.'),
  website: z.string().max(0).optional().or(z.literal('')),
});

export const updateRequestSchema = z
  .object({
    phoneLookup: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid registered phone number.'),
    fullName: nameSchema,
    phoneNumber: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid phone number.'),
    email: optionalEmailSchema,
    subUnitId: uuidSchema,
    birthDay: birthDaySchema,
    birthMonth: birthMonthSchema,
    website: z.string().max(0).optional().or(z.literal('')),
  })
  .refine((d) => isValidBirthday(d.birthDay, d.birthMonth), {
    message: 'Enter a valid birthday (month/day).',
    path: ['birthDay'],
  });

export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;

export const proposedMemberUpdateSchema = z
  .object({
    fullName: nameSchema,
    phoneNumber: phoneSchema.refine((v) => isValidPhoneNumber(v), 'Enter a valid phone number.'),
    email: z.string().email().max(255).nullable().optional(),
    emailNormalized: z.string().max(255).nullable().optional(),
    phoneNormalized: z.string().max(20).optional(),
    subUnitId: uuidSchema,
    birthDay: birthDaySchema,
    birthMonth: birthMonthSchema,
  })
  .refine((d) => isValidBirthday(d.birthDay, d.birthMonth), {
    message: 'Invalid birthday.',
    path: ['birthDay'],
  });

export type ProposedMemberUpdate = z.infer<typeof proposedMemberUpdateSchema>;
