import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { members, subUnits } from '@/db/schema';
import { getLagosDateParts, getUpcomingBirthdaysInRange, matchesBirthday, startOfLagosDay } from '@/lib/dates/birthdays';

export type BirthdayDirectoryItem = {
  id: string;
  fullName: string;
  subUnitId: string;
  subUnitName: string;
  birthDay: number;
  birthMonth: number;
};

export async function getBirthdayDirectoryData() {
  const rows = await db
    .select({
      id: members.id,
      fullName: members.fullName,
      subUnitId: members.subUnitId,
      subUnitName: subUnits.name,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .where(and(eq(members.isActive, true), eq(subUnits.isActive, true)));

  const active = rows.filter(Boolean);
  const now = new Date();
  const { year, month, day } = getLagosDateParts(now);
  const todayStart = startOfLagosDay(now);

  const today = active.filter((m) => matchesBirthday({ birthDay: m.birthDay, birthMonth: m.birthMonth, targetMonth: month, targetDay: day, targetYear: year }));
  const week = getUpcomingBirthdaysInRange(active, todayStart, 7);
  const monthItems = active.filter((m) => m.birthMonth === month);

  const bySubUnitMap = new Map<string, { subUnitId: string; subUnitName: string; items: BirthdayDirectoryItem[] }>();
  for (const m of active) {
    const existing = bySubUnitMap.get(m.subUnitId) ?? { subUnitId: m.subUnitId, subUnitName: m.subUnitName, items: [] };
    existing.items.push(m);
    bySubUnitMap.set(m.subUnitId, existing);
  }
  const bySubUnit = Array.from(bySubUnitMap.values())
    .map((g) => ({
      ...g,
      items: g.items.sort((a, b) => a.birthMonth - b.birthMonth || a.birthDay - b.birthDay || a.fullName.localeCompare(b.fullName)),
    }))
    .sort((a, b) => a.subUnitName.localeCompare(b.subUnitName));

  return {
    today,
    thisWeek: week,
    thisMonth: monthItems.sort((a, b) => a.birthDay - b.birthDay || a.fullName.localeCompare(b.fullName)),
    bySubUnit,
    meta: { year, month, day },
  };
}

