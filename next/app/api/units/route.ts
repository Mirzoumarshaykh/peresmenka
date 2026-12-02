import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, now, str } from '@/lib/tasks';

const UNIT_INFO_KEYS = ['vin','make','year','fuelType','state','country','grossWeight','axles','unladenWeight','color','inService','plate','purchaseType','equipProvider','ifta','fuelCards','tolls','eld','tablets','cameras','other','iftaSticker','hutSticker','notes','annInsp','curMileage','nextOil','nextDue','lastPmDate','lastPmMileage','trailerAnn','pti','oilLast','oilCur'];

function pickInfo(src: Record<string, unknown>) {
  const out: Record<string, string> = {};
  if (!src || typeof src !== 'object') return out;
  for (const k of UNIT_INFO_KEYS) {
    if (src[k] != null) out[k] = str(src[k], k === 'notes' ? 2000 : 120);
  }
  return out;
}

function classifyOwnership(number: string) {
  const n = String(number || '');
  if (/\bl\s*\/\s*o\b/i.test(n) || /lease/i.test(n)) return 'rent';
  if (/\bo\s*\/\s*o\b/i.test(n) || /owner[-\s]?operator/i.test(n)) return 'own';
  return 'comp';
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const b = await req.json();
  const companyId = str(b.companyId, 20);
  if (!db.companies[companyId]) return NextResponse.json({ error: 'Компания не найдена.' }, { status: 400 });
  const kind = b.kind === 'trailer' ? 'trailer' : 'truck';
  const number = str(b.number, 40);
  if (!number) return NextResponse.json({ error: 'Укажите номер юнита.' }, { status: 400 });
  const status = b.status === 'inactive' ? 'inactive' : 'active';
  const ownership = (['own','rent','comp'] as const).includes(b.ownership) ? b.ownership : classifyOwnership(number);
  const driver = str(b.driver, 80);
  const docs = Array.isArray(b.docs)
    ? b.docs.map((d: { name?: string }) => ({ name: str(d?.name, 120) })).filter((d: { name: string }) => d.name).slice(0, 50)
    : [];
  const info = typeof b.info === 'object' && b.info ? pickInfo(b.info) : {};
  const id = rid(8);
  db.units[id] = { id, companyId, kind, number, ownership, driver, status, info, docs, createdBy: user.id, createdAt: now() };
  db.rev++;
  writeDb(db);
  return NextResponse.json({ id });
}
