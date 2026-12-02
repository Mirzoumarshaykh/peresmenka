import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str } from '@/lib/tasks';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner' && !user.perms?.companies) {
    return NextResponse.json({ error: 'Нет прав.' }, { status: 403 });
  }
  const db = readDb();
  const c = db.companies[params.id];
  if (!c) return NextResponse.json({ error: 'Компания не найдена.' }, { status: 404 });
  const b = await req.json();
  if (b.name != null) {
    const name = str(b.name, 80);
    if (!name) return NextResponse.json({ error: 'Введите название.' }, { status: 400 });
    if (Object.values(db.companies).some(x => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) {
      return NextResponse.json({ error: 'Такая компания уже есть.' }, { status: 400 });
    }
    c.name = name;
  }
  if (b.address != null) c.address = str(b.address, 200);
  if (b.usdot != null) c.usdot = str(b.usdot, 40);
  if (b.mc != null) c.mc = str(b.mc, 40);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const cid = params.id;
  delete db.companies[cid];
  for (const u of Object.values(db.units)) if (u.companyId === cid) delete db.units[u.id];
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
