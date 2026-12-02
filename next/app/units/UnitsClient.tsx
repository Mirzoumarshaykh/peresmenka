'use client';
import { useState } from 'react';
import { DbUnit } from '@/lib/db';
import styles from './units.module.css';

type Filter = 'all' | 'active' | 'inactive';
const OWNERSHIP_LABEL: Record<string, string> = { comp: 'Company', own: 'O/O', rent: 'L/O' };
const KIND_LABEL: Record<string, string> = { truck: '🚛 Truck', trailer: '🚚 Trailer' };

export default function UnitsClient({ units }: { units: DbUnit[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [updating, setUpdating] = useState<string | null>(null);
  const [localUnits, setLocalUnits] = useState(units);

  const visible = localUnits.filter(u => filter === 'all' || u.status === filter);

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

  return (
    <div>
      <div className={styles.filters}>
        {(['all', 'active', 'inactive'] as Filter[]).map(f => (
          <button key={f} className={`${styles.filterBtn} ${filter === f ? styles.active : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
            {' '}({localUnits.filter(u => f === 'all' || u.status === f).length})
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className={styles.empty}>No units found.</p>}
      <div className={styles.grid}>
        {visible.map(unit => (
          <div key={unit.id} className={`${styles.card} ${styles[unit.status]}`}>
            <div className={styles.cardTop}>
              <span className={styles.unitNum}>{unit.number}</span>
              <span className={styles.kind}>{KIND_LABEL[unit.kind] ?? unit.kind}</span>
            </div>
            <div className={styles.cardMeta}>
              <span>{OWNERSHIP_LABEL[unit.ownership] ?? unit.ownership}</span>
              {unit.driver && <span className={styles.driver}>👤 {unit.driver}</span>}
            </div>
            <div className={styles.cardActions}>
              <span className={`${styles.badge} ${styles['badge_' + unit.status]}`}>{unit.status}</span>
              <button
                className={styles.toggleBtn}
                disabled={updating === unit.id}
                onClick={() => toggleStatus(unit)}
              >
                {updating === unit.id ? '…' : unit.status === 'active' ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
