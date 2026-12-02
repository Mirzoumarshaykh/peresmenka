import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import path from 'path';
import fs from 'fs';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), '..', 'data');

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await req.json();
  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 4000) : '';
  const images: string[] = Array.isArray(b.images) ? b.images.slice(0, 6) : [];

  if (!text && !images.length) {
    return NextResponse.json({ error: 'Напиши предложение или приложи фото.' }, { status: 400 });
  }

  // Suggestions go to Telegram only (same as original — not stored in DB)
  try {
    const tgPath = path.join(DATA_DIR, 'tg.json');
    const cfg = JSON.parse(fs.readFileSync(tgPath, 'utf8'));
    if (cfg.token && cfg.chatId) {
      const caption = `💡 Предложение от ${user.name}:\n${text}`;
      await fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: cfg.chatId, text: caption.slice(0, 4096) }),
      });
    }
  } catch { /* Telegram optional */ }

  return NextResponse.json({ ok: true });
}
