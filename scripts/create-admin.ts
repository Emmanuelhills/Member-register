import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  const { db } = await import('../src/db');
  const { admins } = await import('../src/db/schema');
  const { eq } = await import('drizzle-orm');
  const { hashPassword } = await import('../src/lib/auth/password');
  const { normalizeEmail } = await import('../src/lib/security/mask');

  const email = process.env.INITIAL_SUPER_ADMIN_EMAIL?.trim();
  const password = process.env.INITIAL_SUPER_ADMIN_PASSWORD;
  const fullName = process.env.INITIAL_SUPER_ADMIN_NAME?.trim() || 'Super Administrator';

  if (!email || !password) {
    console.error('Missing INITIAL_SUPER_ADMIN_EMAIL or INITIAL_SUPER_ADMIN_PASSWORD in environment.');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('INITIAL_SUPER_ADMIN_PASSWORD must be at least 12 characters.');
    process.exit(1);
  }

  const emailNormalized = normalizeEmail(email);
  if (!emailNormalized) {
    console.error('Invalid email.');
    process.exit(1);
  }

  const existing = await db.select({ id: admins.id }).from(admins).where(eq(admins.emailNormalized, emailNormalized)).limit(1);
  if (existing[0]) {
    console.log('Admin already exists for this email. No changes made.');
    return;
  }

  const passwordHash = await hashPassword(password);
  await db.insert(admins).values({
    fullName,
    email,
    emailNormalized,
    passwordHash,
    role: 'SUPER_ADMIN',
    isActive: true,
  });

  console.log(`Super Admin created: ${emailNormalized}`);
}

main().catch((err) => {
  console.error('Failed to create admin:', err);
  process.exit(1);
});
