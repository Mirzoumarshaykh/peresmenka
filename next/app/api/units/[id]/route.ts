import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const db = readDb();
  const unit = db.units[id];
  if (!unit) return NextResponse.json({ error: 'Unit not found' }, { status: 404 });

  const body = await req.json() as Record<string, unknown>;

  // Allow patching status and driver for now; full field list in next stage
  if (body.status === 'active' || body.status === 'inactive') {
    unit.status = body.status;
  }
  if (typeof body.driver === 'string') {
    unit.driver = body.driver || null;
  }

  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true, unit });
}
