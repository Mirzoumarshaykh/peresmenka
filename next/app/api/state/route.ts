import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = readDb();
  const isOwner = user.role === 'owner';
  const from = Date.now() - 31 * 864e5;
  const tasks = Object.values(db.tasks);

  const pubUser = (u: (typeof db.users)[string]) => ({
    id: u.id,
    name: u.name,
    login: u.login,
    role: u.role,
    label: u.label,
    color: u.color,
    avatar: u.avatar ?? null,
    active: u.active,
    ...(isOwner ? { perms: u.perms } : {}),
  });

  // VAPID public key (never send private)
  let vapidKey = '';
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { join } = require('path') as typeof import('path');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readFileSync } = require('fs') as typeof import('fs');
    const DATA_DIR = process.env.DATA_DIR
      ? join(process.env.DATA_DIR)
      : join(process.cwd(), '..', 'data');
    const vp = JSON.parse(readFileSync(join(DATA_DIR, 'vapid.json'), 'utf8')) as { publicKey?: string };
    vapidKey = vp.publicKey ?? '';
  } catch { /* VAPID optional */ }

  const userNotifs = Object.values(db.notifs ?? {})
    .filter((n) => (n as { userId: string }).userId === user.id)
    .sort((a, b) => (b as { at: number }).at - (a as { at: number }).at)
    .slice(0, 50);

  const games = Object.values(db.games ?? {});

  // Include done tasks up to ~13 months back for score/year view
  const doneFrom = Date.now() - 400 * 864e5;

  return NextResponse.json({
    rev: db.rev,
    me: pubUser(user),
    users: Object.values(db.users).map(pubUser),
    open: tasks.filter(t => t.status === 'open'),
    done: tasks.filter(t => t.status === 'done' && t.closedAt != null && t.closedAt >= doneFrom),
    companies: Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    units: Object.values(db.units ?? {}),
    checklist: db.config.checklist,
    schedule: db.config.schedule,
    extendedTaskForm: db.config.extendedTaskForm ?? false,
    shifts: db.shifts ?? {},
    handovers: Object.values(db.handovers ?? {}).sort((a, b) => (b as {at:number}).at - (a as {at:number}).at).slice(0, 30),
    notifs: userNotifs,
    vapidKey,
    games,
  });
}
