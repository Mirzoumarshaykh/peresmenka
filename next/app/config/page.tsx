import { getSessionUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import ConfigClient from './ConfigClient';
import { readDb } from '@/lib/db';

export default async function ConfigPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'owner' && !user.perms?.config) redirect('/tasks');

  const db = readDb();
  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <ConfigClient
          me={me}
          checklist={db.config.checklist ?? []}
          schedule={db.config.schedule as Record<string, { start: number; end: number }> | null}
          extendedTaskForm={db.config.extendedTaskForm ?? false}
        />
      </main>
    </div>
  );
}
