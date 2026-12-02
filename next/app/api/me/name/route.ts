import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str } from '@/lib/tasks';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const u = db.users[user.id];
  if (!u) return NextResponse.json({ error: 'Пользователь не найден.' }, { status: 404 });
  const b = await req.json();
  const name = str(b.name, 40);
  if (!name) return NextResponse.json({ error: 'Имя не может быть пустым.' }, { status: 400 });
  u.name = name;
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
