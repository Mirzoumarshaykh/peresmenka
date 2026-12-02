import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { rid } from '@/lib/tasks';
import fs from 'fs';
import path from 'path';

const UPLOADS = path.join(process.cwd(), '..', 'public', 'uploads');

function saveDataUrlImage(dataUrl: string): string | null {
  const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) return null;
  fs.mkdirSync(UPLOADS, { recursive: true });
  const name = rid(10) + '.' + ext;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  return '/uploads/' + name;
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json();
  const url = saveDataUrlImage(b?.data || '');
  if (!url) return NextResponse.json({ error: 'Не изображение или больше 6 МБ.' }, { status: 400 });
  return NextResponse.json({ url });
}
