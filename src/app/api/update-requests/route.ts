import { NextResponse } from 'next/server';
import { submitUpdateRequest } from '@/services/update-request.service';
import { checkRateLimit, rateLimitHeaders } from '@/lib/security/rate-limit';
import { getClientIpFromHeaders, hashIdentifier } from '@/lib/security/request';
import { getAllSettings } from '@/services/settings.service';

export async function POST(request: Request) {
  const settings = await getAllSettings();
  if (!settings.allow_update_requests) {
    return NextResponse.json({ ok: false, message: 'Update requests are currently disabled.' }, { status: 403 });
  }

  const ip = getClientIpFromHeaders(request.headers);
  const rl = await checkRateLimit({
    requestType: 'update_request_submit',
    identifierHash: hashIdentifier(ip),
    limit: 10,
    windowSeconds: 60 * 15,
    blockSeconds: 60 * 15,
  });
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, message: 'Too many requests. Please try again later.' }, { status: 429, headers: rateLimitHeaders(rl) });
  }

  const body = await request.json().catch(() => null);
  const result = await submitUpdateRequest(body);
  return NextResponse.json(result, {
    status: result.ok ? 201 : result.status,
    headers: rateLimitHeaders(rl),
  });
}
