'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AppUser } from '@/hooks/useAppState';
import styles from './Nav.module.css';

interface Props { user: AppUser }

const links = [
  { href: '/tasks', label: 'Доска' },
  { href: '/units', label: 'Юниты' },
  { href: '/companies', label: 'Компании' },
  { href: '/schedule', label: 'График' },
];

export default function Nav({ user }: Props) {
  const pathname = usePathname();

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <nav className={styles.nav}>
      <div className={styles.logo}>Пересменка</div>
      <div className={styles.links}>
        {links.map(l => (
          <Link key={l.href} href={l.href}
            className={`${styles.link} ${pathname.startsWith(l.href) ? styles.active : ''}`}>
            {l.label}
          </Link>
        ))}
        {user.role === 'owner' && (
          <Link href="/admin"
            className={`${styles.link} ${pathname.startsWith('/admin') ? styles.active : ''}`}>
            Настройки
          </Link>
        )}
      </div>
      <div className={styles.user}>
        <Link href="/profile" className={styles.userName} style={{ color: user.color }}>
          {user.name}
        </Link>
        <button onClick={handleLogout} className={styles.logoutBtn}>Выйти</button>
      </div>
    </nav>
  );
}
