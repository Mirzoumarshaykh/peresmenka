import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str, addUpdate, touchTask } from '@/lib/tasks';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = readDb();
  if (!db.tasks[params.id]) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });

  const updates = Object.values(db.updates as Record<string, { taskId: string; at: number }>)
    .filter(u => u.taskId === params.id)
    .sort((a, b) => b.at - a.at);

  return NextResponse.json({ updates });
}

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
  const images = Array.isArray(b.images) ? b.images.filter(Boolean) : [];
  if (!text && !images.length) return NextResponse.json({ error: 'Напишите текст или прикрепите фото.' }, { status: 400 });

  const { at } = addUpdate(db, t.id, user.id, 'update', text, images);
  touchTask(t, user.id, text || '📷 фото', at);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
