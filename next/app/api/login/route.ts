import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, findByLogin, checkSecret } from '@/lib/db';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  const body = await req.json() as { login?: string; password?: string };
  const user = findByLogin(body.login ?? '');
  if (!user || user.active === false || !user.pass || !checkSecret(String(body.password ?? ''), user.pass)) {
    return NextResponse.json({ error: 'Неверный логин или пароль.' }, { status: 401 });
  }

  const db = readDb();
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions[token] = { userId: user.id, createdAt: Date.now() };
  writeDb(db);

  const SESSION_TTL = 60 * 864e5;
  const res = NextResponse.json({ ok: true });
  res.cookies.set('ps_session', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: Math.floor(SESSION_TTL / 1000),
  });
  return res;
}
