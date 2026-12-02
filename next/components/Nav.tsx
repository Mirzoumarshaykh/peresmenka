'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { AppUser } from '@/hooks/useAppState';
import { useLang } from '@/lib/LangContext';
import styles from './Nav.module.css';

interface Notif { id: string; taskId?: string; kind: string; text: string; at: number; read: boolean }
interface Props { user: AppUser; onShift?: boolean; notifs?: Notif[]; vapidKey?: string }

export default function Nav({ user, onShift, notifs = [], vapidKey }: Props) {
  const pathname = usePathname();
  const { lang, setLang } = useLang();
  const [bellOpen, setBellOpen] = useState(false);
  const [suggOpen, setSuggOpen] = useState(false);
  const [suggText, setSuggText] = useState('');
  const [suggMsg, setSuggMsg] = useState('');
  const [pushStatus, setPushStatus] = useState<'idle' | 'granted' | 'denied'>('idle');

  const unread = notifs.filter(n => !n.read).length;

  // Tabs matching original: задания / график / очки / игры / документы / units / oil change
  const tabs = [
    { href: '/tasks', label: lang === 'ru' ? 'задания' : 'tasks' },
    { href: '/schedule', label: lang === 'ru' ? 'график' : 'schedule' },
    { href: '/score', label: lang === 'ru' ? 'очки' : 'score' },
    { href: '/games', label: lang === 'ru' ? 'игры' : 'games' },
    { href: '/companies', label: lang === 'ru' ? 'документы' : 'docs' },
    { href: '/units', label: 'units' },
    { href: '/oil', label: 'oil change' },
    ...(user.role === 'owner' || user.perms?.config ? [{ href: '/config', label: lang === 'ru' ? 'настройки' : 'config' }] : []),
    ...(user.role === 'owner' ? [{ href: '/admin', label: lang === 'ru' ? 'админ' : 'admin' }] : []),
  ];

  async function markAllRead() {
    const ids = notifs.filter(n => !n.read).map(n => n.id);
    if (ids.length) {
      await fetch('/api/notifs/read', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
    }
  }

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const setupPush = useCallback(async () => {
    if (!vapidKey || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const b64 = vapidKey.replace(/-/g, '+').replace(/_/g, '/');
        const key = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      }
      await fetch('/api/push/subscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub }),
      });
      setPushStatus('granted');
    } catch { setPushStatus('denied'); }
  }, [vapidKey]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      setupPush();
    }
  }, [setupPush]);

  async function requestPush() {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') await setupPush();
    else setPushStatus('denied');
  }

  async function submitSugg(e: React.FormEvent) {
    e.preventDefault();
    setSuggMsg('');
    const res = await fetch('/api/suggestions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: suggText }),
    });
    if (res.ok) {
      setSuggMsg('Спасибо! Предложение отправлено.');
      setSuggText('');
      setTimeout(() => setSuggOpen(false), 1500);
    } else {
      const d = await res.json() as { error?: string };
      setSuggMsg(d.error || 'Ошибка');
    }
  }

  return (
    <>
      <nav className={styles.nav}>
        <div className={styles.logo}>пересменка<span>.</span></div>
        <div className={styles.links}>
          {tabs.map(l => (
            <Link key={l.href} href={l.href}
              className={`${styles.link} ${pathname === l.href || pathname.startsWith(l.href + '/') ? styles.active : ''}`}>
              {l.label}
            </Link>
          ))}
        </div>
        <div className={styles.right}>
          <Link href="/shift" className={`shift-pill ${onShift ? 'on' : ''}`} style={{ textDecoration: 'none' }}>
            <i />
            {onShift ? (lang === 'ru' ? 'На смене' : 'On shift') : (lang === 'ru' ? 'Не на смене' : 'Off shift')}
          </Link>
          <button className="sugg-btn" type="button" onClick={() => setSuggOpen(true)}>предложение</button>
          <button className="lang-btn" type="button" onClick={() => setLang(lang === 'ru' ? 'en' : 'ru')}>
            {lang === 'ru' ? 'EN' : 'RU'}
          </button>
          <button className="bell-btn" type="button" aria-label="Уведомления"
            onClick={() => { setBellOpen(true); markAllRead(); }}>
            🔔{unread > 0 && <span className={styles.badge}>{unread}</span>}
          </button>
          <Link href="/profile" className={styles.userName} style={{ color: user.color }}>
            {user.name}
          </Link>
        </div>
      </nav>

      {bellOpen && (
        <div className={styles.overlay} onClick={() => setBellOpen(false)}>
          <div className={styles.panel} onClick={e => e.stopPropagation()}>
            <div className={styles.panelHead}>
              <span>Уведомления</span>
              <button type="button" onClick={() => setBellOpen(false)}>✕</button>
            </div>
            {pushStatus === 'idle' && 'Notification' in window && Notification.permission !== 'granted' && (
              <div className={styles.pushRow}>
                <span>Системные уведомления выключены</span>
                <button type="button" onClick={requestPush}>Включить</button>
              </div>
            )}
            {pushStatus === 'granted' && <p className={styles.pushOk}>Системные уведомления включены ✓</p>}
            <div className={styles.notifList}>
              {notifs.length === 0 && <p className={styles.empty}>Пока уведомлений нет.</p>}
              {notifs.slice().sort((a, b) => b.at - a.at).map(n => (
                <div key={n.id} className={`${styles.notifItem} ${n.read ? '' : styles.unread}`}>
                  <div className={styles.niKind}>{n.kind}</div>
                  <div className={styles.niText}>{n.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {suggOpen && (
        <div className={styles.overlay} onClick={() => setSuggOpen(false)}>
          <div className={styles.panel} onClick={e => e.stopPropagation()}>
            <div className={styles.panelHead}>
              <span>Предложение</span>
              <button type="button" onClick={() => setSuggOpen(false)}>✕</button>
            </div>
            <form onSubmit={submitSugg}>
              <textarea className={styles.suggArea} value={suggText}
                onChange={e => setSuggText(e.target.value)}
                placeholder="Напишите идею или предложение…" rows={5} />
              {suggMsg && <p className={styles.suggMsg}>{suggMsg}</p>}
              <button type="submit" className={styles.suggSubmitBtn} disabled={!suggText.trim()}>Отправить</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
