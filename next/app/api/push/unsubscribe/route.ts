import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const ep = typeof b.endpoint === 'string' ? b.endpoint : null;

  const db = readDb();
  if (ep && db.pushSubs?.[user.id]) {
    db.pushSubs[user.id] = (db.pushSubs[user.id] as Array<{ endpoint: string }>)
      .filter(s => s.endpoint !== ep);
    db.rev++;
    writeDb(db);
  }
  return NextResponse.json({ ok: true });
}
