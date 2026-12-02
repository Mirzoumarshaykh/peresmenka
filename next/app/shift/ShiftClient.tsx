'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppUser } from '@/hooks/useAppState';

interface CheckItem { id: string; label: string }
interface Handover {
  id: string; by: string; at: number; to: string | null; note: string;
  items: Array<{ taskId: string; title: string; text: string }>;
}

interface Props {
  me: AppUser;
  onShift: boolean;
  myShiftStart: number | null;
  users: Array<{ id: string; name: string; color: string }>;
  checklist: CheckItem[];
  handovers: Handover[];
  userMap: Record<string, string>;
}

function rel(ts: number) {
  const m = (Date.now() - ts) / 60000;
  if (m < 1) return 'только что';
  if (m < 60) return Math.floor(m) + ' мин назад';
  const hh = m / 60;
  if (hh < 24) return Math.floor(hh) + ' ч назад';
  return Math.floor(hh / 24) + ' д назад';
}

function dur(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const hh = Math.floor(m / 60);
  if (hh) return hh + ' ч ' + (m % 60) + ' мин';
  return m + ' мин';
}

export default function ShiftClient({ me, onShift, myShiftStart, users, checklist, handovers, userMap }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showHandover, setShowHandover] = useState(false);
  const [hoNote, setHoNote] = useState('');
  const [hoTo, setHoTo] = useState('');
  const [hoItems, setHoItems] = useState<Record<string, string>>({});
  const [hoErr, setHoErr] = useState('');
  const [hoSubmitting, setHoSubmitting] = useState(false);

  async function startShift() {
    setBusy(true);
    await fetch('/api/shift/start', { method: 'POST' });
    setBusy(false);
    router.refresh();
  }

  async function stopShift() {
    setBusy(true);
    await fetch('/api/shift/stop', { method: 'POST' });
    setBusy(false);
    router.refresh();
  }

  async function submitHandover(e: React.FormEvent) {
    e.preventDefault();
    setHoErr(''); setHoSubmitting(true);
    const items = checklist.map(it => ({ taskId: it.id, text: hoItems[it.id] || '' })).filter(x => x.text);
    const res = await fetch('/api/shift/handover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: hoTo || null, note: hoNote, items }),
    });
    setHoSubmitting(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setHoErr(d.error || 'Ошибка'); return;
    }
    setShowHandover(false); setHoNote(''); setHoTo(''); setHoItems({});
    router.refresh();
  }

  const duration = onShift && myShiftStart ? dur(Date.now() - myShiftStart) : null;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <h1 className="big" style={{ fontSize: 'clamp(46px,7vw,92px)' }}>
          {onShift ? <><em style={{ color: 'var(--sage)' }}>на смене</em>.</> : <>не на смене.</>}
        </h1>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`shift-pill ${onShift ? 'on' : ''}`}>
            <i />{onShift ? 'активна' : 'неактивна'}
          </span>
          {onShift ? (
            <>
              <button className="btn ghost" disabled={busy} onClick={stopShift}>Завершить смену</button>
              <button className="btn primary" onClick={() => setShowHandover(true)}>Сдать смену</button>
            </>
          ) : (
            <button className="btn sage" disabled={busy} onClick={startShift}>Начать смену</button>
          )}
        </div>
      </div>

      {onShift && duration && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
          <div style={{ background: 'var(--panel)', borderRadius: 'var(--r-md)', padding: '14px 20px' }}>
            <span className="mono muted" style={{ display: 'block', marginBottom: 6 }}>Длительность</span>
            <strong style={{ fontSize: 20 }}>{duration}</strong>
          </div>
          {myShiftStart && (
            <div style={{ background: 'var(--panel)', borderRadius: 'var(--r-md)', padding: '14px 20px' }}>
              <span className="mono muted" style={{ display: 'block', marginBottom: 6 }}>Началась</span>
              <strong style={{ fontSize: 20 }}>{rel(myShiftStart)}</strong>
            </div>
          )}
        </div>
      )}

      {/* Handover form */}
      {showHandover && (
        <div className="dlg-overlay" onClick={() => setShowHandover(false)}>
          <div className="dlg wide" onClick={e => e.stopPropagation()} style={{ maxHeight: '90vh' }}>
            <div className="dlg-head">
              <h2>Сдать смену</h2>
              <button className="x" onClick={() => setShowHandover(false)}>✕</button>
            </div>
            <form onSubmit={submitHandover} style={{ display: 'grid', gap: 16 }}>
              <div className="field">
                <span>Кому передаю</span>
                <select className="in" value={hoTo} onChange={e => setHoTo(e.target.value)}>
                  <option value="">— общая очередь —</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              <div className="field">
                <span>Заметка</span>
                <textarea className="in" value={hoNote} onChange={e => setHoNote(e.target.value)} placeholder="Что важно знать следующему..." rows={3} />
              </div>
              {checklist.length > 0 && (
                <div>
                  <p className="mono muted" style={{ marginBottom: 10 }}>Чек-лист заданий</p>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {checklist.map(item => (
                      <div key={item.id} className="check">
                        <p>{item.label}</p>
                        <input
                          className="in" style={{ flex: '1 1 200px', minWidth: 0 }}
                          placeholder="Статус / комментарий"
                          value={hoItems[item.id] || ''}
                          onChange={e => setHoItems(prev => ({ ...prev, [item.id]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {hoErr && <p style={{ color: 'var(--red)' }}>{hoErr}</p>}
              <div className="row end">
                <button type="button" className="btn ghost" onClick={() => setShowHandover(false)}>Отмена</button>
                <button type="submit" className="btn primary" disabled={hoSubmitting}>
                  {hoSubmitting ? '…' : 'Сдать смену'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recent handovers */}
      {handovers.length > 0 && (
        <section>
          <h2 className="sect-title" style={{ marginTop: 32 }}>Последние пересменки</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {handovers.map(ho => (
              <div key={ho.id} style={{ background: 'var(--panel)', borderRadius: 'var(--r-md)', padding: '14px 18px', display: 'grid', gap: 8 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{userMap[ho.by] || ho.by}</strong>
                    {ho.to && <span className="muted" style={{ marginLeft: 8 }}>→ {userMap[ho.to] || ho.to}</span>}
                  </div>
                  <span className="mono muted">{rel(ho.at)}</span>
                </div>
                {ho.note && <p style={{ color: 'var(--muted)', fontSize: 14 }}>{ho.note}</p>}
                {ho.items && ho.items.length > 0 && (
                  <details style={{ marginTop: 4 }}>
                    <summary className="note">Задания ({ho.items.length})</summary>
                    <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
                      {ho.items.map((it, i) => (
                        <div key={i} style={{ fontSize: 13, display: 'flex', gap: 10 }}>
                          <span style={{ color: 'var(--muted)' }}>{it.title}:</span>
                          <span>{it.text}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
