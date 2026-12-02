'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AppUser } from '@/hooks/useAppState';
import { useLang } from '@/lib/LangContext';
import styles from './Nav.module.css';

interface Props { user: AppUser; onShift?: boolean }

export default function Nav({ user, onShift }: Props) {
  const pathname = usePathname();
  const { lang, setLang } = useLang();

  const links = [
    { href: '/tasks', label: lang === 'ru' ? 'Доска' : 'Board' },
    { href: '/shift', label: lang === 'ru' ? 'Смена' : 'Shift' },
    { href: '/units', label: lang === 'ru' ? 'Юниты' : 'Units' },
    { href: '/companies', label: lang === 'ru' ? 'Компании' : 'Companies' },
    { href: '/oil', label: 'Oil' },
    { href: '/schedule', label: lang === 'ru' ? 'График' : 'Schedule' },
    ...(user.role === 'owner' || user.perms?.config ? [{ href: '/config', label: lang === 'ru' ? 'Настройки' : 'Config' }] : []),
    ...(user.role === 'owner' ? [{ href: '/admin', label: lang === 'ru' ? 'Админ' : 'Admin' }] : []),
  ];

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <nav className={styles.nav}>
      <div className={styles.logo}>пересменка<span>.</span></div>
      <div className={styles.links}>
        {links.map(l => (
          <Link key={l.href} href={l.href}
            className={`${styles.link} ${pathname.startsWith(l.href) ? styles.active : ''}`}>
            {l.label}
          </Link>
        ))}
      </div>
      <div className={styles.right}>
        <Link href="/shift" className={`shift-pill ${onShift ? 'on' : ''}`} style={{ textDecoration: 'none' }}>
          <i />
          {onShift ? (lang === 'ru' ? 'На смене' : 'On shift') : (lang === 'ru' ? 'Не на смене' : 'Off shift')}
        </Link>
        <button className="lang-btn" onClick={() => setLang(lang === 'ru' ? 'en' : 'ru')}>
          {lang === 'ru' ? 'EN' : 'RU'}
        </button>
        <Link href="/profile" className={styles.userName} style={{ color: user.color }}>
          {user.name}
        </Link>
        <button onClick={handleLogout} className={styles.logoutBtn}>
          {lang === 'ru' ? 'Выйти' : 'Logout'}
        </button>
      </div>
    </nav>
  );
}
