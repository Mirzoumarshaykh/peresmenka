import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, hashSecret, checkSecret } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const b = await req.json();
  const u = db.users[user.id];
  if (!u) return NextResponse.json({ error: 'Пользователь не найден.' }, { status: 404 });
  if (!checkSecret(String(b.old || ''), u.pass)) {
    return NextResponse.json({ error: 'Неверный текущий пароль.' }, { status: 400 });
  }
  const pw = String(b.password || '');
  if (pw.length < 4) return NextResponse.json({ error: 'Пароль должен быть не короче 4 символов.' }, { status: 400 });
  u.pass = hashSecret(pw);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
