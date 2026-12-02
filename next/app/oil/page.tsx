import { getSessionUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import OilClient from './OilClient';
import { readDb } from '@/lib/db';

export default async function OilPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  const units = Object.values(db.units ?? {}).filter(u => u.kind === 'truck');
  const companies = Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <OilClient units={units} companies={companies} me={me} />
      </main>
    </div>
  );
}
