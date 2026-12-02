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

const OWN_LABELS: Record<string, string> = { own: 'Оператор-владелец', rent: 'Аренда/Лизинг', comp: 'Компания' };

function ChoiceCard({ label, sub, onClick }: { label: string; sub: string; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onClick}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center',
        gap: 6, minHeight: 92, padding: '20px 22px',
        border: '1px solid var(--line,#2a2a2a)', borderRadius: 14,
        background: hover ? 'color-mix(in srgb,var(--sage,#8fb98f) 16%,transparent)' : 'color-mix(in srgb,var(--sage,#8fb98f) 7%,transparent)',
        cursor: 'pointer', textAlign: 'left', color: 'var(--fg,#eee)', transition: 'background .15s',
      }}
    >
      <span style={{ fontSize: 19, fontWeight: 700 }}>{label}</span>
      <span className="mono muted" style={{ fontSize: 13 }}>{sub}</span>
    </button>
  );
}

function ChoiceGrid({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 14, marginTop: 4 }}>{children}</div>;
}

function Crumb({ parts, onBack }: { parts: string[]; onBack?: () => void }) {
  return (
    <div className="row" style={{ alignItems: 'center', gap: 10, margin: '0 0 18px', flexWrap: 'wrap' }}>
      {onBack && <button className="btn sm ghost" type="button" onClick={onBack}>← назад</button>}
      <span className="mono muted" style={{ fontSize: 13 }}>{parts.join('  ›  ')}</span>
    </div>
  );
}

function CompanyDetail({ company, units, me, onBack, onOpenUnit, onAddUnit }: {
  company: DbCompany; units: AppUnit[]; me: AppUser;
  onBack: () => void; onOpenUnit: (u: AppUnit) => void; onAddUnit: (companyId: string) => void;
}) {
  const [kindTab, setKindTab] = useState<'truck' | 'trailer' | null>(null);
  const [ownTab, setOwnTab] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'active' | 'inactive' | null>(null);

  const trucks = units.filter(u => u.kind === 'truck');
  const trailers = units.filter(u => u.kind === 'trailer');
  const canWrite = me.role === 'owner' || (me.perms?.write ?? true);

  const infoLines = [
    company.address || null,
    [company.usdot ? 'USDOT: ' + company.usdot : null, company.mc ? 'MC: ' + company.mc : null].filter(Boolean).join('  ·  ') || null,
  ].filter(Boolean) as string[];

  const unitRow = (u: AppUnit) => (
    <button key={u.id}
      onClick={() => onOpenUnit(u)}
      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', border: '1px solid var(--line,#2a2a2a)', borderRadius: 10, background: 'var(--panel,#141414)', cursor: 'pointer', textAlign: 'left' }}
    >
      <strong style={{ flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.number}</strong>
      {u.driver && <span className="mono muted" style={{ flex: '0 1 36%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.driver}</span>}
      <span className={`tag ${u.status === 'active' ? 'ok' : ''}`}>{u.status === 'active' ? 'активен' : 'неактивен'}</span>
      <span className="mono muted" style={{ opacity: .6 }}>›</span>
    </button>
  );

  let body: React.ReactNode;
  if (!kindTab) {
    body = (
      <>
        <h3 style={{ margin: '0 0 14px' }}>Что выбираем?</h3>
        <ChoiceGrid>
          <ChoiceCard label="Траки" sub={'всего ' + trucks.length} onClick={() => { setKindTab('truck'); setOwnTab(null); setStatusTab(null); }} />
          <ChoiceCard label="Трейлеры" sub={'всего ' + trailers.length} onClick={() => { setKindTab('trailer'); setOwnTab(null); setStatusTab(null); }} />
        </ChoiceGrid>
      </>
    );
  } else {
    const kindList = kindTab === 'truck' ? trucks : trailers;
    const kindLabel = kindTab === 'truck' ? 'Траки' : 'Трейлеры';
    const ownCount = (own: string) => kindList.filter(u => (u.ownership || 'comp') === own).length;
    if (!ownTab) {
      body = (
        <>
          <Crumb parts={[kindLabel]} onBack={() => setKindTab(null)} />
          <h3 style={{ margin: '0 0 14px' }}>Тип владения</h3>
          <ChoiceGrid>
            {Object.entries(OWN_LABELS).map(([k, lbl]) => (
              <ChoiceCard key={k} label={lbl} sub={ownCount(k) + ' шт.'} onClick={() => { setOwnTab(k); setStatusTab(null); }} />
            ))}
          </ChoiceGrid>
        </>
      );
    } else {
      const ownList = kindList.filter(u => (u.ownership || 'comp') === ownTab);
      const active = ownList.filter(u => u.status === 'active').sort((a, b) => a.number.localeCompare(b.number, 'ru'));
      const inactive = ownList.filter(u => u.status !== 'active').sort((a, b) => a.number.localeCompare(b.number, 'ru'));
      if (!statusTab) {
        body = (
          <>
            <Crumb parts={[kindLabel, OWN_LABELS[ownTab]]} onBack={() => setOwnTab(null)} />
            <h3 style={{ margin: '0 0 14px' }}>Статус</h3>
            <ChoiceGrid>
              <ChoiceCard label="Активные" sub={active.length + ' шт.'} onClick={() => setStatusTab('active')} />
              <ChoiceCard label="Неактивные" sub={inactive.length + ' шт.'} onClick={() => setStatusTab('inactive')} />
            </ChoiceGrid>
          </>
        );
      } else {
        const shown = statusTab === 'inactive' ? inactive : active;
        body = (
          <>
            <Crumb parts={[kindLabel, OWN_LABELS[ownTab], statusTab === 'inactive' ? 'Неактивные' : 'Активные']} onBack={() => setStatusTab(null)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>{statusTab === 'inactive' ? 'Неактивные' : 'Активные'}</h3>
              <span className="mono muted">{shown.length} шт.</span>
            </div>
            {shown.length
              ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: statusTab === 'inactive' ? .75 : 1 }}>{shown.map(unitRow)}</div>
              : <p className="note">{statusTab === 'inactive' ? 'Неактивных нет.' : 'Активных нет.'}</p>
            }
            {canWrite && (
              <button className="btn ghost" style={{ marginTop: 16 }} onClick={() => onAddUnit(company.id)}>+ добавить</button>
            )}
          </>
        );
      }
    }
  }

  return (
    <div>
      <div className="row" style={{ alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <button className="btn sm ghost" type="button" onClick={onBack}>← компании</button>
      </div>
      <h2 className="big" style={{ margin: '0 0 6px' }}>{company.name}</h2>
      {infoLines.length > 0 && (
        <div className="mono muted" style={{ margin: '-6px 0 16px', display: 'flex', flexDirection: 'column', gap: 3 }}>
          {infoLines.map((t, i) => <div key={i}>{t}</div>)}
        </div>
      )}
      <div style={{ marginTop: 8 }}>{body}</div>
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
  const [selectedCompany, setSelectedCompany] = useState<DbCompany | null>(null);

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

  if (selectedCompany) {
    const coUnits = localUnits.filter(u => u.companyId === selectedCompany.id);
    return (
      <div>
        <CompanyDetail
          company={selectedCompany}
          units={coUnits}
          me={me}
          onBack={() => setSelectedCompany(null)}
          onOpenUnit={u => setDrawerUnit(u)}
          onAddUnit={id => setAddUnitCompanyId(id)}
        />
        {drawerUnit && drawerCompany && (
          <UnitDrawer unit={drawerUnit} company={drawerCompany} me={me}
            onClose={() => setDrawerUnit(null)}
            onRefresh={async () => {
              await refresh();
              const st = await fetch('/api/state').then(r=>r.json()).catch(()=>null);
              if (st?.units) { const fresh: AppUnit = st.units.find((u: AppUnit) => u.id === drawerUnit.id); if (fresh) setDrawerUnit(fresh); }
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
              if (st?.units) { const fresh: AppUnit = st.units.find((u: AppUnit) => u.id === id); if (fresh) setDrawerUnit(fresh); }
            }}
          />
        )}
      </div>
    );
  }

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

      <div style={{ display: 'grid', gap: 12, paddingBottom: 48 }}>
        {filtered.map(co => {
          const coUnits = localUnits.filter(u => u.companyId === co.id);
          return (
            <button key={co.id}
              onClick={() => setSelectedCompany(co)}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 'clamp(14px,2vw,22px)', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', cursor: 'pointer', textAlign: 'left', transition: 'border-color .15s' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--sage,#8fb98f)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)'; }}
            >
              <div>
                <div style={{ font: '700 20px/1.2 var(--f-display)', letterSpacing: '-.025em', marginBottom: 4 }}>{co.name}</div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {co.usdot && <span className="mono muted">USDOT: {co.usdot}</span>}
                  {co.mc && <span className="mono muted">MC: {co.mc}</span>}
                  <span className="mono muted">{coUnits.length} юнитов</span>
                </div>
              </div>
              <span className="mono muted" style={{ opacity: .5, fontSize: 20 }}>›</span>
            </button>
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
