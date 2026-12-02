'use client';
import { useState } from 'react';
import { DbUnit, DbCompany } from '@/lib/db';
import { AppUser } from '@/hooks/useAppState';
import styles from './units.module.css';

type Filter = 'all' | 'active' | 'inactive';
const OWNERSHIP_LABEL: Record<string, string> = { comp: 'Company', own: 'O/O', rent: 'L/O' };
const KIND_LABEL: Record<string, string> = { truck: '🚛 Truck', trailer: '🚚 Trailer' };

interface Props {
  units: DbUnit[];
  companies: DbCompany[];
  me: AppUser;
}

export default function UnitsClient({ units, companies, me }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);
  const [localUnits, setLocalUnits] = useState(units);
  const [kindFilter, setKindFilter] = useState<'all'|'truck'|'trailer'>('all');

  const visible = localUnits.filter(u => {
    if (filter !== 'all' && u.status !== filter) return false;
    if (kindFilter !== 'all' && u.kind !== kindFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const co = companies.find(c => c.id === u.companyId);
      return u.number.toLowerCase().includes(q)
        || (u.driver || '').toLowerCase().includes(q)
        || (co?.name || '').toLowerCase().includes(q);
    }
    return true;
  });

  async function toggleStatus(unit: DbUnit) {
    const next = unit.status === 'active' ? 'inactive' : 'active';
    setUpdating(unit.id);
    const res = await fetch(`/api/units/${unit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    setUpdating(null);
    if (res.ok) {
      setLocalUnits(us => us.map(u => u.id === unit.id ? { ...u, status: next } : u));
    }
  }

  const coMap = Object.fromEntries(companies.map(c => [c.id, c]));

  return (
    <div>
      <div className={styles.toolbar}>
        <h1 className={styles.title}>Юниты</h1>
        <input className={styles.searchInput} placeholder="Поиск..." value={search} onChange={e => setSearch(e.target.value)} />
        <div className={styles.filters}>
          {(['all', 'active', 'inactive'] as Filter[]).map(f => (
            <button key={f} className={`${styles.filterBtn} ${filter === f ? styles.active : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'Все' : f === 'active' ? 'Активные' : 'Неактивные'}
              {' '}({localUnits.filter(u => f === 'all' || u.status === f).length})
            </button>
          ))}
        </div>
        <div className={styles.filters}>
          {(['all', 'truck', 'trailer'] as const).map(k => (
            <button key={k} className={`${styles.filterBtn} ${kindFilter === k ? styles.active : ''}`} onClick={() => setKindFilter(k)}>
              {k === 'all' ? 'Все типы' : k === 'truck' ? '🚛 Траки' : '🚚 Трейлеры'}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 && <p className={styles.empty}>Юниты не найдены.</p>}
      <div className={styles.grid}>
        {visible.map(unit => {
          const co = coMap[unit.companyId ?? ''];
          return (
            <div key={unit.id} className={`${styles.card} ${styles[unit.status]}`}>
              <div className={styles.cardTop}>
                <span className={styles.unitNum}>{unit.number}</span>
                <span className={styles.kind}>{KIND_LABEL[unit.kind] ?? unit.kind}</span>
              </div>
              <div className={styles.cardMeta}>
                <span className={styles.ownership}>{OWNERSHIP_LABEL[unit.ownership] ?? unit.ownership}</span>
                {co && <span className={styles.coName}>{co.name}</span>}
              </div>
              {unit.driver && <div className={styles.driver}>👤 {unit.driver}</div>}
              <div className={styles.cardActions}>
                <span className={`${styles.badge} ${styles['badge_' + unit.status]}`}>{unit.status === 'active' ? 'Активный' : 'Неактивный'}</span>
                <button
                  className={styles.toggleBtn}
                  disabled={updating === unit.id}
                  onClick={() => toggleStatus(unit)}
                >
                  {updating === unit.id ? '…' : unit.status === 'active' ? 'Деактивировать' : 'Активировать'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
