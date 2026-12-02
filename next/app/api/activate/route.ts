import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, checkSecret, hashSecret } from '@/lib/db';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), '..', 'data');

export async function POST(req: NextRequest) {
  const db = readDb();
  const owner = Object.values(db.users).find(u => u.role === 'owner');
  if (!owner) return NextResponse.json({ error: 'Owner не найден.' }, { status: 400 });
  if (owner.pass) return NextResponse.json({ error: 'Уже активировано.' }, { status: 400 });

  const b = await req.json() as { login?: string; code?: string; password?: string };
  const code = String(b.code ?? '').trim();
  const password = String(b.password ?? '');
  const loginVal = String(b.login ?? '').toLowerCase().trim();

  if (password.length < 4) return NextResponse.json({ error: 'Пароль не короче 4 символов.' }, { status: 400 });

  const codeFile = path.join(DATA_DIR, 'owner-code.txt');
  let storedCode = '';
  try { storedCode = fs.readFileSync(codeFile, 'utf8').trim(); } catch { /* ok */ }

  const plainMatch = storedCode && code === storedCode;
  const hashMatch = !plainMatch && checkSecret(code, owner.invite);
  if (!plainMatch && !hashMatch) {
    return NextResponse.json({ error: 'Неверный код.' }, { status: 401 });
  }

  owner.login = loginVal || owner.login;
  owner.pass = hashSecret(password);
  owner.invite = null;
  db.rev++;
  writeDb(db);

  try { if (storedCode) fs.unlinkSync(codeFile); } catch { /* ok */ }

  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions[token] = { userId: owner.id, createdAt: Date.now() };
  writeDb(db);

  const SESSION_TTL = 60 * 864e5;
  const res = NextResponse.json({ ok: true });
  res.cookies.set('ps_session', token, {
    httpOnly: true, secure: true, sameSite: 'none', path: '/',
    maxAge: Math.floor(SESSION_TTL / 1000),
  });
  return res;
}
