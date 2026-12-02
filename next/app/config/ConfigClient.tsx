'use client';
import { useState } from 'react';
import { AppUser } from '@/hooks/useAppState';
import { useRouter } from 'next/navigation';

interface CheckItem { id: string; label: string }

interface Props {
  me: AppUser;
  checklist: CheckItem[];
  schedule: Record<string, { start: number; end: number }> | null;
  extendedTaskForm: boolean;
}

const DAYS = [
  { key: 'mon', label: 'Пн' }, { key: 'tue', label: 'Вт' },
  { key: 'wed', label: 'Ср' }, { key: 'thu', label: 'Чт' },
  { key: 'fri', label: 'Пт' }, { key: 'sat', label: 'Сб' },
  { key: 'sun', label: 'Вс' },
];

export default function ConfigClient({ me, checklist: initialChecklist, schedule: initialSchedule, extendedTaskForm: initialExtended }: Props) {
  const router = useRouter();
  const isOwner = me.role === 'owner';

  const [checklist, setChecklist] = useState<CheckItem[]>(initialChecklist);
  const [newItem, setNewItem] = useState('');
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [checklistMsg, setChecklistMsg] = useState('');

  const [extended, setExtended] = useState(initialExtended);
  const [savingForm, setSavingForm] = useState(false);

  const [schedule, setSchedule] = useState<Record<string, { start: number; end: number }>>(
    (initialSchedule as Record<string, { start: number; end: number }>) || {}
  );
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState('');

  async function saveChecklist() {
    setSavingChecklist(true); setChecklistMsg('');
    const res = await fetch('/api/config/checklist', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checklist }),
    });
    setSavingChecklist(false);
    if (res.ok) { setChecklistMsg('Сохранено'); router.refresh(); } else setChecklistMsg('Ошибка');
  }

  async function saveExtended(val: boolean) {
    setSavingForm(true);
    await fetch('/api/config/task-form', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ extendedTaskForm: val }),
    });
    setExtended(val); setSavingForm(false);
    router.refresh();
  }

  async function saveSchedule() {
    setSavingSchedule(true); setScheduleMsg('');
    const res = await fetch('/api/config/schedule', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schedule }),
    });
    setSavingSchedule(false);
    if (res.ok) { setScheduleMsg('Сохранено'); router.refresh(); } else setScheduleMsg('Ошибка');
  }

  return (
    <div style={{ display: 'grid', gap: 36, maxWidth: 720, paddingBottom: 64 }}>
      <h1 style={{ font: '800 clamp(28px,4vw,52px)/.9 var(--f-display)', letterSpacing: '-.04em', margin: 0 }}>настройки.</h1>

      {/* Checklist */}
      <section>
        <h2 className="sect-title">Чек-лист сдачи смены</h2>
        <p className="note" style={{ marginBottom: 16 }}>Пункты, по которым нужно дать апдейт при сдаче смены.</p>
        <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
          {checklist.map((item, i) => (
            <div key={item.id} style={{ display: 'flex', gap: 8, alignItems: 'center', background: 'var(--bg)', borderRadius: 12, padding: '8px 8px 8px 14px' }}>
              <span style={{ flex: 1 }}>{item.label}</span>
              <button className="btn sm ghost danger" onClick={() => setChecklist(cl => cl.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="in" placeholder="Новый пункт…" value={newItem} onChange={e => setNewItem(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && newItem.trim()) { setChecklist(cl => [...cl, { id: Math.random().toString(36).slice(2), label: newItem.trim() }]); setNewItem(''); } }} />
          <button className="btn" onClick={() => { if (newItem.trim()) { setChecklist(cl => [...cl, { id: Math.random().toString(36).slice(2), label: newItem.trim() }]); setNewItem(''); } }}>+</button>
        </div>
        <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn primary" disabled={savingChecklist} onClick={saveChecklist}>{savingChecklist ? '…' : 'Сохранить'}</button>
          {checklistMsg && <span className="note" style={{ color: checklistMsg === 'Сохранено' ? 'var(--sage)' : 'var(--red)' }}>{checklistMsg}</span>}
        </div>
      </section>

      {/* Schedule — owner only */}
      {isOwner && (
        <section>
          <h2 className="sect-title">Расписание смен (ET)</h2>
          <p className="note" style={{ marginBottom: 16 }}>Укажите часы начала и конца смены для каждого дня.</p>
          <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
            {DAYS.map(d => {
              const s = schedule[d.key] || { start: 9, end: 21 };
              return (
                <div key={d.key} style={{ display: 'grid', gridTemplateColumns: '48px 1fr 1fr', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontWeight: 600 }}>{d.label}</span>
                  <div className="field">
                    <span>Начало (ч)</span>
                    <input className="in" type="number" min={0} max={23} value={s.start} onChange={e => setSchedule(sc => ({ ...sc, [d.key]: { ...s, start: parseInt(e.target.value) || 0 } }))} />
                  </div>
                  <div className="field">
                    <span>Конец (ч)</span>
                    <input className="in" type="number" min={0} max={23} value={s.end} onChange={e => setSchedule(sc => ({ ...sc, [d.key]: { ...s, end: parseInt(e.target.value) || 0 } }))} />
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button className="btn primary" disabled={savingSchedule} onClick={saveSchedule}>{savingSchedule ? '…' : 'Сохранить'}</button>
            {scheduleMsg && <span className="note" style={{ color: scheduleMsg === 'Сохранено' ? 'var(--sage)' : 'var(--red)' }}>{scheduleMsg}</span>}
          </div>
        </section>
      )}

      {/* Task form toggle — owner only */}
      {isOwner && (
        <section>
          <h2 className="sect-title">Форма задания</h2>
          <p className="note" style={{ marginBottom: 16 }}>Расширенная форма включает дополнительные поля: трак, трейлер, водитель, тип.</p>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', fontSize: 15 }}>
              <input type="checkbox" checked={extended} disabled={savingForm}
                onChange={e => saveExtended(e.target.checked)}
                style={{ width: 20, height: 20, accentColor: 'var(--sage)', cursor: 'pointer' }} />
              Расширенная форма задания
            </label>
            {savingForm && <span className="mono muted">…</span>}
          </div>
        </section>
      )}
    </div>
  );
}
