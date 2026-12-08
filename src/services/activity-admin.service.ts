import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { activityLogs } from '@/db/schema';

export async function listActivityLogs(limit = 200) {
  return db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(limit);
}
