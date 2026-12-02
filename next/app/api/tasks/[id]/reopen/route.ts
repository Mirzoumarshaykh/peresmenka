import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { addUpdate, touchTask } from '@/lib/tasks';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });
  if (t.status === 'open') return NextResponse.json({ ok: true });
  const text = 'Задание возвращено в работу';
  const { at } = addUpdate(db, t.id, user.id, 'reopen', text);
  touchTask(t, user.id, text, at);
  Object.assign(t, { status: 'open', closedBy: null, closedAt: null, checklist: null, assignee: user.id });
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
