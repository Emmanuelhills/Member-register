import { NextResponse } from 'next/server';
import { runBirthdayEmailJob } from '@/services/birthday-email.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get('authorization') || '';
  return auth === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await runBirthdayEmailJob();
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error('Birthday cron error', err);
    return NextResponse.json({ ok: false, message: 'Birthday job failed.' }, { status: 500 });
  }
}
