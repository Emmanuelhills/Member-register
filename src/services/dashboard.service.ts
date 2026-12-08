import { count, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { activityLogs, members, registrationRequests, updateRequests } from '@/db/schema';
import { getLagosDateParts, getUpcomingBirthdaysInRange } from '@/lib/dates/birthdays';

export async function getDashboardStats() {
  const now = new Date();
  const lagos = getLagosDateParts(now);

  const [totalMembers, activeMembers, pendingRegs, pendingUpdates, recentActivity, activeMemberRows] = await Promise.all([
    db.select({ value: count() }).from(members),
    db.select({ value: count() }).from(members).where(eq(members.isActive, true)),
    db.select({ value: count() }).from(registrationRequests).where(eq(registrationRequests.status, 'PENDING')),
    db.select({ value: count() }).from(updateRequests).where(eq(updateRequests.status, 'PENDING')),
    db.select({
      id: activityLogs.id,
      action: activityLogs.action,
      actorType: activityLogs.actorType,
      entityType: activityLogs.entityType,
      createdAt: activityLogs.createdAt,
    }).from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(8),
    db.select({
      id: members.id,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
    }).from(members).where(eq(members.isActive, true)),
  ]);

  const birthdaysToday = getUpcomingBirthdaysInRange(activeMemberRows, now, 1).length;
  const birthdaysWeek = getUpcomingBirthdaysInRange(activeMemberRows, now, 7).length;
  const birthdaysMonth = getUpcomingBirthdaysInRange(activeMemberRows, now, 30).length;

  return {
    totalMembers: totalMembers[0]?.value ?? 0,
    activeMembers: activeMembers[0]?.value ?? 0,
    pendingRegistrations: pendingRegs[0]?.value ?? 0,
    pendingUpdates: pendingUpdates[0]?.value ?? 0,
    birthdaysToday,
    birthdaysWeek,
    birthdaysMonth,
    recentActivity,
    lagosDateLabel: `${lagos.year}-${String(lagos.month).padStart(2, '0')}-${String(lagos.day).padStart(2, '0')}`,
  };
}
