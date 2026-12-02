import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str } from '@/lib/tasks';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; uid: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });

  const db = readDb();
  const upd = (db.updates as Record<string, { taskId: string }>)[params.uid];
  if (!upd || upd.taskId !== params.id) return NextResponse.json({ error: 'Запись не найдена.' }, { status: 404 });

  delete (db.updates as Record<string, unknown>)[params.uid];
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; uid: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });

  const db = readDb();
  const upd = (db.updates as Record<string, { taskId: string; text: string }>)[params.uid];
  if (!upd || upd.taskId !== params.id) return NextResponse.json({ error: 'Запись не найдена.' }, { status: 404 });

  const b = await req.json();
  upd.text = str(b.text, 2000);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
