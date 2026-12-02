import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { addUpdate, touchTask } from '@/lib/tasks';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });
  if (t.status !== 'open') return NextResponse.json({ error: 'Задание закрыто.' }, { status: 400 });
  const b = await req.json();
  const urgent = !!b.urgent;
  if (t.urgent === urgent) return NextResponse.json({ ok: true });
  t.urgent = urgent;
  const text = urgent ? 'Помечено как срочное' : 'Срочность снята';
  const { at } = addUpdate(db, t.id, user.id, 'urgent', text);
  touchTask(t, user.id, text, at);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
