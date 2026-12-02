import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner' && !user.perms?.config) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { checklist } = await req.json();
  if (!Array.isArray(checklist)) return NextResponse.json({ error: 'Invalid' }, { status: 400 });

  const db = readDb();
  db.config.checklist = checklist.map((it: { id?: string; label: string }) => ({
    id: it.id || Math.random().toString(36).slice(2),
    label: String(it.label || '').slice(0, 200),
  })).filter(it => it.label);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
