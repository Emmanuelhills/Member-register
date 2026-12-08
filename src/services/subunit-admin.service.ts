import { and, asc, eq, ne } from 'drizzle-orm';
import { db } from '@/db';
import { subUnits } from '@/db/schema';
import { slugify } from '@/lib/utils';
import { logActivity } from './activity.service';

export async function listSubUnitsAdmin() {
  return db.select().from(subUnits).orderBy(asc(subUnits.displayOrder), asc(subUnits.name));
}

export async function createSubUnit(input: { name: string; description?: string | null; displayOrder?: number; isActive?: boolean }, adminId: string) {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { ok: false as const, message: 'Sub-unit name is too short.' };
  const slugBase = slugify(name) || 'sub-unit';
  let slug = slugBase;
  for (let i = 2; i < 50; i++) {
    const existing = await db.select({ id: subUnits.id }).from(subUnits).where(eq(subUnits.slug, slug)).limit(1);
    if (!existing[0]) break;
    slug = `${slugBase}-${i}`;
  }

  try {
    const [row] = await db.insert(subUnits).values({
      name,
      slug,
      description: input.description?.trim() || null,
      displayOrder: Number.isFinite(input.displayOrder ?? 0) ? Number(input.displayOrder) : 0,
      isActive: input.isActive ?? true,
      updatedAt: new Date(),
    }).returning({ id: subUnits.id });
    await logActivity({ actorAdminId: adminId, actorType: 'ADMIN', action: 'SUBUNIT_CREATED', entityType: 'sub_unit', entityId: row.id, newValues: { name, slug } });
    return { ok: true as const, id: row.id };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') return { ok: false as const, message: 'A sub-unit with this name/slug already exists.' };
    console.error('createSubUnit error', err);
    return { ok: false as const, message: 'Unable to create sub-unit.' };
  }
}

export async function updateSubUnit(id: string, input: { name: string; description?: string | null; displayOrder?: number; isActive?: boolean }, adminId: string) {
  const rows = await db.select().from(subUnits).where(eq(subUnits.id, id)).limit(1);
  const existing = rows[0];
  if (!existing) return { ok: false as const, message: 'Sub-unit not found.' };
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { ok: false as const, message: 'Sub-unit name is too short.' };

  let slug = existing.slug;
  if (name !== existing.name) {
    const base = slugify(name) || 'sub-unit';
    slug = base;
    for (let i = 2; i < 50; i++) {
      const clash = await db.select({ id: subUnits.id }).from(subUnits).where(and(eq(subUnits.slug, slug), ne(subUnits.id, id))).limit(1);
      if (!clash[0]) break;
      slug = `${base}-${i}`;
    }
  }

  try {
    await db.update(subUnits).set({
      name,
      slug,
      description: input.description?.trim() || null,
      displayOrder: Number.isFinite(input.displayOrder ?? 0) ? Number(input.displayOrder) : 0,
      isActive: input.isActive ?? true,
      updatedAt: new Date(),
    }).where(eq(subUnits.id, id));
    await logActivity({ actorAdminId: adminId, actorType: 'ADMIN', action: 'SUBUNIT_UPDATED', entityType: 'sub_unit', entityId: id, oldValues: { name: existing.name, slug: existing.slug, isActive: existing.isActive }, newValues: { name, slug, isActive: input.isActive ?? true } });
    return { ok: true as const };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') return { ok: false as const, message: 'A sub-unit with this name/slug already exists.' };
    console.error('updateSubUnit error', err);
    return { ok: false as const, message: 'Unable to update sub-unit.' };
  }
}

export async function setSubUnitActive(id: string, isActive: boolean, adminId: string) {
  const rows = await db.select().from(subUnits).where(eq(subUnits.id, id)).limit(1);
  const existing = rows[0];
  if (!existing) return { ok: false as const, message: 'Sub-unit not found.' };
  if (existing.isActive === isActive) return { ok: true as const };
  await db.update(subUnits).set({ isActive, updatedAt: new Date() }).where(eq(subUnits.id, id));
  await logActivity({ actorAdminId: adminId, actorType: 'ADMIN', action: isActive ? 'SUBUNIT_ACTIVATED' : 'SUBUNIT_DEACTIVATED', entityType: 'sub_unit', entityId: id, oldValues: { isActive: existing.isActive }, newValues: { isActive } });
  return { ok: true as const };
}
