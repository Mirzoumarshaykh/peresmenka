'use client';
import { useState, useEffect } from 'react';
import { AppCompany } from '@/hooks/useAppState';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];
const FUEL_TYPES = ['Diesel','Gasoline','Propane','CNG','Electric','Hybrid'];
const PURCHASE_TYPES = ['','N/A','Company owned/Paid Off','Rental','Leased','Lease to own','Financed'];

interface Props {
  companies: AppCompany[];
  preCompanyId?: string;
  onClose: () => void;
  onDone: (id: string) => void;
}

export default function AddUnitDrawer({ companies, preCompanyId, onClose, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const [kind, setKind] = useState<'truck'|'trailer'>('truck');
  const [companyId, setCompanyId] = useState(preCompanyId || '');
  const [number, setNumber] = useState('');
  const [inService, setInService] = useState('');
  const [vin, setVin] = useState('');
  const [plate, setPlate] = useState('');
  const [state, setState] = useState('');
  const [make, setMake] = useState('');
  const [year, setYear] = useState('');
  const [fuelType, setFuelType] = useState('Diesel');
  const [grossWeight, setGrossWeight] = useState('80000');
  const [axles, setAxles] = useState('3');
  const [unladenWeight, setUnladenWeight] = useState('0');
  const [color, setColor] = useState('');
  const [ownership, setOwnership] = useState<'comp'|'own'|'rent'>('comp');
  const [ifta, setIfta] = useState(false);
  const [purchaseType, setPurchaseType] = useState('');
  const [equipProvider, setEquipProvider] = useState('');
  const [tolls, setTolls] = useState('');
  const [iftaSticker, setIftaSticker] = useState('');
  const [hutSticker, setHutSticker] = useState('');
  const [notes, setNotes] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) { setErr('Выбери компанию.'); return; }
    if (!number.trim()) { setErr('Укажи Юнит №.'); return; }
    setSaving(true); setErr('');
    const info: Record<string, string> = {
      vin, make, year, fuelType, state, country: 'US', grossWeight, axles, unladenWeight,
      color, inService, plate, purchaseType, equipProvider, ifta: ifta ? 'yes' : '',
      tolls, iftaSticker, hutSticker, notes,
    };
    const res = await fetch('/api/units', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId, kind, number: number.trim(), ownership, status: 'active', info }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setErr(d.error || 'Ошибка'); setSaving(false); return;
    }
    const { id: newId } = await res.json();
    // Upload pending photos
    for (const f of pendingPhotos) {
      try {
        const data = await new Promise<string>((rs, rj) => { const r = new FileReader(); r.onload = () => rs(r.result as string); r.onerror = rj; r.readAsDataURL(f); });
        const up = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, name: f.name }) });
        const { url } = await up.json();
        await fetch(`/api/units/${newId}/docs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name, url, cat: 'photo' }) });
      } catch {}
    }
    setSaving(false);
    onDone(newId);
  }

  const fld = (label: string, inp: React.ReactNode) => (
    <div className="field" key={label}>
      <span>{label}</span>
      {inp}
    </div>
  );

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', justifyContent: 'flex-end', background: open ? 'rgba(0,0,0,.45)' : 'rgba(0,0,0,0)', transition: 'background .22s ease' }}
      onClick={handleClose}
    >
      <div
        style={{ width: 'clamp(320px,56vw,760px)', maxWidth: '100%', height: '100%', background: 'var(--panel)', borderLeft: '1px solid var(--line)', boxShadow: '-18px 0 50px rgba(0,0,0,.4)', overflowY: 'auto', padding: 0, transform: open ? 'translateX(0)' : 'translateX(100%)', transition: 'transform .22s ease' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, position: 'sticky', top: 0, background: 'var(--panel)', padding: '18px clamp(16px,2.4vw,28px) 12px', zIndex: 2, borderBottom: '1px solid var(--line)' }}>
          <h2 style={{ margin: 0, font: '800 24px/1 var(--f-display)' }}>Добавить юнит</h2>
          <button className="btn sm ghost" style={{ fontSize: 16, padding: '6px 12px' }} onClick={handleClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 'clamp(16px,2.4vw,28px)', paddingBottom: 90, display: 'grid', gap: 16 }}>
          <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>Данные юнита</h3>
          <div className="grid2">
            {fld('Тип', <select className="in" value={kind} onChange={e => setKind(e.target.value as 'truck'|'trailer')}><option value="truck">Трак</option><option value="trailer">Трейлер</option></select>)}
            {fld('Оператор *', <select className="in" value={companyId} onChange={e => setCompanyId(e.target.value)}><option value="">— выбрать —</option>{companies.sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>)}
            {fld('Юнит № *', <input className="in" value={number} onChange={e => setNumber(e.target.value)} placeholder="Юнит №" />)}
            {fld('Дата ввода', <input className="in" type="date" value={inService} onChange={e => setInService(e.target.value)} />)}
            {fld('VIN #', <input className="in" value={vin} onChange={e => setVin(e.target.value)} placeholder="VIN #" />)}
          </div>
          <div className="grid2">
            {fld('Гос. номер', <input className="in" value={plate} onChange={e => setPlate(e.target.value)} placeholder="Гос. номер" />)}
            {fld('Штат', <select className="in" value={state} onChange={e => setState(e.target.value)}><option value="">— штат —</option>{US_STATES.map(s=><option key={s} value={s}>{s}</option>)}</select>)}
            {fld('Марка', <input className="in" value={make} onChange={e => setMake(e.target.value)} />)}
            {fld('Год', <input className="in" type="number" value={year} onChange={e => setYear(e.target.value)} min={1950} max={2100} placeholder="Год" />)}
            {fld('Тип топлива', <select className="in" value={fuelType} onChange={e => setFuelType(e.target.value)}>{FUEL_TYPES.map(f=><option key={f} value={f}>{f}</option>)}</select>)}
            {fld('Полная масса', <input className="in" type="number" value={grossWeight} onChange={e => setGrossWeight(e.target.value)} />)}
            {fld('Число осей', <input className="in" type="number" value={axles} onChange={e => setAxles(e.target.value)} />)}
            {fld('Снаряж. масса', <input className="in" type="number" value={unladenWeight} onChange={e => setUnladenWeight(e.target.value)} />)}
            {fld('Цвет', <input className="in" value={color} onChange={e => setColor(e.target.value)} />)}
          </div>
          <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>Владение</h3>
          <div className="grid2">
            {fld('Владение', <select className="in" value={ownership} onChange={e => setOwnership(e.target.value as 'comp'|'own'|'rent')}><option value="comp">Компания</option><option value="own">Оператор-владелец</option><option value="rent">Аренда/Лизинг</option></select>)}
          </div>
          {ownership === 'comp' && (
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }}>
              <input type="checkbox" checked={ifta} onChange={e => setIfta(e.target.checked)} />
              <span>Вкл. в IFTA</span>
            </label>
          )}
          <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>Прочее</h3>
          <div className="grid2">
            {fld('Тип покупки', <select className="in" value={purchaseType} onChange={e => setPurchaseType(e.target.value)}>{PURCHASE_TYPES.map(o=><option key={o} value={o}>{o||'Выбрать тип'}</option>)}</select>)}
            {fld('Поставщик', <input className="in" value={equipProvider} onChange={e => setEquipProvider(e.target.value)} />)}
            {fld('Платн. дороги', <input className="in" value={tolls} onChange={e => setTolls(e.target.value)} />)}
          </div>
          <h3 style={{ margin: '4px 0 0', fontSize: 15 }}>Стикеры</h3>
          <div className="grid2">
            {fld('IFTA Стикер #', <input className="in" value={iftaSticker} onChange={e => setIftaSticker(e.target.value)} />)}
            {fld('HUT Стикер #', <input className="in" value={hutSticker} onChange={e => setHutSticker(e.target.value)} />)}
          </div>
          {fld('Заметки', <textarea className="in" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />)}
          {/* Photos */}
          <div>
            <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', marginBottom: 8 }}>
              + фото трака
              <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => { const fl = e.target.files ? Array.from(e.target.files) : []; setPendingPhotos(p => [...p, ...fl.filter(f => f.size <= 25*1024*1024)]); e.target.value = ''; }} />
            </label>
            {pendingPhotos.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {pendingPhotos.map((f, i) => (
                  <div key={i} style={{ fontSize: 12, border: '1px solid var(--line)', borderRadius: 8, padding: '5px 9px', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="mono muted">{f.name}</span>
                    <button type="button" className="btn sm ghost" onClick={() => setPendingPhotos(p => p.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {err && <p style={{ color: 'var(--red)' }}>{err}</p>}
          <div className="row end" style={{ position: 'sticky', bottom: 0, background: 'var(--panel)', paddingBlock: 12, borderTop: '1px solid var(--line)', margin: '0 -clamp(16px,2.4vw,28px)' }}>
            <button type="button" className="btn ghost" onClick={handleClose}>Закрыть</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? '…' : 'Добавить'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
