import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const sub = b.subscription;
  if (!sub || !sub.endpoint) return NextResponse.json({ error: 'Нет подписки.' }, { status: 400 });

  const db = readDb();
  if (!db.pushSubs) db.pushSubs = {};
  const arr = (db.pushSubs[user.id] || (db.pushSubs[user.id] = [])) as Array<{ endpoint: string }>;
  if (!arr.some(s => s.endpoint === sub.endpoint)) {
    arr.push(sub);
    db.rev++;
    writeDb(db);
  }
  return NextResponse.json({ ok: true });
}
