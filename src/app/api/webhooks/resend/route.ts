import { NextResponse } from 'next/server';
import { db } from '@/db';
import { birthdayEmailLogs, emailEvents } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { verifySvixSignature } from '@/lib/security/webhook-signature';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ ok: false, message: 'Webhook secret not configured.' }, { status: 503 });
  }

  const payload = await request.text();
  const headers = {
    id: request.headers.get('svix-id') ?? '',
    timestamp: request.headers.get('svix-timestamp') ?? '',
    signature: request.headers.get('svix-signature') ?? '',
  };
  if (!headers.id || !headers.timestamp || !headers.signature) {
    return NextResponse.json({ ok: false, message: 'Missing webhook headers.' }, { status: 400 });
  }

  // basic replay window (5 min)
  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return NextResponse.json({ ok: false, message: 'Stale webhook timestamp.' }, { status: 400 });
  }

  if (!verifySvixSignature(secret, payload, headers)) {
    return NextResponse.json({ ok: false, message: 'Invalid signature.' }, { status: 400 });
  }

  let event: unknown;
  try { event = JSON.parse(payload); } catch { return NextResponse.json({ ok: false, message: 'Invalid JSON.' }, { status: 400 }); }

  try {
    const type = String((event as { type?: unknown })?.type ?? 'unknown');
    const resendEmailId = String((event as { data?: { email_id?: unknown; id?: unknown } })?.data?.email_id ?? (event as { data?: { id?: unknown } })?.data?.id ?? '') || null;
    const providerEventId = headers.id;

    await db.insert(emailEvents).values({
      providerEventId,
      resendEmailId,
      eventType: type,
      eventPayload: event as Record<string, unknown>,
      occurredAt: (event as { created_at?: string })?.created_at ? new Date(String((event as { created_at?: string }).created_at)) : new Date(),
    }).onConflictDoNothing();

    if (resendEmailId) {
      if (type === 'email.delivered') {
        await db.update(birthdayEmailLogs).set({ status: 'SENT', sentAt: new Date(), updatedAt: new Date(), errorMessage: null }).where(eq(birthdayEmailLogs.resendEmailId, resendEmailId));
      } else if (type === 'email.bounced' || type === 'email.complained' || type === 'email.failed') {
        await db.update(birthdayEmailLogs).set({ status: 'FAILED', errorMessage: type, updatedAt: new Date() }).where(eq(birthdayEmailLogs.resendEmailId, resendEmailId));
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Resend webhook handler error', err);
    return NextResponse.json({ ok: false, message: 'Webhook processing failed.' }, { status: 500 });
  }
}
