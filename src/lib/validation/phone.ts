import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

const DEFAULT_COUNTRY = (process.env.DEFAULT_PHONE_COUNTRY as CountryCode) || 'NG';

export function normalizePhoneNumber(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const parsed = parsePhoneNumberFromString(trimmed, defaultCountry);
    if (!parsed || !parsed.isValid()) return null;
    return parsed.number; // E.164
  } catch {
    return null;
  }
}

export function formatPhoneForDisplay(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY): string {
  const normalized = normalizePhoneNumber(input, defaultCountry);
  if (!normalized) return input.trim();
  const parsed = parsePhoneNumberFromString(normalized);
  return parsed ? parsed.formatInternational() : normalized;
}

export function isValidPhoneNumber(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY): boolean {
  return normalizePhoneNumber(input, defaultCountry) !== null;
}
