import { getSessionUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import ShiftClient from './ShiftClient';
import { readDb } from '@/lib/db';

export default async function ShiftPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  const shifts = db.shifts ?? {};
  const myShift = (shifts as Record<string, { start: number; manual?: boolean }>)[user.id];
  const onShift = !!myShift;

  const users = Object.values(db.users)
    .filter(u => u.active && u.id !== user.id)
    .map(u => ({ id: u.id, name: u.name, color: u.color }));

  const checklist = db.config.checklist ?? [];
  const handovers = Object.values(db.handovers ?? {})
    .sort((a, b) => b.at - a.at)
    .slice(0, 20)
    .map(h => ({
      id: h.id, by: h.by || h.from || '', at: h.at, to: h.to ?? null, note: h.note ?? '',
      items: h.items ?? [],
    }));

  const userMap = Object.fromEntries(Object.values(db.users).map(u => [u.id, u.name]));

  return (
    <div className="page-layout">
      <Nav user={me} onShift={onShift} />
      <main className="page-content">
        <ShiftClient
          me={me}
          onShift={onShift}
          myShiftStart={myShift?.start ?? null}
          users={users}
          checklist={checklist}
          handovers={handovers}
          userMap={userMap}
        />
      </main>
    </div>
  );
}
