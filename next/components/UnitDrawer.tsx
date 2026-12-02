'use client';
import { useState, useEffect, useCallback } from 'react';
import { AppUnit, AppCompany, AppUser } from '@/hooks/useAppState';

const FIELDS: [string, string][] = [
  ['driver','Водитель'],['vin','VIN'],['make','Марка'],['year','Год'],
  ['fuelType','Тип топлива'],['plate','Гос. номер'],['inService','Дата ввода'],
  ['grossWeight','Полная масса'],['axles','Число осей'],['unladenWeight','Снаряж. масса'],
  ['color','Цвет'],['purchaseType','Тип покупки'],['equipProvider','Поставщик'],
  ['ifta','Вкл. в IFTA'],['iftaSticker','IFTA Стикер №'],['hutSticker','HUT Стикер №'],
  ['tolls','Платн. дороги/PrePass'],['notes','Заметки'],['annInsp','ANN INSP'],
  ['curMileage','Тек. пробег'],['trailerAnn','Trailer ANN'],['pti','PTI'],
];

const OIL_FIELDS: [string, string][] = [
  ['nextOil','След. замена'],['nextDue','Следующий срок'],
  ['lastPmDate','Дата посл. ТО'],['lastPmMileage','Пробег посл. ТО'],
];

const PTI_OPTS = ['','Done','N/A','Asked','At home','At UGL'];
const DATEK: Record<string, boolean> = { annInsp: true, lastPmDate: true, trailerAnn: true, inService: true };
const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

type Tab = 'general' | 'oil' | 'photos' | 'docs';

interface Doc { name: string; url?: string; cat?: string }

interface Props {
  unit: AppUnit;
  company: AppCompany;
  me: AppUser;
  onClose: () => void;
  onRefresh: () => void;
}

export default function UnitDrawer({ unit: initialUnit, company, me, onClose, onRefresh }: Props) {
  const [unit, setUnit] = useState(initialUnit);
  const [tab, setTab] = useState<Tab>('general');
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [editState, setEditState] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState(false);

  const canWrite = me.role === 'owner' || (me.perms?.write ?? true);
  const canDelete = me.role === 'owner' || me.perms?.unitDelete;

  useEffect(() => {
    requestAnimationFrame(() => setOpen(true));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleClose() {
    setOpen(false);
    setTimeout(onClose, 220);
  }

  const getv = useCallback((k: string) => {
    if (k === 'driver') return unit.driver || '';
    return (unit.info || {})[k] || '';
  }, [unit]);

  const fmtDate = (v: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    return m ? m[3] + '.' + m[2] + '.' + m[1] : (v || '');
  };
  const shown = (k: string) => {
    if (k === 'plate') return (getv('plate') || '') + (getv('state') ? ' ' + getv('state') : '');
    return DATEK[k] ? fmtDate(getv(k)) : getv(k);
  };

  async function saveField(k: string, val: string, state?: string) {
    setSaving(true);
    const payload = k === 'driver' ? { driver: val } : { info: { [k]: val, ...(state !== undefined ? { state } : {}) } };
    const res = await fetch(`/api/units/${unit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setUnit(u => ({
        ...u,
        driver: k === 'driver' ? val : u.driver,
        info: { ...u.info, ...( k !== 'driver' ? { [k]: val, ...(state !== undefined ? { state } : {}) } : {}) },
      }));
      setEditKey(null);
      onRefresh();
    }
  }

  async function toggleStatus() {
    const to = unit.status === 'active' ? 'inactive' : 'active';
    if (!confirm(`Перенести «${unit.number}» в ${to}?`)) return;
    const res = await fetch(`/api/units/${unit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: to }),
    });
    if (res.ok) { setUnit(u => ({ ...u, status: to })); onRefresh(); }
  }

  async function uploadDocs(files: File[], cat: string) {
    setUploading(true);
    for (const f of files) {
      if (f.size > 25 * 1024 * 1024) { alert(f.name + ': больше 25 МБ'); continue; }
      try {
        const data = await new Promise<string>((res, rej) => {
          const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(f);
        });
        const up = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, name: f.name }) });
        const { url } = await up.json();
        await fetch(`/api/units/${unit.id}/docs`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: f.name, url, cat }),
        });
      } catch {}
    }
    // refresh unit
    const st = await fetch('/api/state').then(r => r.json()).catch(() => null);
    if (st) {
      const fresh = st.units?.find((u: AppUnit) => u.id === unit.id);
      if (fresh) setUnit(fresh);
    }
    setUploading(false);
    onRefresh();
  }

  async function deleteDoc(url: string) {
    if (!confirm('Удалить?')) return;
    await fetch(`/api/units/${unit.id}/docs`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    setUnit(u => ({ ...u, docs: (u.docs as Doc[] || []).filter(d => d.url !== url) }));
    onRefresh();
  }

  const docs: Doc[] = (unit.docs as Doc[] || []).filter(d => d && d.name);
  const photos = docs.filter(d => d.cat === 'photo');
  const files = docs.filter(d => d.cat !== 'photo');
  const isImg = (n: string) => /\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(n || '');
  const isPdf = (n: string) => /\.pdf$/i.test(n || '');

  const generalFields = unit.kind === 'truck'
    ? FIELDS.filter(f => f[0] !== 'trailerAnn' && f[0] !== 'pti')
    : FIELDS;

  function FieldCard({ fieldKey, label }: { fieldKey: string; label: string }) {
    if (editKey === fieldKey && fieldKey === 'plate') {
      return (
        <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 14px', background: 'color-mix(in srgb,var(--sage) 6%,transparent)' }}>
          <div className="mono muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>{label}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
            <input className="in" defaultValue={getv('plate')} onChange={e => setEditVal(e.target.value)} placeholder="Номер" />
            <select className="in" defaultValue={getv('state')} onChange={e => setEditState(e.target.value)} style={{ width: 90 }}>
              <option value="">— штат —</option>
              {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="row" style={{ gap: 6, marginTop: 8 }}>
            <button className="btn sm primary" disabled={saving} onClick={() => saveField('plate', editVal, editState)}>✓</button>
            <button className="btn sm ghost" onClick={() => setEditKey(null)}>✕</button>
          </div>
        </div>
      );
    }
    if (editKey === fieldKey) {
      let inp;
      if (fieldKey === 'pti') {
        inp = (
          <select className="in" defaultValue={getv(fieldKey)} onChange={e => setEditVal(e.target.value)}>
            {PTI_OPTS.map(o => <option key={o} value={o}>{o || '—'}</option>)}
          </select>
        );
      } else if (DATEK[fieldKey]) {
        inp = <input className="in" type="date" defaultValue={getv(fieldKey)} onChange={e => setEditVal(e.target.value)} />;
      } else {
        inp = <input className="in" type="text" maxLength={120} defaultValue={getv(fieldKey)} onChange={e => setEditVal(e.target.value)} />;
      }
      return (
        <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 14px', background: 'color-mix(in srgb,var(--sage) 6%,transparent)' }}>
          <div className="mono muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: 4 }}>{label}</div>
          {inp}
          <div className="row" style={{ gap: 6, marginTop: 8 }}>
            <button className="btn sm primary" disabled={saving} onClick={() => saveField(fieldKey, editVal)}>✓</button>
            <button className="btn sm ghost" onClick={() => setEditKey(null)}>✕</button>
          </div>
        </div>
      );
    }
    return (
      <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 14px', background: 'color-mix(in srgb,var(--sage) 6%,transparent)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 4 }}>
          <div className="mono muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div>
          {canWrite && <button className="btn sm ghost" style={{ padding: '2px 8px', lineHeight: 1 }} onClick={() => { setEditKey(fieldKey); setEditVal(getv(fieldKey)); setEditState(getv('state')); }}>✎</button>}
        </div>
        <div style={{ fontWeight: 700, fontSize: 15, wordBreak: 'break-word' }}>{shown(fieldKey) || '—'}</div>
      </div>
    );
  }

  const TABS: [Tab, string][] = [
    ['general','Общее'], ['oil','Замены масла'], ['photos',`Фото${photos.length ? ` (${photos.length})` : ''}`],
    ['docs',`Документы${files.length ? ` (${files.length})` : ''}`],
  ];

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', justifyContent: 'flex-end', background: open ? 'rgba(0,0,0,.45)' : 'rgba(0,0,0,0)', transition: 'background .22s ease' }}
      onClick={handleClose}
    >
      <div
        style={{ width: 'clamp(320px,50vw,680px)', maxWidth: '100%', height: '100%', background: 'var(--panel)', borderLeft: '1px solid var(--line)', boxShadow: '-18px 0 50px rgba(0,0,0,.4)', overflowY: 'auto', padding: '18px clamp(16px,2.4vw,28px) 32px', transform: open ? 'translateX(0)' : 'translateX(100%)', transition: 'transform .22s ease' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, position: 'sticky', top: 0, background: 'var(--panel)', paddingBlock: '4px 10px', zIndex: 1 }}>
          <h2 style={{ margin: 0, font: '800 26px/1 var(--f-display)' }}>{unit.number}</h2>
          <button className="btn sm ghost" style={{ fontSize: 16, lineHeight: 1, padding: '6px 12px' }} onClick={handleClose}>✕</button>
        </div>

        {/* Tags */}
        <div className="row" style={{ gap: 10, alignItems: 'center', marginBottom: 14 }}>
          <span className={`tag ${unit.status === 'active' ? 'ok' : ''}`}>{unit.status === 'active' ? 'активен' : 'неактивен'}</span>
          <span className="mono muted">{unit.kind === 'truck' ? 'трак' : 'трейлер'}</span>
          <span className="mono muted">{company.name}</span>
          {canWrite && (
            <button className="btn sm ghost" style={{ marginLeft: 'auto', color: unit.status === 'active' ? 'var(--amber)' : 'var(--sage)' }} onClick={toggleStatus}>
              {unit.status === 'active' ? 'Сделать неактивным' : 'Сделать активным'}
            </button>
          )}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--line)', margin: '4px 0 16px', flexWrap: 'wrap' }}>
          {TABS.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)} style={{ border: 0, background: 'none', color: tab === k ? 'var(--fg)' : 'var(--muted)', font: '600 14px/1 var(--f-body)', padding: '9px 12px', borderBottom: tab === k ? '2px solid var(--amber)' : '2px solid transparent', cursor: 'pointer' }}>
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {tab === 'general' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 12 }}>
            {generalFields.map(([k, label]) => <FieldCard key={k} fieldKey={k} label={label} />)}
          </div>
        )}

        {tab === 'oil' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 12 }}>
            {OIL_FIELDS.map(([k, label]) => <FieldCard key={k} fieldKey={k} label={label} />)}
          </div>
        )}

        {tab === 'photos' && (
          <div>
            {canWrite && (
              <div style={{ marginBottom: 14 }}>
                <label className="btn" style={{ cursor: 'pointer' }}>
                  {uploading ? '…' : '+ добавить фото'}
                  <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => { const f = Array.from(e.target.files || []); e.target.value = ''; if (f.length) uploadDocs(f, 'photo'); }} />
                </label>
              </div>
            )}
            {photos.length === 0 ? (
              <p className="note">Пока нет фото.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 12 }}>
                {photos.map(d => (
                  <div key={d.url || d.name} style={{ border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden', background: 'var(--panel-2)' }}>
                    {d.url ? (
                      <a href={d.url} target="_blank" rel="noopener">
                        <img src={d.url} loading="lazy" alt={d.name} style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }} />
                      </a>
                    ) : <div style={{ height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 12 }}>нет файла</div>}
                    <div style={{ padding: '7px 9px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="mono muted" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                      {canDelete && d.url && <button className="btn sm ghost danger" onClick={() => deleteDoc(d.url!)}>✕</button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'docs' && (
          <div>
            {canWrite && (
              <div style={{ marginBottom: 14 }}>
                <label className="btn" style={{ cursor: 'pointer' }}>
                  {uploading ? '…' : '+ загрузить документ'}
                  <input type="file" accept="application/pdf,image/*" multiple style={{ display: 'none' }} onChange={e => { const f = Array.from(e.target.files || []); e.target.value = ''; if (f.length) uploadDocs(f, 'doc'); }} />
                </label>
              </div>
            )}
            {files.length === 0 ? (
              <p className="note">Пока нет документов.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 14 }}>
                {files.map(d => (
                  <div key={d.url || d.name} style={{ border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden', background: 'var(--panel-2)' }}>
                    {d.url && isPdf(d.name) ? (
                      <a href={d.url} target="_blank" rel="noopener" style={{ display: 'block', position: 'relative' }}>
                        <iframe src={d.url + '#toolbar=0&navpanes=0&view=FitH'} style={{ width: '100%', height: 170, border: 0, pointerEvents: 'none', background: '#fff' }} />
                        <span style={{ position: 'absolute', top: 8, right: 8, background: '#b4232f', color: '#fff', fontSize: 11, padding: '2px 7px', borderRadius: 4 }}>PDF</span>
                      </a>
                    ) : d.url && isImg(d.name) ? (
                      <a href={d.url} target="_blank" rel="noopener">
                        <img src={d.url} loading="lazy" alt={d.name} style={{ width: '100%', height: 170, objectFit: 'cover', display: 'block' }} />
                      </a>
                    ) : (
                      <div style={{ height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13 }}>{d.url ? 'файл' : 'нет файла'}</div>
                    )}
                    <div style={{ padding: '10px 12px' }}>
                      <div className="mono" style={{ fontSize: 12, wordBreak: 'break-all', marginBottom: 8 }}>{d.name}</div>
                      {d.url && (
                        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                          <a className="btn sm" href={d.url} target="_blank" rel="noopener">Открыть</a>
                          <a className="btn sm ghost" href={d.url} download={d.name}>Скачать</a>
                          {canDelete && <button className="btn sm ghost danger" onClick={() => deleteDoc(d.url!)}>Удалить</button>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
