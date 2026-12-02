import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { addUpdate, touchTask } from '@/lib/tasks';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });
  if (t.status !== 'open') return NextResponse.json({ error: 'Задание уже закрыто.' }, { status: 400 });

  const b = await req.json();
  const to = b.to || null;
  if (to && !(db.users[to] && db.users[to].active !== false)) {
    return NextResponse.json({ error: 'Такого сотрудника нет.' }, { status: 400 });
  }

  t.assignee = to;
  const text = to ? db.users[to].name + ' — теперь ответственный' : 'Задание в общей очереди';
  const { at } = addUpdate(db, t.id, user.id, 'assign', text);
  touchTask(t, user.id, text, at);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
