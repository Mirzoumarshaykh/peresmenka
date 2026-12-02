import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import ScheduleClient from './ScheduleClient';

export default async function SchedulePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const schedule = db.config.schedule as {
    tz: string;
    days: Array<Array<{ userId: string; start: string; end: string }>>;
  };
  const users = Object.values(db.users)
    .filter(u => u.active)
    .map(u => ({ id: u.id, name: u.name, color: u.color, label: u.label }));

  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <ScheduleClient schedule={schedule} users={users} me={me} />
      </main>
    </div>
  );
}
