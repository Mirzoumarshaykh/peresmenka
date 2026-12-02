import { getSessionUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import ProfileClient from './ProfileClient';

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const me = {
    id: user.id, name: user.name, login: user.login, role: user.role,
    label: user.label, color: user.color, avatar: user.avatar ?? null, active: user.active,
    perms: user.perms,
  };

  return (
    <div className="page-layout">
      <Nav user={me} />
      <main className="page-content">
        <ProfileClient me={me} />
      </main>
    </div>
  );
}
