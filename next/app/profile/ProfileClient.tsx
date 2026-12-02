'use client';
import { useState } from 'react';
import { AppUser } from '@/hooks/useAppState';
import styles from './profile.module.css';

interface Props { me: AppUser }

export default function ProfileClient({ me }: Props) {
  const [name, setName] = useState(me.name);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [nameMsg, setNameMsg] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(me.avatar ?? '');
  const [avatarMsg, setAvatarMsg] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSavingName(true); setNameMsg('');
    const res = await fetch('/api/me/name', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    setSavingName(false);
    const d = await res.json();
    setNameMsg(res.ok ? 'Сохранено ✓' : d.error || 'Ошибка');
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true); setPwMsg('');
    const res = await fetch('/api/me/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old: oldPw, password: newPw }),
    });
    setSavingPw(false);
    const d = await res.json();
    if (res.ok) { setPwMsg('Пароль изменён ✓'); setOldPw(''); setNewPw(''); }
    else setPwMsg(d.error || 'Ошибка');
  }

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Профиль</h1>
      <div className={styles.card}>
        <div className={styles.nameRow}>
          <div className={styles.dot} style={{ background: me.color }} />
          <div>
            <div className={styles.bigName}>{me.name}</div>
            <div className={styles.login}>@{me.login} · {me.label} · {me.role}</div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Изменить имя</h2>
        <form onSubmit={saveName} className={styles.form}>
          <input value={name} onChange={e => setName(e.target.value)} required maxLength={40} />
          <button type="submit" disabled={savingName} className={styles.btn}>{savingName ? '…' : 'Сохранить'}</button>
          {nameMsg && <p className={styles.msg}>{nameMsg}</p>}
        </form>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Аватар (ссылка на фото)</h2>
        <form onSubmit={async (e) => { e.preventDefault(); setSavingAvatar(true); setAvatarMsg(''); const r = await fetch('/api/me/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: avatarUrl }) }); setSavingAvatar(false); const d = await r.json(); setAvatarMsg(r.ok ? 'Сохранено ✓' : d.error || 'Ошибка'); }} className={styles.form}>
          {avatarUrl && <img src={avatarUrl} alt="avatar" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', marginBottom: 8 }} />}
          <input value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)} placeholder="https://…" type="url" />
          <button type="submit" disabled={savingAvatar} className={styles.btn}>{savingAvatar ? '…' : 'Сохранить'}</button>
          {avatarMsg && <p className={styles.msg}>{avatarMsg}</p>}
        </form>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Изменить пароль</h2>
        <form onSubmit={savePassword} className={styles.form}>
          <input type="password" placeholder="Текущий пароль" value={oldPw} onChange={e => setOldPw(e.target.value)} required />
          <input type="password" placeholder="Новый пароль (мин. 4 символа)" value={newPw} onChange={e => setNewPw(e.target.value)} required minLength={4} />
          <button type="submit" disabled={savingPw} className={styles.btn}>{savingPw ? '…' : 'Сменить пароль'}</button>
          {pwMsg && <p className={styles.msg}>{pwMsg}</p>}
        </form>
      </div>
    </div>
  );
}
