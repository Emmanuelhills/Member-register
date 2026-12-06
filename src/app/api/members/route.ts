import { NextResponse } from 'next/server';
import { listPublicMembers } from '@/services/member.service';
import { getAllSettings } from '@/services/settings.service';

export async function GET(request: Request) {
  const settings = await getAllSettings();
  const { searchParams } = new URL(request.url);

  if (settings.directory_visibility === 'RESTRICTED') {
    return NextResponse.json({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 1, restricted: true });
  }

  const q = searchParams.get('q') || undefined;
  const subUnitId = searchParams.get('subUnitId') || undefined;
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '20');

  const data = await listPublicMembers({ q, subUnitId, page, pageSize });
  return NextResponse.json({ ...data, restricted: false });
}
