import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { str } from '@/lib/tasks';

const PERM_KEYS = ['units', 'unitDelete', 'companies', 'schedule', 'config'] as const;

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'owner') return NextResponse.json({ error: 'Только менеджер.' }, { status: 403 });
  const db = readDb();
  const u = db.users[params.id];
  if (!u) return NextResponse.json({ error: 'Сотрудник не найден.' }, { status: 404 });
  const b = await req.json();
  if ('name' in b) { const v = str(b.name, 40); if (!v) return NextResponse.json({ error: 'Имя не может быть пустым.' }, { status: 400 }); u.name = v; }
  if ('label' in b) u.label = str(b.label, 40);
  if ('color' in b && /^#[0-9a-f]{6}$/i.test(b.color)) u.color = b.color;
  if ('active' in b) {
    if (u.role === 'owner') return NextResponse.json({ error: 'Менеджера отключить нельзя.' }, { status: 400 });
    u.active = !!b.active;
    if (!u.active) {
      for (const [k, s] of Object.entries(db.sessions as Record<string, { userId: string }>)) {
        if (s.userId === u.id) delete (db.sessions as Record<string, unknown>)[k];
      }
    }
  }
  if ('perms' in b && b.perms && typeof b.perms === 'object') {
    if (u.role === 'owner') return NextResponse.json({ error: 'У менеджера и так полный доступ.' }, { status: 400 });
    u.perms = u.perms || {};
    for (const k of PERM_KEYS) u.perms[k] = !!b.perms[k];
  }
  db.rev++;
  writeDb(db);
  return NextResponse.json({ ok: true });
}
