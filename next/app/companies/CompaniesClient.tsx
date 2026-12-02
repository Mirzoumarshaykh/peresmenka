'use client';
import { useState } from 'react';
import { DbCompany, DbUnit } from '@/lib/db';
import { AppUser } from '@/hooks/useAppState';
import styles from './companies.module.css';

const OWNERSHIP_LABEL: Record<string, string> = { comp: 'Company', own: 'O/O', rent: 'L/O' };
const KIND_LABEL: Record<string, string> = { truck: '🚛', trailer: '🚚' };

interface Props { companies: DbCompany[]; units: DbUnit[]; me: AppUser; }

function EditModal({ company, onClose, onSaved }: { company: DbCompany; onClose: () => void; onSaved: (c: DbCompany) => void }) {
  const [name, setName] = useState(company.name);
  const [address, setAddress] = useState(company.address || '');
  const [usdot, setUsdot] = useState(company.usdot || '');
  const [mc, setMc] = useState(company.mc || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch(`/api/companies/${company.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, address, usdot, mc }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    onSaved({ ...company, name, address, usdot, mc });
    onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Редактировать компанию</h2>
        <form onSubmit={submit} className={styles.form}>
          <label>Название *<input value={name} onChange={e => setName(e.target.value)} required /></label>
          <label>Адрес<input value={address} onChange={e => setAddress(e.target.value)} /></label>
          <label>USDOT<input value={usdot} onChange={e => setUsdot(e.target.value)} /></label>
          <label>MC#<input value={mc} onChange={e => setMc(e.target.value)} /></label>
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

function CreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: (c: DbCompany) => void }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    const { id } = await res.json();
    onCreated({ id, name, createdAt: Date.now(), createdBy: '' });
    onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Новая компания</h2>
        <form onSubmit={submit} className={styles.form}>
          <label>Название *<input value={name} onChange={e => setName(e.target.value)} required /></label>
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

export default function CompaniesClient({ companies: initCos, units: initUnits, me }: Props) {
  const [companies, setCompanies] = useState(initCos);
  const [units] = useState(initUnits);
  const [editing, setEditing] = useState<DbCompany | null>(null);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');

  const canManage = me.role === 'owner' || !!me.perms?.companies;

  const filtered = companies.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  );

  function handleSaved(updated: DbCompany) {
    setCompanies(cs => cs.map(c => c.id === updated.id ? updated : c));
  }

  function handleCreated(c: DbCompany) {
    setCompanies(cs => [...cs, c].sort((a, b) => a.name.localeCompare(b.name, 'ru')));
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <h1 className={styles.pageTitle}>Компании</h1>
        <input className={styles.searchInput} placeholder="Поиск..." value={search} onChange={e => setSearch(e.target.value)} />
        {canManage && (
          <button onClick={() => setCreating(true)} className={styles.btnPrimary}>+ Компания</button>
        )}
      </div>

      <div className={styles.list}>
        {filtered.map(co => {
          const coUnits = units.filter(u => u.companyId === co.id);
          const byOwnership: Record<string, DbUnit[]> = { comp: [], own: [], rent: [] };
          for (const u of coUnits) (byOwnership[u.ownership] ?? (byOwnership[u.ownership] = [])).push(u);

          return (
            <div key={co.id} className={styles.companyCard}>
              <div className={styles.companyHeader}>
                <div>
                  <span className={styles.companyName}>{co.name}</span>
                  {co.usdot && <span className={styles.meta}>USDOT: {co.usdot}</span>}
                  {co.mc && <span className={styles.meta}>MC: {co.mc}</span>}
                  {co.address && <span className={styles.meta}>{co.address}</span>}
                </div>
                {canManage && (
                  <button onClick={() => setEditing(co)} className={styles.btnSmall}>Редакт.</button>
                )}
              </div>

              {Object.entries(OWNERSHIP_LABEL).map(([key, label]) => {
                const ownUnits = byOwnership[key] || [];
                if (!ownUnits.length) return null;
                const active = ownUnits.filter(u => u.status === 'active');
                const inactive = ownUnits.filter(u => u.status === 'inactive');
                return (
                  <div key={key} className={styles.ownerGroup}>
                    <div className={styles.ownerLabel}>{label} ({ownUnits.length})</div>
                    {active.length > 0 && (
                      <div className={styles.unitGroup}>
                        <div className={styles.statusLabel}>Активные</div>
                        <div className={styles.unitRows}>
                          {active.map(u => (
                            <div key={u.id} className={styles.unitRow}>
                              <span className={styles.unitKind}>{KIND_LABEL[u.kind]}</span>
                              <span className={styles.unitNum}>{u.number}</span>
                              {u.driver && <span className={styles.unitDriver}>👤 {u.driver}</span>}
                              <span className={styles.badgeActive}>active</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {inactive.length > 0 && (
                      <div className={styles.unitGroup}>
                        <div className={styles.statusLabel}>Неактивные</div>
                        <div className={styles.unitRows}>
                          {inactive.map(u => (
                            <div key={u.id} className={styles.unitRow}>
                              <span className={styles.unitKind}>{KIND_LABEL[u.kind]}</span>
                              <span className={styles.unitNum}>{u.number}</span>
                              {u.driver && <span className={styles.unitDriver}>👤 {u.driver}</span>}
                              <span className={styles.badgeInactive}>inactive</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {coUnits.length === 0 && <p className={styles.noUnits}>Нет юнитов</p>}
            </div>
          );
        })}
        {filtered.length === 0 && <p className={styles.empty}>Компании не найдены.</p>}
      </div>

      {editing && <EditModal company={editing} onClose={() => setEditing(null)} onSaved={handleSaved} />}
      {creating && <CreateModal onClose={() => setCreating(false)} onCreated={handleCreated} />}
    </div>
  );
}
