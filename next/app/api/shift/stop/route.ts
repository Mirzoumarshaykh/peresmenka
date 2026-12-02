import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  if (!db.shifts) db.shifts = {};
  delete (db.shifts as Record<string, unknown>)[user.id];
  db.rev = (db.rev || 0) + 1;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
