import { toZonedTime } from 'date-fns-tz';

export const APP_TIMEZONE = 'Africa/Lagos';

export function nowInLagos(): Date {
  return toZonedTime(new Date(), APP_TIMEZONE);
}

export function getLagosDateParts(date = new Date()) {
  const zoned = toZonedTime(date, APP_TIMEZONE);
  return {
    year: zoned.getFullYear(),
    month: zoned.getMonth() + 1,
    day: zoned.getDate(),
    zoned,
  };
}

export function monthName(month: number): string {
  const names = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return names[month - 1] ?? '';
}

export function formatBirthday(day: number, month: number): string {
  return `${day} ${monthName(month)}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function matchesBirthday(opts: { birthDay: number; birthMonth: number; targetMonth: number; targetDay: number; targetYear: number }): boolean {
  const { birthDay, birthMonth, targetMonth, targetDay, targetYear } = opts;
  if (birthMonth === 2 && birthDay === 29 && !isLeapYear(targetYear)) {
    // Celebrate Feb 29 birthdays on Feb 28 in non-leap years.
    return targetMonth === 2 && targetDay === 28;
  }
  return birthMonth === targetMonth && birthDay === targetDay;
}

export function getUpcomingBirthdaysInRange<T extends { birthDay: number; birthMonth: number }>(
  members: T[],
  startDate: Date,
  days: number,
) {
  const out: Array<T & { occurrenceDate: string; occurrenceMonth: number; occurrenceDay: number }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const zoned = toZonedTime(d, APP_TIMEZONE);
    const year = zoned.getFullYear();
    const month = zoned.getMonth() + 1;
    const day = zoned.getDate();
    for (const m of members) {
      if (matchesBirthday({ birthDay: m.birthDay, birthMonth: m.birthMonth, targetMonth: month, targetDay: day, targetYear: year })) {
        out.push({ ...m, occurrenceDate: `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`, occurrenceMonth: month, occurrenceDay: day });
      }
    }
  }
  return out;
}

export function startOfLagosDay(date = new Date()): Date {
  const z = toZonedTime(date, APP_TIMEZONE);
  z.setHours(0, 0, 0, 0);
  return z;
}

export function sameLagosMonth(dayMonthA: number, dayMonthB: number) {
  return dayMonthA === dayMonthB;
}
