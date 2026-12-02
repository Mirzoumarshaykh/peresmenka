import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str, addUpdate } from '@/lib/tasks';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = readDb();
  const b = await req.json();

  const title = str(b.title, 140);
  if (!title) return NextResponse.json({ error: 'Название задания обязательно.' }, { status: 400 });
  const company = str(b.company, 60);
  if (!company) return NextResponse.json({ error: 'Укажите компанию.' }, { status: 400 });

  if (!Object.values(db.companies).some(c => c.name.toLowerCase() === company.toLowerCase())) {
    const cid = rid(6);
    db.companies[cid] = { id: cid, name: company, createdBy: user.id, createdAt: now() };
  }

  const first = str(b.first, 2000);
  const id = rid(9);
  const t0 = now();
  const num = (db.taskSeq = (db.taskSeq || 0) + 1);

  db.tasks[id] = {
    id, num, title, company,
    type: str(b.type, 40), truck: str(b.truck, 30), trailer: str(b.trailer, 30),
    driver: str(b.driver, 60), location: str(b.location, 120),
    urgent: !!b.urgent, monthly: !!b.monthly, pti: !!b.pti,
    status: 'open', createdBy: user.id, createdAt: t0,
    assignee: user.id,
    lastUpdateAt: first ? t0 : null,
    lastUpdateBy: first ? user.id : null,
    lastUpdateText: first || null,
    closedBy: null, closedAt: null, checklist: null,
  };

  addUpdate(db, id, user.id, 'create', first || 'Задание создано', b.images);
  db.rev++;
  writeDb(db);
  return NextResponse.json({ id });
}
