import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

const DEFAULT_SUB_UNITS = [
  { name: 'Sub-Unit 1', slug: 'sub-unit-1', displayOrder: 1 },
  { name: 'Sub-Unit 2', slug: 'sub-unit-2', displayOrder: 2 },
  { name: 'Sub-Unit 3', slug: 'sub-unit-3', displayOrder: 3 },
  { name: 'Sub-Unit 4', slug: 'sub-unit-4', displayOrder: 4 },
  { name: 'Sub-Unit 5', slug: 'sub-unit-5', displayOrder: 5 },
  { name: 'Sub-Unit 6', slug: 'sub-unit-6', displayOrder: 6 },
  { name: 'Sub-Unit 7', slug: 'sub-unit-7', displayOrder: 7 },
  { name: 'Sub-Unit 8', slug: 'sub-unit-8', displayOrder: 8 },
];

const DEFAULT_SETTINGS: Array<{ key: string; value: unknown; description: string }> = [
  { key: 'organization_name', value: 'Church Media Team', description: 'Organization/department name shown in the app.' },
  { key: 'application_name', value: 'Media Team Register', description: 'Application display name.' },
  { key: 'timezone', value: 'Africa/Lagos', description: 'Application timezone (fixed).' },
  { key: 'birthday_email_enabled', value: true, description: 'Enable automatic birthday emails.' },
  { key: 'birthday_email_time', value: '00:00', description: 'Birthday email run time (Africa/Lagos).' },
  { key: 'birthday_email_sender', value: '', description: 'Verified Resend sender email address.' },
  { key: 'directory_visibility', value: 'PUBLIC', description: 'Public directory visibility (PUBLIC or RESTRICTED).' },
  { key: 'allow_registration_requests', value: true, description: 'Allow public registration requests.' },
  { key: 'allow_update_requests', value: true, description: 'Allow public update requests.' },
  { key: 'birthday_email_subject', value: 'Happy Birthday, {{member_name}}!', description: 'Birthday email subject template.' },
  { key: 'birthday_email_template', value: '<p>Dear {{member_name}},</p><p>Happy Birthday from the {{organization_name}} family! We celebrate you today ({{birthday_date}}) and thank God for your life and service in the {{sub_unit}}.</p><p>May this new year bring you joy, strength, and grace.</p><p>With love,<br/>{{organization_name}}</p>', description: 'Birthday email HTML template.' },
  { key: 'admin_digest_enabled', value: false, description: 'Send optional admin birthday digest emails.' },
  { key: 'setup_completed', value: false, description: 'Whether initial setup has been completed.' },
];

async function main() {
  const { db } = await import('../src/db');
  const { subUnits, systemSettings } = await import('../src/db/schema');
  const { eq } = await import('drizzle-orm');

  console.log('Seeding sub-units...');
  for (const unit of DEFAULT_SUB_UNITS) {
    const existing = await db.select({ id: subUnits.id }).from(subUnits).where(eq(subUnits.slug, unit.slug)).limit(1);
    if (existing[0]) {
      console.log(`- Skipped existing sub-unit: ${unit.slug}`);
      continue;
    }
    await db.insert(subUnits).values({
      name: unit.name,
      slug: unit.slug,
      displayOrder: unit.displayOrder,
      isActive: true,
      description: null,
    });
    console.log(`- Created sub-unit: ${unit.name} (${unit.slug})`);
  }

  console.log('Seeding system settings...');
  for (const setting of DEFAULT_SETTINGS) {
    await db
      .insert(systemSettings)
      .values({ key: setting.key, value: setting.value as never, description: setting.description })
      .onConflictDoNothing({ target: systemSettings.key });
    console.log(`- Ensured setting: ${setting.key}`);
  }

  console.log('Seed complete.');
  console.log('NOTE: Sub-unit names are placeholders. Rename them during initial setup/admin configuration.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
