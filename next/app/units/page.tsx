import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import UnitsClient from './UnitsClient';

export default async function UnitsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const units = Object.values(db.units ?? {}).sort((a, b) => a.number.localeCompare(b.number));
  const companies = Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    ...(user.role === 'owner' ? { perms: user.perms } : {}),
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <UnitsClient units={units} companies={companies} me={me} />
      </main>
    </div>
  );
}
