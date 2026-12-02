'use client';
import { useState } from 'react';
import { DbCompany, DbUnit } from '@/lib/db';
import { AppUnit, AppCompany, AppUser } from '@/hooks/useAppState';
import UnitDrawer from '@/components/UnitDrawer';
import AddUnitDrawer from '@/components/AddUnitDrawer';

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
    <div className="dlg-overlay" onClick={onClose}>
      <div className="dlg" onClick={e => e.stopPropagation()}>
        <div className="dlg-head">
          <h2>Редактировать компанию</h2>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <div className="field"><span>Название *</span><input className="in" value={name} onChange={e => setName(e.target.value)} required /></div>
          <div className="field"><span>Адрес</span><input className="in" value={address} onChange={e => setAddress(e.target.value)} /></div>
          <div className="field"><span>USDOT</span><input className="in" value={usdot} onChange={e => setUsdot(e.target.value)} /></div>
          <div className="field"><span>MC#</span><input className="in" value={mc} onChange={e => setMc(e.target.value)} /></div>
          {err && <p style={{ color: 'var(--red)' }}>{err}</p>}
          <div className="row end">
            <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? '…' : 'Сохранить'}</button>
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
    <div className="dlg-overlay" onClick={onClose}>
      <div className="dlg" onClick={e => e.stopPropagation()}>
        <div className="dlg-head">
          <h2>Новая компания</h2>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <div className="field"><span>Название *</span><input className="in" value={name} onChange={e => setName(e.target.value)} required /></div>
          {err && <p style={{ color: 'var(--red)' }}>{err}</p>}
          <div className="row end">
            <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? '…' : 'Создать'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CompaniesClient({ companies: initCos, units: initUnits, me }: Props) {
  const [companies, setCompanies] = useState(initCos);
  const [localUnits, setLocalUnits] = useState<AppUnit[]>(initUnits as unknown as AppUnit[]);
  const [editing, setEditing] = useState<DbCompany | null>(null);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [drawerUnit, setDrawerUnit] = useState<AppUnit | null>(null);
  const [addUnitCompanyId, setAddUnitCompanyId] = useState<string | null>(null);

  const canManage = me.role === 'owner' || !!me.perms?.companies;
  const canWrite = me.role === 'owner' || (me.perms?.write ?? true);

  const filtered = companies.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  );

  function handleSaved(updated: DbCompany) {
    setCompanies(cs => cs.map(c => c.id === updated.id ? updated : c));
  }

  function handleCreated(c: DbCompany) {
    setCompanies(cs => [...cs, c].sort((a, b) => a.name.localeCompare(b.name, 'ru')));
  }

  async function refresh() {
    const st = await fetch('/api/state').then(r => r.json()).catch(() => null);
    if (st?.units) setLocalUnits(st.units);
  }

  const coMap = Object.fromEntries(companies.map(c => [c.id, c as unknown as AppCompany]));
  const drawerCompany = drawerUnit ? coMap[drawerUnit.companyId ?? ''] : null;

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ font: '800 clamp(28px,4vw,52px)/.9 var(--f-display)', letterSpacing: '-.04em', margin: 0 }}>
          компании<sup style={{ font: '600 14px/1 var(--f-mono)', color: 'var(--amber)', marginLeft: 10, letterSpacing: 0, verticalAlign: 'top', position: 'relative', top: '.4em' }}>{companies.length}</sup>
        </h1>
        <input className="search" placeholder="Поиск компании…" value={search} onChange={e => setSearch(e.target.value)} />
        {canManage && (
          <button className="btn primary" onClick={() => setCreating(true)}>+ Компания</button>
        )}
      </div>

      <div style={{ display: 'grid', gap: 20, paddingBottom: 48 }}>
        {filtered.map(co => {
          const coUnits = localUnits.filter(u => u.companyId === co.id);
          const trucks = coUnits.filter(u => u.kind === 'truck');
          const trailers = coUnits.filter(u => u.kind === 'trailer');

          const byOwnership = (list: AppUnit[]) => {
            const r: Record<string, { active: AppUnit[]; inactive: AppUnit[] }> = { comp: { active: [], inactive: [] }, own: { active: [], inactive: [] }, rent: { active: [], inactive: [] } };
            for (const u of list) {
              const o = u.ownership || 'comp';
              if (!r[o]) r[o] = { active: [], inactive: [] };
              r[o][u.status === 'active' ? 'active' : 'inactive'].push(u);
            }
            return r;
          };

          const renderUnitRow = (u: AppUnit) => (
            <button key={u.id}
              onClick={() => setDrawerUnit(u)}
              style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', gap: '8px 12px', alignItems: 'center', padding: '10px 14px', borderRadius: 'var(--r-sm)', background: 'var(--bg)', border: '1px solid transparent', cursor: 'pointer', textAlign: 'left', transition: 'border-color .15s' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'transparent'; }}
            >
              <span style={{ fontSize: 16 }}>{KIND_LABEL[u.kind]}</span>
              <span>
                <strong style={{ fontSize: 14 }}>{u.number}</strong>
                {u.driver && <span style={{ color: 'var(--muted)', fontSize: 13, marginLeft: 10 }}>👤 {u.driver}</span>}
              </span>
              <span className={`tag ${u.status === 'active' ? 'ok' : ''}`} style={{ fontSize: 10 }}>{u.status === 'active' ? 'актив.' : 'неакт.'}</span>
            </button>
          );

          const renderKind = (list: AppUnit[], kindLabel: string) => {
            if (!list.length) return null;
            const byOwn = byOwnership(list);
            return (
              <div key={kindLabel} style={{ marginBottom: 12 }}>
                <h4 style={{ font: '600 13px/1 var(--f-mono)', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--muted)', margin: '12px 0 8px' }}>{kindLabel} ({list.length})</h4>
                {Object.entries(OWNERSHIP_LABEL).map(([key, ownLabel]) => {
                  const ow = byOwn[key];
                  if (!ow || (ow.active.length + ow.inactive.length === 0)) return null;
                  return (
                    <div key={key} style={{ marginBottom: 8 }}>
                      <div style={{ font: '600 12px/1 var(--f-mono)', color: 'var(--dim)', textTransform: 'uppercase', marginBottom: 6 }}>{ownLabel}</div>
                      {ow.active.length > 0 && (
                        <div style={{ marginBottom: 6 }}>
                          <div style={{ fontSize: 11, color: 'var(--sage)', marginBottom: 4 }}>Активные</div>
                          <div style={{ display: 'grid', gap: 4 }}>{ow.active.map(renderUnitRow)}</div>
                        </div>
                      )}
                      {ow.inactive.length > 0 && (
                        <div>
                          <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>Неактивные</div>
                          <div style={{ display: 'grid', gap: 4 }}>{ow.inactive.map(renderUnitRow)}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          };

          return (
            <div key={co.id} style={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: 'clamp(14px,2vw,22px)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                <div>
                  <h2 style={{ font: '700 20px/1.2 var(--f-display)', letterSpacing: '-.025em', margin: '0 0 6px' }}>{co.name}</h2>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {co.usdot && <span className="mono muted">USDOT: {co.usdot}</span>}
                    {co.mc && <span className="mono muted">MC: {co.mc}</span>}
                    {co.address && <span className="mono muted">{co.address}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {canWrite && <button className="btn sm" onClick={() => setAddUnitCompanyId(co.id)}>+ Юнит</button>}
                  {canManage && <button className="btn sm ghost" onClick={() => setEditing(co)}>Редакт.</button>}
                </div>
              </div>
              {coUnits.length === 0 ? (
                <p className="note">Нет юнитов</p>
              ) : (
                <>
                  {renderKind(trucks, 'Траки')}
                  {renderKind(trailers, 'Трейлеры')}
                </>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <div className="empty"><strong>Компании не найдены</strong></div>}
      </div>

      {editing && <EditModal company={editing} onClose={() => setEditing(null)} onSaved={handleSaved} />}
      {creating && <CreateModal onClose={() => setCreating(false)} onCreated={handleCreated} />}

      {drawerUnit && drawerCompany && (
        <UnitDrawer
          unit={drawerUnit}
          company={drawerCompany}
          me={me}
          onClose={() => setDrawerUnit(null)}
          onRefresh={async () => {
            await refresh();
            const st = await fetch('/api/state').then(r=>r.json()).catch(()=>null);
            if (st?.units) {
              const fresh: AppUnit = st.units.find((u: AppUnit) => u.id === drawerUnit.id);
              if (fresh) setDrawerUnit(fresh);
            }
          }}
        />
      )}

      {addUnitCompanyId && (
        <AddUnitDrawer
          companies={companies as unknown as AppCompany[]}
          preCompanyId={addUnitCompanyId}
          onClose={() => setAddUnitCompanyId(null)}
          onDone={async (id) => {
            setAddUnitCompanyId(null);
            await refresh();
            const st = await fetch('/api/state').then(r => r.json()).catch(() => null);
            if (st?.units) {
              const fresh: AppUnit = st.units.find((u: AppUnit) => u.id === id);
              if (fresh) setDrawerUnit(fresh);
            }
          }}
        />
      )}
    </div>
  );
}
