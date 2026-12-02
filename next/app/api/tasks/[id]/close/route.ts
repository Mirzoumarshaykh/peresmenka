import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str, addUpdate, touchTask } from '@/lib/tasks';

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
  const text = str(b.text, 2000);
  if (!text) return NextResponse.json({ error: 'Напишите финальный апдейт.' }, { status: 400 });

  const answers = b.answers || {};
  const checklist: Record<string, { label: string; answer: string }> = {};
  for (const item of db.config.checklist) {
    const a = answers[item.id];
    if (a !== 'done' && a !== 'na') {
      return NextResponse.json({ error: `Ответьте на напоминание: «${item.label}»` }, { status: 400 });
    }
    checklist[item.id] = { label: item.label, answer: a };
  }

  const { at } = addUpdate(db, t.id, user.id, 'close', text);
  touchTask(t, user.id, text, at);
  Object.assign(t, { status: 'done', closedBy: user.id, closedAt: at, checklist });
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
