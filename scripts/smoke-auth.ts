import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  const { hashPassword, verifyPassword } = await import('../src/lib/auth/password');
  const hash = await hashPassword('TestPassword123!');
  const ok = await verifyPassword('TestPassword123!', hash);
  const bad = await verifyPassword('wrong', hash);
  console.log(JSON.stringify({ hashPrefix: hash.slice(0, 10), ok, bad }));
}
main().catch((e)=>{ console.error(e); process.exit(1); });
