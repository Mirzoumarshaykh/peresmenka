import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

function rid() { return Math.random().toString(36).slice(2, 10); }

export async function POST(
  req: NextRequest,
  { params }: { params: { game: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const points = Number(b.points) || 0;
  const timeMs = Number(b.timeMs) || 0;
  const mode = typeof b.mode === 'string' ? b.mode.slice(0, 20) : '';

  const db = readDb();
  if (!db.games) db.games = {};
  const id = rid();
  (db.games as Record<string, unknown>)[id] = {
    id, game: params.game, userId: user.id, points, timeMs, mode, at: Date.now(),
  };
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
