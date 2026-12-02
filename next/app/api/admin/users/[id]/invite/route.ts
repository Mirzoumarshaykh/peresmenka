import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, hashSecret } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { now } from '@/lib/tasks';
import crypto from 'crypto';

const INVITE_TTL = 7 * 864e5;

function makeCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < bytes.length; i++) c += abc[bytes[i] % abc.length];
  return c.slice(0, 4) + '-' + c.slice(4);
}
const normCode = (c: string) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const u = db.users[params.id];
  if (!u) return NextResponse.json({ error: 'Сотрудник не найден.' }, { status: 404 });
  const code = makeCode();
  u.invite = Object.assign(hashSecret(normCode(code)), { expires: now() + INVITE_TTL });
  db.rev++;
  writeDb(db);
  return NextResponse.json({ code, login: u.login, expires: u.invite.expires });
}
