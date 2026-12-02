import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str } from '@/lib/tasks';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const t = db.tasks[params.id];
  if (!t) return NextResponse.json({ error: 'Задание не найдено.' }, { status: 404 });
  const b = await req.json();
  const company = str(b.company, 60);
  if (!company) return NextResponse.json({ error: 'Укажите компанию.' }, { status: 400 });
  if (!Object.values(db.companies).some(c => c.name.toLowerCase() === company.toLowerCase())) {
    const cid = rid(6);
    db.companies[cid] = { id: cid, name: company, createdBy: user.id, createdAt: now() };
  }
  t.company = company;
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true, company });
}
