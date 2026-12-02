import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner' && !user.perms?.config) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { extendedTaskForm } = await req.json();
  const db = readDb();
  db.config.extendedTaskForm = !!extendedTaskForm;
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
