import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { subUnits } from '@/db/schema';

export async function listActiveSubUnits() {
  return db.select().from(subUnits).where(eq(subUnits.isActive, true)).orderBy(asc(subUnits.displayOrder), asc(subUnits.name));
}

export async function listAllSubUnits() {
  return db.select().from(subUnits).orderBy(asc(subUnits.displayOrder), asc(subUnits.name));
}

export async function getSubUnitById(id: string) {
  const rows = await db.select().from(subUnits).where(eq(subUnits.id, id)).limit(1);
  return rows[0] ?? null;
}
