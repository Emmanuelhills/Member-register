import { NextResponse } from 'next/server';
import { listActiveSubUnits } from '@/services/subunit.service';

export async function GET() {
  const items = await listActiveSubUnits();
  return NextResponse.json({ items });
}
