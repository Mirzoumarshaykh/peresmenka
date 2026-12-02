import { getSessionUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import ScoreClient from './ScoreClient';

export default async function ScorePage() {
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
        <ScoreClient me={me} />
      </main>
    </div>
  );
}
