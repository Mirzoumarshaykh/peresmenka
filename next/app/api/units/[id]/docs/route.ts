import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { rid, str } from '@/lib/tasks';
import fs from 'fs';
import path from 'path';

const UPLOADS = path.join(process.cwd(), '..', 'public', 'uploads');

function saveDataUrlDoc(dataUrl: string): string | null {
  const m = /^data:(image\/(png|jpe?g|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const ext = m[1] === 'application/pdf' ? 'pdf' : (m[2] === 'jpeg' ? 'jpg' : m[2]);
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > 25 * 1024 * 1024) return null;
  fs.mkdirSync(UPLOADS, { recursive: true });
  const name = rid(12) + '.' + ext;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  return '/uploads/' + name;
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = readDb();
  const u = db.units[params.id];
  if (!u) return NextResponse.json({ error: 'Юнит не найден.' }, { status: 404 });
  const b = await req.json();
  const url = saveDataUrlDoc(b.data || '');
  if (!url) return NextResponse.json({ error: 'Нужен PDF или изображение до 25 МБ.' }, { status: 400 });
  const name = str(b.name, 120) || ('Документ.' + url.split('.').pop());
  const cat = b.cat === 'photo' ? 'photo' : 'doc';
  if (!Array.isArray(u.docs)) u.docs = [];
  (u.docs as unknown as Array<{ name: string; url: string; cat: string }>).push({ name, url, cat });
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true, url });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const u = db.units[params.id];
  if (!u) return NextResponse.json({ error: 'Юнит не найден.' }, { status: 404 });
  const b = await req.json();
  const url = str(b.url, 300);
  if (Array.isArray(u.docs)) {
    (u as unknown as { docs: Array<{ url?: string }> }).docs =
      (u.docs as unknown as Array<{ url?: string }>).filter(d => d.url !== url);
  }
  try {
    if (url.startsWith('/uploads/')) {
      const fp = path.normalize(path.join(UPLOADS, path.basename(url)));
      fs.unlinkSync(fp);
    }
  } catch {}
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
