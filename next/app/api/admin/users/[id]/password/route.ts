import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, hashSecret } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const u = db.users[params.id];
  if (!u) return NextResponse.json({ error: 'Сотрудник не найден.' }, { status: 404 });
  const b = await req.json();
  const pw = typeof b.password === 'string' ? b.password : '';
  if (pw.length < 4) return NextResponse.json({ error: 'Пароль должен быть не короче 4 символов.' }, { status: 400 });
  u.pass = hashSecret(pw);
  u.invite = null;
  for (const [k, s] of Object.entries(db.sessions as Record<string, { userId: string }>)) {
    if (s.userId === u.id && u.id !== user.id) delete (db.sessions as Record<string, unknown>)[k];
  }
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
