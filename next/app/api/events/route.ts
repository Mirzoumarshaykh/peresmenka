import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

// Simple polling endpoint — returns current rev. TODO: upgrade to SSE ReadableStream
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ rev: db.rev });
}
