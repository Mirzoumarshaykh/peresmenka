import { NextRequest, NextResponse } from 'next/server';
import { readDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: { game: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const mode = url.searchParams.get('mode') || '';

  const db = readDb();
  type GR = { game: string; userId: string; points: number; timeMs: number; mode: string; at: number };
  const all = Object.values(db.games || {}) as GR[];
  const filtered = all.filter(r => r.game === params.game && (!mode || r.mode === mode));

  const best: Record<string, { points: number; timeMs: number }> = {};
  for (const r of filtered) {
    const cur = best[r.userId];
    if (!cur || r.points > cur.points || (r.points === cur.points && r.timeMs < cur.timeMs)) {
      best[r.userId] = { points: r.points, timeMs: r.timeMs };
    }
  }

  const dbUsers = db.users;
  const leaders = Object.entries(best)
    .map(([uid, s]) => ({ userId: uid, name: dbUsers[uid]?.name || '—', ...s }))
    .sort((a, b) => b.points - a.points || a.timeMs - b.timeMs)
    .slice(0, 10);

  return NextResponse.json({ leaders });
}
