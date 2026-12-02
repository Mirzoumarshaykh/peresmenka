import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });

  if (t.createdBy !== user.id && user.role !== 'owner') {
    return NextResponse.json({ error: 'Удалить может только создатель или менеджер.' }, { status: 403 });
  }

  delete db.tasks[t.id];
  for (const [k, u] of Object.entries(db.updates as Record<string, { taskId: string }>)) {
    if (u.taskId === t.id) delete (db.updates as Record<string, unknown>)[k];
  }
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
