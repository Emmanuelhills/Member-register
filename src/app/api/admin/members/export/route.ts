import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/guards';
import { db } from '@/db';
import { members, subUnits } from '@/db/schema';
import { asc, eq } from 'drizzle-orm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function csvEscape(v: unknown) {
  const s = v == null ? '' : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET() {
  await requireAdmin();
  const rows = await db
    .select({
      fullName: members.fullName,
      phoneNumber: members.phoneNumber,
      email: members.email,
      subUnit: subUnits.name,
      birthDay: members.birthDay,
      birthMonth: members.birthMonth,
      isActive: members.isActive,
      birthdayEmailEnabled: members.birthdayEmailEnabled,
      createdAt: members.createdAt,
      updatedAt: members.updatedAt,
    })
    .from(members)
    .innerJoin(subUnits, eq(members.subUnitId, subUnits.id))
    .orderBy(asc(members.fullName));

  const header = ['Full Name','Phone Number','Email','Sub Unit','Birth Day','Birth Month','Active','Birthday Email Enabled','Created At','Updated At'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([r.fullName, r.phoneNumber, r.email ?? '', r.subUnit, r.birthDay, r.birthMonth, r.isActive ? 'yes' : 'no', r.birthdayEmailEnabled ? 'yes' : 'no', r.createdAt.toISOString(), r.updatedAt.toISOString()].map(csvEscape).join(','));
  }
  const csv = '\uFEFF' + lines.join('\n');
  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="members-export-${new Date().toISOString().slice(0,10)}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
