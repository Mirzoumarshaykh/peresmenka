'use client';
import { useState, useCallback } from 'react';
import { DbUnit, DbCompany } from '@/lib/db';
import { AppUnit, AppCompany, AppUser } from '@/hooks/useAppState';
import UnitDrawer from '@/components/UnitDrawer';
import AddUnitDrawer from '@/components/AddUnitDrawer';

type Filter = 'all' | 'active' | 'inactive';
const OWNERSHIP_LABEL: Record<string, string> = { comp: 'Company', own: 'O/O', rent: 'L/O' };

interface Props {
  units: DbUnit[];
  companies: DbCompany[];
  me: AppUser;
}

export default function UnitsClient({ units: initialUnits, companies: initialCompanies, me }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [localUnits, setLocalUnits] = useState<AppUnit[]>(initialUnits as unknown as AppUnit[]);
  const [companies] = useState<AppCompany[]>(initialCompanies as unknown as AppCompany[]);
  const [kindFilter, setKindFilter] = useState<'all'|'truck'|'trailer'>('all');
  const [companyFilter, setCompanyFilter] = useState('');
  const [drawerUnit, setDrawerUnit] = useState<AppUnit | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const canWrite = me.role === 'owner' || (me.perms?.write ?? true);

  const refresh = useCallback(async () => {
    const st = await fetch('/api/state').then(r => r.json()).catch(() => null);
    if (st?.units) setLocalUnits(st.units);
  }, []);

  const sortedCompanies = [...companies].sort((a, b) => {
    if (a.name === 'Other') return 1;
    if (b.name === 'Other') return -1;
    return a.name.localeCompare(b.name, 'ru');
  });

  const visible = localUnits.filter(u => {
    if (filter !== 'all' && u.status !== filter) return false;
    if (kindFilter !== 'all' && u.kind !== kindFilter) return false;
    if (companyFilter && u.companyId !== companyFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const co = companies.find(c => c.id === u.companyId);
      return u.number.toLowerCase().includes(q)
        || (u.driver || '').toLowerCase().includes(q)
        || (co?.name || '').toLowerCase().includes(q);
    }
    return true;
  });

  const coMap = Object.fromEntries(companies.map(c => [c.id, c]));

  const drawerCompany = drawerUnit ? coMap[drawerUnit.companyId ?? ''] : null;

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ font: '800 clamp(28px,4vw,52px)/.9 var(--f-display)', letterSpacing: '-.04em', margin: 0 }}>
          юниты<sup style={{ font: '600 14px/1 var(--f-mono)', color: 'var(--amber)', marginLeft: 10, letterSpacing: 0, verticalAlign: 'top', position: 'relative', top: '.4em' }}>{localUnits.length}</sup>
        </h1>
        <input className="search" placeholder="Поиск юнита, водителя, компании…" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="chips">
          {(['all', 'active', 'inactive'] as Filter[]).map(f => (
            <button key={f} className="chip" aria-pressed={String(filter === f) as 'true'|'false'} onClick={() => setFilter(f)}>
              {f === 'all' ? 'Все' : f === 'active' ? 'Активные' : 'Неактивные'}
              {' '}({localUnits.filter(u => f === 'all' || u.status === f).length})
            </button>
          ))}
        </div>
        <div className="chips">
          {(['all', 'truck', 'trailer'] as const).map(k => (
            <button key={k} className="chip" aria-pressed={String(kindFilter === k) as 'true'|'false'} onClick={() => setKindFilter(k)}>
              {k === 'all' ? 'Все типы' : k === 'truck' ? '🚛 Траки' : '🚚 Трейлеры'}
            </button>
          ))}
        </div>
        <div className="chips">
          <button className="chip" aria-pressed={String(companyFilter === '') as 'true'|'false'} onClick={() => setCompanyFilter('')}>все компании</button>
          {sortedCompanies.map(c => (
            <button key={c.id} className="chip" aria-pressed={String(companyFilter === c.id) as 'true'|'false'} onClick={() => setCompanyFilter(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        {canWrite && (
          <button className="btn primary" style={{ marginLeft: 'auto' }} onClick={() => setShowAdd(true)}>+ Добавить</button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          <strong>Нет юнитов</strong>
          <p>Попробуйте изменить фильтры или добавьте первый юнит.</p>
          {canWrite && <button className="btn" onClick={() => setShowAdd(true)}>+ Добавить юнит</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,280px),1fr))', gap: 12, paddingBottom: 48 }}>
          {visible.map(unit => {
            const co = coMap[unit.companyId ?? ''];
            return (
              <button key={unit.id}
                onClick={() => setDrawerUnit(unit)}
                style={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: '14px 16px', textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 8, transition: 'border-color .15s, transform .15s' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--sage)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)'; (e.currentTarget as HTMLElement).style.transform = ''; }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <span style={{ font: '700 18px/1.2 var(--f-display)', letterSpacing: '-.02em' }}>{unit.number}</span>
                  <span className="mono muted" style={{ fontSize: 11 }}>{unit.kind === 'truck' ? '🚛' : '🚚'}</span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`tag ${unit.status === 'active' ? 'ok' : ''}`} style={{ fontSize: 10 }}>{unit.status === 'active' ? 'актив.' : 'неакт.'}</span>
                  <span className="tag" style={{ fontSize: 10 }}>{OWNERSHIP_LABEL[unit.ownership] || unit.ownership}</span>
                  {co && <span className="mono muted" style={{ fontSize: 11 }}>{co.name}</span>}
                </div>
                {unit.driver && <div style={{ fontSize: 13, color: 'var(--muted)' }}>👤 {unit.driver}</div>}
              </button>
            );
          })}
        </div>
      )}

      {drawerUnit && drawerCompany && (
        <UnitDrawer
          unit={drawerUnit}
          company={drawerCompany}
          me={me}
          onClose={() => setDrawerUnit(null)}
          onRefresh={async () => { await refresh(); const st = await fetch('/api/state').then(r=>r.json()).catch(()=>null); if (st?.units) { const fresh = st.units.find((u: AppUnit) => u.id === drawerUnit.id); if (fresh) setDrawerUnit(fresh); } }}
        />
      )}

      {showAdd && (
        <AddUnitDrawer
          companies={companies}
          onClose={() => setShowAdd(false)}
          onDone={async (id) => {
            setShowAdd(false);
            await refresh();
            const st = await fetch('/api/state').then(r => r.json()).catch(() => null);
            if (st?.units) {
              const fresh: AppUnit = st.units.find((u: AppUnit) => u.id === id);
              const co = companies.find(c => c.id === fresh?.companyId);
              if (fresh && co) setDrawerUnit(fresh);
            }
          }}
        />
      )}
    </div>
  );
}
