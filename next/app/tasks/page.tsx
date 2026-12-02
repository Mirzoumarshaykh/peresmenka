import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import TasksClient from './TasksClient';

export default async function TasksPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const pubUser = (u: (typeof db.users)[string]) => ({
    id: u.id, name: u.name, login: u.login, role: u.role,
    label: u.label, color: u.color, avatar: u.avatar ?? null, active: u.active,
    ...(user.role === 'owner' ? { perms: u.perms } : {}),
  });

  const me = pubUser(db.users[user.id]);
  const users = Object.values(db.users).map(pubUser);
  const from = Date.now() - 31 * 864e5;
  const tasks = Object.values(db.tasks);
  const open = tasks.filter(t => t.status === 'open');
  const done = tasks.filter(t => t.status === 'done' && t.closedAt != null && t.closedAt >= from);
  const companies = Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const checklist = db.config.checklist;

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <TasksClient
          initialOpen={open}
          initialDone={done}
          users={users}
          me={me}
          companies={companies}
          checklist={checklist}
        />
      </main>
    </div>
  );
}
