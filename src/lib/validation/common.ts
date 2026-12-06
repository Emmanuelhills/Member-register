import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Full name must be at least 2 characters.')
  .max(150, 'Full name is too long.')
  .refine((v) => v.replace(/\s+/g, ' ').length >= 2, 'Full name is required.');

export const phoneSchema = z.string().trim().min(7, 'Phone number is required.').max(20);

export const optionalEmailSchema = z
  .string()
  .trim()
  .max(255)
  .email('Enter a valid email address.')
  .optional()
  .or(z.literal(''))
  .transform((v) => (v ? v : undefined));

export const birthDaySchema = z.coerce.number().int().min(1).max(31);
export const birthMonthSchema = z.coerce.number().int().min(1).max(12);

export function isValidBirthday(day: number, month: number): boolean {
  if (month < 1 || month > 12) return false;
  if (day < 1) return false;
  const daysInMonth: Record<number, number> = {
    1: 31, 2: 29, 3: 31, 4: 30, 5: 31, 6: 30,
    7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31,
  };
  return day <= (daysInMonth[month] ?? 0);
}
