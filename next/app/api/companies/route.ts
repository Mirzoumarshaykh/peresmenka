import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str } from '@/lib/tasks';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner' && !user.perms?.companies) {
    return NextResponse.json({ error: 'Нет прав на создание компании.' }, { status: 403 });
  }
  const db = readDb();
  const b = await req.json();
  const name = str(b.name, 60);
  if (!name) return NextResponse.json({ error: 'Введите название компании.' }, { status: 400 });
  if (Object.values(db.companies).some(c => c.name.toLowerCase() === name.toLowerCase())) {
    return NextResponse.json({ error: 'Такая компания уже есть.' }, { status: 400 });
  }
  const id = rid(6);
  db.companies[id] = { id, name, createdBy: user.id, createdAt: now() };
  db.rev++;
  writeDb(db);
  return NextResponse.json({ id });
}
