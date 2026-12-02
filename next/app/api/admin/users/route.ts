import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, hashSecret, findByLogin } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str } from '@/lib/tasks';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const b = await req.json();
  const login = str(b.login, 32).toLowerCase();
  const name = str(b.name, 40);
  if (!name) return NextResponse.json({ error: 'Введите имя.' }, { status: 400 });
  if (!/^[a-z0-9._-]{2,32}$/.test(login)) {
    return NextResponse.json({ error: 'Логин: латиница, цифры, точка, дефис; от 2 символов.' }, { status: 400 });
  }
  if (findByLogin(login)) return NextResponse.json({ error: 'Такой логин уже занят.' }, { status: 400 });
  const pw = typeof b.password === 'string' ? b.password : '';
  if (pw && pw.length < 4) return NextResponse.json({ error: 'Пароль должен быть не короче 4 символов.' }, { status: 400 });
  const id = 'u-' + rid(6);
  const color = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#8fb9e0';
  db.users[id] = { id, login, aliases: [], name, role: 'staff', label: str(b.label, 40), color,
    active: true, createdAt: now(), pass: pw ? hashSecret(pw) : null, invite: null };
  db.rev++;
  writeDb(db);
  return NextResponse.json({ id });
}
