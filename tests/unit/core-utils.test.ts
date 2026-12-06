import { describe, expect, it } from 'vitest';
import { normalizePhoneNumber, isValidPhoneNumber } from '@/lib/validation/phone';
import { maskEmail, maskPhone } from '@/lib/security/mask';
import { isValidBirthday } from '@/lib/validation/common';
import { matchesBirthday, formatBirthday } from '@/lib/dates/birthdays';

describe('phone normalization', () => {
  it('normalizes Nigerian local numbers to E.164', () => {
    expect(normalizePhoneNumber('08031234567')).toBe('+2348031234567');
  });

  it('treats different Nigerian formats as the same number', () => {
    expect(normalizePhoneNumber('08031234567')).toBe(normalizePhoneNumber('+2348031234567'));
    expect(normalizePhoneNumber('2348031234567')).toBe(normalizePhoneNumber('+2348031234567'));
  });

  it('rejects invalid numbers', () => {
    expect(isValidPhoneNumber('12345')).toBe(false);
  });
});

describe('masking', () => {
  it('masks email addresses', () => {
    expect(maskEmail('johndoe@gmail.com')).toBe('jo***@gmail.com');
  });

  it('masks phone numbers', () => {
    expect(maskPhone('08031234567')).toBe('0803***4567');
  });
});

describe('birthday rules', () => {
  it('accepts Feb 29 as a valid birthday', () => {
    expect(isValidBirthday(29, 2)).toBe(true);
  });

  it('rejects invalid dates', () => {
    expect(isValidBirthday(31, 4)).toBe(false);
  });

  it('matches Feb 29 birthdays on Feb 28 in non-leap years', () => {
    expect(matchesBirthday({ birthDay: 29, birthMonth: 2, targetMonth: 2, targetDay: 28, targetYear: 2026 })).toBe(true);
    expect(matchesBirthday({ birthDay: 29, birthMonth: 2, targetMonth: 2, targetDay: 29, targetYear: 2024 })).toBe(true);
  });

  it('formats birthdays', () => {
    expect(formatBirthday(14, 12)).toBe('14 December');
  });
});
