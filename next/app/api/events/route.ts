import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => {
        if (!closed) {
          try { controller.enqueue(encoder.encode(`data: ${data}\n\n`)); } catch { closed = true; }
        }
      };

      let lastRev = readDb().rev;
      send(JSON.stringify({ rev: lastRev }));

      const iv = setInterval(() => {
        if (closed) { clearInterval(iv); return; }
        try {
          const db = readDb();
          if (db.rev !== lastRev) { lastRev = db.rev; send(JSON.stringify({ rev: lastRev })); }
          else { send(JSON.stringify({ ping: 1 })); }
        } catch {
          clearInterval(iv);
          closed = true;
          try { controller.close(); } catch {}
        }
      }, 5000);
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
