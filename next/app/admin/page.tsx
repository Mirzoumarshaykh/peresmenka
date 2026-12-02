import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import AdminClient from './AdminClient';

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner') redirect('/tasks');

  const db = readDb();
  const users = Object.values(db.users).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <AdminClient users={users} me={me} />
      </main>
    </div>
  );
}
