import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { cookies } from 'next/headers';

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    const store = await cookies();
    const token = store.get('ps_session')?.value;
    if (token) {
      const db = readDb();
      delete db.sessions[token];
      writeDb(db);
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set('ps_session', '', { maxAge: 0, path: '/' });
  return res;
}
