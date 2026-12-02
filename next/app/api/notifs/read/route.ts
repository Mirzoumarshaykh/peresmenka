import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  for (const n of Object.values(db.notifs)) {
    if (n.userId === user.id) n.read = true;
  }
  writeDb(db);
  return NextResponse.json({ ok: true });
}
