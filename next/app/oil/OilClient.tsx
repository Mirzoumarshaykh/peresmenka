'use client';
import { useState } from 'react';
import { DbUnit, DbCompany } from '@/lib/db';
import { AppUser } from '@/hooks/useAppState';

const OIL_INTERVAL = 30000;

interface Props {
  units: DbUnit[];
  companies: DbCompany[];
  me: AppUser;
}

function fmt(n: number) {
  return n.toLocaleString('en-US');
}

export default function OilClient({ units, companies, me }: Props) {
  const [localUnits, setLocalUnits] = useState(units);
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [editing, setEditing] = useState<{ id: string; field: 'oilLast' | 'oilCur'; val: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const canWrite = me.role === 'owner' || (me.perms?.write ?? true);
  const coMap = Object.fromEntries(companies.map(c => [c.id, c]));

  const filtered = localUnits.filter(u => {
    if (companyFilter && u.companyId !== companyFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const co = coMap[u.companyId ?? ''];
      return u.number.toLowerCase().includes(q)
        || (u.driver || '').toLowerCase().includes(q)
        || (co?.name || '').toLowerCase().includes(q);
    }
    return true;
  });

  async function saveField(unitId: string, field: 'oilLast' | 'oilCur', val: string) {
    setSaving(true);
    const res = await fetch(`/api/units/${unitId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ info: { [field]: val } }),
    });
    setSaving(false);
    if (res.ok) {
      setLocalUnits(us => us.map(u => u.id === unitId ? { ...u, info: { ...u.info, [field]: val } } : u));
      setEditing(null);
    }
  }

  const usedCompanyIds = new Set(localUnits.map(u => u.companyId).filter(Boolean));
  const relevantCompanies = companies.filter(c => usedCompanyIds.has(c.id));

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ font: '800 clamp(28px,4vw,52px)/.9 var(--f-display)', letterSpacing: '-.04em', margin: 0 }}>oil change</h1>
        <input className="search" placeholder="Поиск по траку, компании, водителю…" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="chips">
          <button className="chip" aria-pressed={String(!companyFilter) as 'true'|'false'} onClick={() => setCompanyFilter('')}>Все</button>
          {relevantCompanies.map(c => (
            <button key={c.id} className="chip" aria-pressed={String(companyFilter === c.id) as 'true'|'false'} onClick={() => setCompanyFilter(c.id)}>{c.name}</button>
          ))}
        </div>
      </div>
      <p className="note" style={{ margin: '-6px 0 14px' }}>
        Меняем каждые {fmt(OIL_INTERVAL)} миль. «Поменять на» и «Осталось» считаются сами: последняя замена + {fmt(OIL_INTERVAL)} − текущий пробег.
      </p>
      <div style={{ overflowX: 'auto', paddingBottom: 48 }}>
        <table className="oil-table">
          <thead>
            <tr>
              <th>Юнит</th>
              <th>Компания</th>
              <th>Водитель</th>
              <th>Меняли на (mi)</th>
              <th>Сейчас (mi)</th>
              <th>Поменять на (mi)</th>
              <th>Осталось (mi)</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => {
              const info = u.info || {};
              const last = parseFloat(info.oilLast ?? '');
              const cur = parseFloat(info.oilCur ?? '');
              const next = isFinite(last) ? last + OIL_INTERVAL : NaN;
              const remaining = isFinite(next) && isFinite(cur) ? next - cur : NaN;
              const rowClass = isFinite(remaining) ? (remaining <= 0 ? 'overdue' : remaining <= 5000 ? 'warn' : '') : '';
              const co = coMap[u.companyId ?? ''];

              const editingLast = editing?.id === u.id && editing.field === 'oilLast';
              const editingCur = editing?.id === u.id && editing.field === 'oilCur';

              return (
                <tr key={u.id} className={rowClass}>
                  <td style={{ fontWeight: 700 }}>{u.number}</td>
                  <td>{co?.name || '—'}</td>
                  <td>{u.driver || '—'}</td>
                  <td>
                    {editingLast ? (
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input className="in" style={{ width: 110 }} type="number" value={editing.val} onChange={e => setEditing({ ...editing, val: e.target.value })} autoFocus />
                        <button className="btn sm primary" disabled={saving} onClick={() => saveField(u.id, 'oilLast', editing.val)}>✓</button>
                        <button className="btn sm ghost" onClick={() => setEditing(null)}>✕</button>
                      </span>
                    ) : (
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {isFinite(last) ? fmt(last) : '—'}
                        {canWrite && <button className="btn sm ghost" style={{ padding: '2px 7px', fontSize: 12 }} onClick={() => setEditing({ id: u.id, field: 'oilLast', val: info.oilLast || '' })}>✎</button>}
                      </span>
                    )}
                  </td>
                  <td>
                    {editingCur ? (
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input className="in" style={{ width: 110 }} type="number" value={editing.val} onChange={e => setEditing({ ...editing, val: e.target.value })} autoFocus />
                        <button className="btn sm primary" disabled={saving} onClick={() => saveField(u.id, 'oilCur', editing.val)}>✓</button>
                        <button className="btn sm ghost" onClick={() => setEditing(null)}>✕</button>
                      </span>
                    ) : (
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {isFinite(cur) ? fmt(cur) : '—'}
                        {canWrite && <button className="btn sm ghost" style={{ padding: '2px 7px', fontSize: 12 }} onClick={() => setEditing({ id: u.id, field: 'oilCur', val: info.oilCur || '' })}>✎</button>}
                      </span>
                    )}
                  </td>
                  <td>{isFinite(next) ? fmt(next) : '—'}</td>
                  <td style={{ color: isFinite(remaining) ? (remaining <= 0 ? 'var(--red)' : remaining <= 5000 ? 'var(--amber)' : 'var(--fg)') : 'var(--muted)', fontWeight: isFinite(remaining) && remaining <= 5000 ? 700 : 400 }}>
                    {isFinite(remaining) ? (remaining <= 0 ? '⚠ ' : '') + fmt(remaining) : '—'}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ color: 'var(--muted)', textAlign: 'center', padding: 24 }}>Нет данных.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
