import { getSessionUser } from '@/lib/session';
import { readDb } from '@/lib/db';
import { redirect } from 'next/navigation';
import styles from './units.module.css';
import UnitsClient from './UnitsClient';

export default async function UnitsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const db = readDb();
  const units = Object.values(db.units ?? {}).sort((a, b) => a.number.localeCompare(b.number));

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>Units</h1>
        <span className={styles.user}>{user.name}</span>
      </header>
      <UnitsClient units={units} />
    </main>
  );
}
