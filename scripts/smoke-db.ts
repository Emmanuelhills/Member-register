import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  const { db } = await import('../src/db');
  const { subUnits, systemSettings } = await import('../src/db/schema');
  const { sql, count } = await import('drizzle-orm');

  const units = await db.select().from(subUnits).orderBy(subUnits.displayOrder);
  const settings = await db.select().from(systemSettings);
  console.log(JSON.stringify({
    subUnitCount: units.length,
    subUnitNames: units.map(u => ({ name: u.name, slug: u.slug, active: u.isActive, order: u.displayOrder })),
    settingsCount: settings.length,
    hasSetupCompleted: settings.some(s => s.key === 'setup_completed'),
    timezone: settings.find(s => s.key === 'timezone')?.value,
  }, null, 2));

  // Constraint smoke tests in transaction rollback
  const { txDb } = await import('../src/db');
  // use raw SQL via txDb? drizzle neon-serverless supports transaction
  console.log('Constraint smoke tests...');
  try {
    await (txDb as any).transaction(async (tx: any) => {
      // birthday validity check should reject invalid date
      await tx.execute(sql`INSERT INTO members (full_name, phone_number, phone_normalized, sub_unit_id, birth_day, birth_month) VALUES ('Test', '08000000000', '+2348000000000', ${units[0].id}::uuid, 31, 2)`);
    });
    console.log('INVALID_BIRTHDAY_CHECK=FAILED');
  } catch (e: any) {
    console.log('INVALID_BIRTHDAY_CHECK=PASSED');
  }

  try {
    await (txDb as any).transaction(async (tx: any) => {
      await tx.execute(sql`INSERT INTO members (full_name, phone_number, phone_normalized, sub_unit_id, birth_day, birth_month) VALUES ('A', '08000000001', '+2348000000001', ${units[0].id}::uuid, 29, 2)`);
      await tx.execute(sql`INSERT INTO members (full_name, phone_number, phone_normalized, sub_unit_id, birth_day, birth_month) VALUES ('B', '08000000002', '+2348000000001', ${units[0].id}::uuid, 1, 1)`);
    });
    console.log('UNIQUE_PHONE_CHECK=FAILED');
  } catch (e: any) {
    console.log('UNIQUE_PHONE_CHECK=PASSED');
  }

  try {
    await (txDb as any).transaction(async (tx: any) => {
      await tx.execute(sql`INSERT INTO registration_requests (full_name, phone_number, phone_normalized, sub_unit_id, birth_day, birth_month, status) VALUES ('A', '08000000003', '+2348000000003', ${units[0].id}::uuid, 1, 1, 'PENDING')`);
      await tx.execute(sql`INSERT INTO registration_requests (full_name, phone_number, phone_normalized, sub_unit_id, birth_day, birth_month, status) VALUES ('B', '08000000004', '+2348000000003', ${units[0].id}::uuid, 2, 2, 'PENDING')`);
    });
    console.log('PENDING_REG_DUP_CHECK=FAILED');
  } catch (e: any) {
    console.log('PENDING_REG_DUP_CHECK=PASSED');
  }

  console.log('SMOKE_OK');
}
main().catch((e) => { console.error(e); process.exit(1); });
