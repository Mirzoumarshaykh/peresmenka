import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import CompaniesClient from './CompaniesClient';

export default async function CompaniesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const companies = Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const units = Object.values(db.units ?? {}).sort((a, b) => a.number.localeCompare(b.number));

  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <CompaniesClient companies={companies} units={units} me={me} />
      </main>
    </div>
  );
}
