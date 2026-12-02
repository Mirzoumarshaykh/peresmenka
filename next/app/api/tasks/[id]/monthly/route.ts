import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });
  if (t.status !== 'open') return NextResponse.json({ error: 'Задание закрыто.' }, { status: 400 });
  const b = await req.json();
  const monthly = !!b.monthly;
  if (!!t.monthly === monthly) return NextResponse.json({ ok: true });
  t.monthly = monthly;
  if (monthly) { t.urgent = false; t.pti = false; }
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
