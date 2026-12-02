import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str, addUpdate, touchTask } from '@/lib/tasks';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = readDb();
  const b = await req.json();
  const me = user.id;
  const to = b.to || null;
  if (to && (to === me || !db.users[to] || db.users[to].active === false)) {
    return NextResponse.json({ error: 'Выберите, кому передаёте смену.' }, { status: 400 });
  }

  const texts: Record<string, string> = {};
  for (const it of Array.isArray(b.items) ? b.items : []) {
    const text = str(it?.text, 2000);
    if (text && db.tasks[it.taskId] && db.tasks[it.taskId].status === 'open') texts[it.taskId] = text;
  }

  const at = now();
  const items: Array<{ taskId: string; title: string; text: string }> = [];
  for (const t of Object.values(db.tasks)) {
    if (t.status !== 'open') continue;
    const text = texts[t.id];
    const isMine = t.assignee === me;
    if (!text && !isMine) continue;
    if (text) { addUpdate(db, t.id, me, 'handover', text); touchTask(t, me, text, at); }
    if (isMine && to) t.assignee = to;
    items.push({ taskId: t.id, title: t.title, text: text || t.lastUpdateText || '' });
  }

  const id = rid(9);
  (db.handovers as Record<string, unknown>)[id] = { id, by: me, at, to, note: str(b.note, 3000), items };
  delete (db.shifts as Record<string, unknown>)[me];
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
