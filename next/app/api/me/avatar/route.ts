import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const url = typeof b.url === 'string' ? b.url.trim().slice(0, 500) : null;

  const db = readDb();
  db.users[user.id].avatar = url || null;
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
