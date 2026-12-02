'use client';
import { useState } from 'react';
import { DbUser } from '@/lib/db';
import { AppUser } from '@/hooks/useAppState';
import styles from './admin.module.css';

const PERM_KEYS = ['units', 'unitDelete', 'companies', 'schedule', 'config'] as const;
const PERM_LABELS: Record<string, string> = {
  units: 'Юниты', unitDelete: 'Удал. юниты', companies: 'Компании', schedule: 'График', config: 'Конфиг'
};

interface Props { users: DbUser[]; me: AppUser }

function UserRow({ user, onEdit }: { user: DbUser; onEdit: () => void }) {
  return (
    <div className={`${styles.userRow} ${!user.active ? styles.inactive : ''}`}>
      <div className={styles.userDot} style={{ background: user.color }} />
      <div className={styles.userInfo}>
        <span className={styles.userName}>{user.name}</span>
        <span className={styles.userLogin}>@{user.login}</span>
        <span className={styles.userLabel}>{user.label}</span>
        <span className={`${styles.roleBadge} ${user.role === 'owner' ? styles.owner : ''}`}>{user.role}</span>
        {!user.active && <span className={styles.inactiveBadge}>выключен</span>}
      </div>
      <div className={styles.userPerms}>
        {user.role !== 'owner' && PERM_KEYS.map(k => (
          <span key={k} className={`${styles.perm} ${user.perms?.[k] ? styles.permOn : ''}`}>{PERM_LABELS[k]}</span>
        ))}
      </div>
      <button onClick={onEdit} className={styles.btnSmall}>Редакт.</button>
    </div>
  );
}

function EditUserModal({ user, onClose, onSaved }: {
  user: DbUser; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [label, setLabel] = useState(user.label || '');
  const [color, setColor] = useState(user.color || '#8fb9e0');
  const [active, setActive] = useState(user.active);
  const [perms, setPerms] = useState<Record<string, boolean>>(user.perms || {});
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, label, color, active, perms }),
    });
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); setSaving(false); return; }
    if (password) {
      const r2 = await fetch(`/api/admin/users/${user.id}/password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!r2.ok) { const d = await r2.json(); setErr(d.error || 'Ошибка пароля'); setSaving(false); return; }
    }
    setSaving(false);
    onSaved();
    onClose();
  }

  async function generateInvite() {
    const res = await fetch(`/api/admin/users/${user.id}/invite`, { method: 'POST' });
    const d = await res.json();
    if (d.code) setInviteCode(d.code + ' (логин: ' + d.login + ')');
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Редактировать: {user.name}</h2>
        <form onSubmit={save} className={styles.form}>
          <label>Имя<input value={name} onChange={e => setName(e.target.value)} /></label>
          <label>Должность<input value={label} onChange={e => setLabel(e.target.value)} /></label>
          <label>Цвет<input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ height: '36px' }} /></label>
          {user.role !== 'owner' && (
            <label className={styles.checkLabel}>
              <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} style={{ width: 'auto' }} />
              Активный
            </label>
          )}
          {user.role !== 'owner' && (
            <div>
              <p className={styles.permTitle}>Права:</p>
              <div className={styles.permsGrid}>
                {PERM_KEYS.map(k => (
                  <label key={k} className={styles.checkLabel}>
                    <input type="checkbox" checked={!!perms[k]} onChange={e => setPerms(p => ({ ...p, [k]: e.target.checked }))} style={{ width: 'auto' }} />
                    {PERM_LABELS[k]}
                  </label>
                ))}
              </div>
            </div>
          )}
          <label>Новый пароль (оставьте пустым, чтобы не менять)
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          <div>
            <button type="button" onClick={generateInvite} className={styles.btnSecondary}>Создать код приглашения</button>
            {inviteCode && <p className={styles.inviteCode}>{inviteCode}</p>}
          </div>
          {err && <p className={styles.err}>{err}</p>}
          <div className={styles.formBtns}>
            <button type="button" onClick={onClose} className={styles.btnSecondary}>Отмена</button>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>{saving ? '…' : 'Сохранить'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#8fb9e0');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, login, label, color, password }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    onCreated(); onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Добавить сотрудника</h2>
        <form onSubmit={submit} className={styles.form}>
          <label>Имя *<input value={name} onChange={e => setName(e.target.value)} required /></label>
          <label>Логин *<input value={login} onChange={e => setLogin(e.target.value)} required placeholder="latin, цифры, минимум 2 символа" /></label>
          <label>Должность<input value={label} onChange={e => setLabel(e.target.value)} /></label>
          <label>Цвет<input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ height: '36px' }} /></label>
          <label>Пароль<input type="password" value={password} onChange={e => setPassword(e.target.value)} /></label>
          {err && <p className={styles.err}>{err}</p>}
          <div className={styles.formBtns}>
            <button type="button" onClick={onClose} className={styles.btnSecondary}>Отмена</button>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>{saving ? '…' : 'Создать'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminClient({ users: initUsers, me }: Props) {
  const [users, setUsers] = useState(initUsers);
  const [editing, setEditing] = useState<DbUser | null>(null);
  const [creating, setCreating] = useState(false);

  async function reload() {
    const res = await fetch('/api/state');
    if (res.ok) {
      window.location.reload();
    }
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <h1 className={styles.pageTitle}>Настройки · Сотрудники</h1>
        <button onClick={() => setCreating(true)} className={styles.btnPrimary}>+ Сотрудник</button>
      </div>
      <div className={styles.userList}>
        {users.map(u => (
          <UserRow key={u.id} user={u} onEdit={() => setEditing(u)} />
        ))}
      </div>
      {editing && <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {creating && <CreateUserModal onClose={() => setCreating(false)} onCreated={reload} />}
    </div>
  );
}
