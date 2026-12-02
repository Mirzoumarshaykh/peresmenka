'use client';
import { useState, useMemo, useCallback } from 'react';
import { AppTask, AppUser, AppCompany, useAppState } from '@/hooks/useAppState';
import styles from './tasks.module.css';

interface ChecklistItem { id: string; label: string }

interface Props {
  initialOpen: AppTask[];
  initialDone: AppTask[];
  users: AppUser[];
  me: AppUser;
  companies: AppCompany[];
  checklist: ChecklistItem[];
}

function relTime(ts: number | null): string {
  if (!ts) return '';
  const d = Date.now() - ts;
  if (d < 60000) return 'только что';
  if (d < 3600000) return Math.floor(d / 60000) + ' мин';
  if (d < 86400000) return Math.floor(d / 3600000) + ' ч';
  return Math.floor(d / 86400000) + ' д';
}

function TaskCard({ task, users, me, onClick, onDragStart }: {
  task: AppTask; users: AppUser[]; me: AppUser; onClick: () => void;
  onDragStart?: (id: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const assignee = users.find(u => u.id === task.assignee);
  return (
    <div
      className={`${styles.card} ${task.urgent ? styles.cardUrgent : ''} ${dragging ? styles.cardDragging : ''}`}
      draggable
      onDragStart={e => { e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move'; setDragging(true); onDragStart?.(task.id); }}
      onDragEnd={() => setDragging(false)}
      onClick={onClick}
    >
      <div className={styles.cardNum}>#{task.num} · {task.company}</div>
      <div className={styles.cardTitle}>{task.title}</div>
      {(task.truck || task.trailer) && (
        <div className={styles.cardMeta}>{task.truck}{task.truck && task.trailer ? ' / ' : ''}{task.trailer}</div>
      )}
      {task.lastUpdateText && (
        <div className={styles.cardUpdate} title={task.lastUpdateText}>
          {task.lastUpdateText.slice(0, 80)}{task.lastUpdateText.length > 80 ? '…' : ''}
        </div>
      )}
      <div className={styles.cardFooter}>
        {assignee && (
          <span className={styles.assignee} style={{ color: assignee.color }}>
            {assignee.name.split(' ')[0]}
          </span>
        )}
        {task.lastUpdateAt && <span className={styles.time}>{relTime(task.lastUpdateAt)}</span>}
      </div>
    </div>
  );
}

function CreateTaskModal({ onClose, onCreated, companies, me }: {
  onClose: () => void; onCreated: () => void; companies: AppCompany[]; me: AppUser;
}) {
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState(companies[0]?.name ?? '');
  const [truck, setTruck] = useState('');
  const [trailer, setTrailer] = useState('');
  const [driver, setDriver] = useState('');
  const [first, setFirst] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, company, truck, trailer, driver, first, urgent }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    onCreated();
    onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Новое задание</h2>
        <form onSubmit={submit} className={styles.form}>
          <label>Название *
            <input value={title} onChange={e => setTitle(e.target.value)} required maxLength={140} />
          </label>
          <label>Компания *
            <input value={company} onChange={e => setCompany(e.target.value)} required list="co-list" />
            <datalist id="co-list">{companies.map(c => <option key={c.id} value={c.name} />)}</datalist>
          </label>
          <div className={styles.row}>
            <label>Трак<input value={truck} onChange={e => setTruck(e.target.value)} /></label>
            <label>Трейлер<input value={trailer} onChange={e => setTrailer(e.target.value)} /></label>
          </div>
          <label>Водитель<input value={driver} onChange={e => setDriver(e.target.value)} /></label>
          <label>Первый апдейт<textarea value={first} onChange={e => setFirst(e.target.value)} rows={3} /></label>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} />
            Срочное
          </label>
          {err && <p className={styles.err}>{err}</p>}
          <div className={styles.formBtns}>
            <button type="button" onClick={onClose} className={styles.btnSecondary}>Отмена</button>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>
              {saving ? '…' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CloseModal({ task, checklist, onClose, onDone }: {
  task: AppTask; checklist: ChecklistItem[]; onClose: () => void; onDone: () => void;
}) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErr('');
    const res = await fetch(`/api/tasks/${task.id}/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, answers }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    onDone(); onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Закрыть задание</h2>
        <form onSubmit={submit} className={styles.form}>
          <label>Финальный апдейт *
            <textarea value={text} onChange={e => setText(e.target.value)} rows={3} required />
          </label>
          {checklist.map(item => (
            <div key={item.id} className={styles.checkItem}>
              <p className={styles.checkLabel2}>{item.label}</p>
              <div className={styles.checkBtns}>
                <button type="button"
                  className={`${styles.checkBtn} ${answers[item.id] === 'done' ? styles.checkBtnActive : ''}`}
                  onClick={() => setAnswers(a => ({ ...a, [item.id]: 'done' }))}>Готово</button>
                <button type="button"
                  className={`${styles.checkBtn} ${answers[item.id] === 'na' ? styles.checkBtnActive : ''}`}
                  onClick={() => setAnswers(a => ({ ...a, [item.id]: 'na' }))}>Н/П</button>
              </div>
            </div>
          ))}
          {err && <p className={styles.err}>{err}</p>}
          <div className={styles.formBtns}>
            <button type="button" onClick={onClose} className={styles.btnSecondary}>Отмена</button>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>{saving ? '…' : 'Закрыть'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskDetail({ task, users, me, checklist, onClose, onRefresh }: {
  task: AppTask; users: AppUser[]; me: AppUser; checklist: ChecklistItem[];
  onClose: () => void; onRefresh: () => void;
}) {
  const [updates, setUpdates] = useState<Array<{ id: string; by: string; kind: string; text: string; at: number }>>([]);
  const [updateText, setUpdateText] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [showClose, setShowClose] = useState(false);
  const [localTask, setLocalTask] = useState(task);
  const assignee = users.find(u => u.id === localTask.assignee);

  useMemo(() => {
    fetch(`/api/tasks/${task.id}/updates`)
      .then(r => r.json())
      .then(d => setUpdates(d.updates || []));
  }, [task.id]);

  async function addUpdate() {
    if (!updateText.trim()) return;
    setSaving(true); setErr('');
    const res = await fetch(`/api/tasks/${task.id}/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: updateText }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setErr(d.error || 'Ошибка'); return; }
    setUpdateText('');
    const d2 = await fetch(`/api/tasks/${task.id}/updates`).then(r => r.json());
    setUpdates(d2.updates || []);
    onRefresh();
  }

  async function toggle(action: string, body: Record<string, unknown>) {
    await fetch(`/api/tasks/${task.id}/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    onRefresh();
  }

  async function doReopen() {
    await fetch(`/api/tasks/${task.id}/reopen`, { method: 'POST' });
    onRefresh(); onClose();
  }

  async function doDelete() {
    if (!confirm('Удалить задание?')) return;
    await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
    onRefresh(); onClose();
  }

  const canDelete = me.role === 'owner' || localTask.createdBy === me.id;

  return (
    <>
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.drawer} onClick={e => e.stopPropagation()}>
        <div className={styles.drawerHeader}>
          <span className={styles.drawerNum}>#{localTask.num} · {localTask.company}</span>
          <button className={styles.closeX} onClick={onClose}>✕</button>
        </div>
        <h2 className={styles.drawerTitle}>{localTask.title}</h2>
        {(localTask.truck || localTask.trailer || localTask.driver) && (
          <div className={styles.drawerMeta}>
            {localTask.truck && <span>🚛 {localTask.truck}</span>}
            {localTask.trailer && <span>📦 {localTask.trailer}</span>}
            {localTask.driver && <span>👤 {localTask.driver}</span>}
          </div>
        )}
        <div className={styles.drawerTags}>
          {localTask.urgent && <span className={styles.tagUrgent}>Срочно</span>}
          {localTask.pti && <span className={styles.tagPTI}>PTI</span>}
          {localTask.monthly && <span className={styles.tagMonthly}>Конец месяца</span>}
          {assignee && <span className={styles.tagAssignee} style={{ color: assignee.color }}>@ {assignee.name.split(' ')[0]}</span>}
        </div>

        <div className={styles.drawerActions}>
          {localTask.status === 'open' ? (
            <>
              <button onClick={() => setShowClose(true)} className={styles.btnDanger}>Закрыть</button>
              <button onClick={() => toggle('urgent', { urgent: !localTask.urgent })} className={styles.btnSmall}>
                {localTask.urgent ? '✓ Срочно' : 'Срочно'}
              </button>
              <button onClick={() => toggle('pti', { pti: !localTask.pti })} className={styles.btnSmall}>
                {localTask.pti ? '✓ PTI' : 'PTI'}
              </button>
              <button onClick={() => toggle('monthly', { monthly: !localTask.monthly })} className={styles.btnSmall}>
                {localTask.monthly ? '✓ Конец мес.' : 'Конец мес.'}
              </button>
            </>
          ) : (
            <button onClick={doReopen} className={styles.btnSecondary}>Вернуть в работу</button>
          )}
          {canDelete && (
            <button onClick={doDelete} className={styles.btnDanger}>Удалить</button>
          )}
        </div>

        {localTask.status === 'open' && (
          <div className={styles.addUpdate}>
            <textarea
              placeholder="Апдейт..."
              value={updateText}
              onChange={e => setUpdateText(e.target.value)}
              rows={2}
            />
            {err && <p className={styles.err}>{err}</p>}
            <button onClick={addUpdate} disabled={saving} className={styles.btnPrimary}>
              {saving ? '…' : 'Отправить'}
            </button>
          </div>
        )}

        <div className={styles.updatesList}>
          {updates.map(u => {
            const author = users.find(x => x.id === u.by);
            return (
              <div key={u.id} className={styles.updateItem}>
                <div className={styles.updateMeta}>
                  <span style={{ color: author?.color }}>{author?.name.split(' ')[0] ?? '?'}</span>
                  <span className={styles.time}>{relTime(u.at)}</span>
                  <span className={styles.updateKind}>{u.kind}</span>
                </div>
                <div className={styles.updateText}>{u.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
    {showClose && (
      <CloseModal task={localTask} checklist={checklist}
        onClose={() => setShowClose(false)} onDone={onRefresh} />
    )}
    </>
  );
}

export default function TasksClient({ initialOpen, initialDone, users, me, companies, checklist }: Props) {
  const { state, refresh } = useAppState();
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [companyFilter, setCompanyFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<AppTask | null>(null);

  const open = state?.open ?? initialOpen;
  const done = state?.done ?? initialDone;
  const allTasks = [...open, ...done];

  const filter = useCallback((tasks: AppTask[]) => {
    return tasks.filter(t => {
      if (onlyMine && t.assignee !== me.id) return false;
      if (companyFilter && t.company !== companyFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return t.title.toLowerCase().includes(q)
          || t.company.toLowerCase().includes(q)
          || (t.truck || '').toLowerCase().includes(q)
          || (t.trailer || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [onlyMine, companyFilter, search, me.id]);

  const urgent = filter(open.filter(t => t.urgent));
  const ptiTasks = filter(open.filter(t => !t.urgent && t.pti));
  const monthly = filter(open.filter(t => !t.urgent && !t.pti && t.monthly));
  const inProgress = filter(open.filter(t => !t.urgent && !t.pti && !t.monthly));
  const doneTasks = filter(done);

  const companyOptions = Array.from(new Set(allTasks.map(t => t.company))).sort();

  function openDetail(t: AppTask) { setSelected(t); }

  async function moveTask(id: string, target: 'fire' | 'open' | 'pti' | 'monthly' | 'done') {
    const all = [...open, ...done];
    const t = all.find(x => x.id === id);
    if (!t) return;
    if (target === 'done') {
      if (t.status === 'open') setSelected(t); // open close modal
      return;
    }
    if (t.status !== 'open') {
      await fetch(`/api/tasks/${id}/reopen`, { method: 'POST' });
    }
    if (target === 'monthly') {
      if (!t.monthly) await fetch(`/api/tasks/${id}/monthly`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ monthly: true }) });
      await refresh(); return;
    }
    if (target === 'pti') {
      if (!t.pti) await fetch(`/api/tasks/${id}/pti`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pti: true }) });
      await refresh(); return;
    }
    // fire or open — clear monthly/pti flags, set/clear urgent
    if (t.monthly) await fetch(`/api/tasks/${id}/monthly`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ monthly: false }) });
    if (t.pti) await fetch(`/api/tasks/${id}/pti`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pti: false }) });
    const want = target === 'fire';
    if (!!t.urgent !== want) await fetch(`/api/tasks/${id}/urgent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urgent: want }) });
    await refresh();
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <h1 className={styles.pageTitle}>Доска</h1>
        <input
          className={styles.searchInput}
          placeholder="Поиск..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select value={companyFilter} onChange={e => setCompanyFilter(e.target.value)} className={styles.select}>
          <option value="">Все компании</option>
          {companyOptions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className={styles.mineLabel}>
          <input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} />
          Только мои
        </label>
        <button onClick={() => setShowCreate(true)} className={styles.btnPrimary}>+ Задание</button>
      </div>

      <div className={styles.board}>
        <Column title="🔴 Срочно" count={urgent.length} tasks={urgent} users={users} me={me} onSelect={openDetail} colorClass={styles.colUrgent} onDrop={id => moveTask(id, 'fire')} />
        <Column title="В работе" count={inProgress.length} tasks={inProgress} users={users} me={me} onSelect={openDetail} colorClass={styles.colNormal} onDrop={id => moveTask(id, 'open')} />
        <Column title="PTI" count={ptiTasks.length} tasks={ptiTasks} users={users} me={me} onSelect={openDetail} colorClass={styles.colPTI} onDrop={id => moveTask(id, 'pti')} />
        <Column title="Конец месяца" count={monthly.length} tasks={monthly} users={users} me={me} onSelect={openDetail} colorClass={styles.colMonthly} onDrop={id => moveTask(id, 'monthly')} />
        <Column title="✓ Готово" count={doneTasks.length} tasks={doneTasks} users={users} me={me} onSelect={openDetail} colorClass={styles.colDone} onDrop={id => moveTask(id, 'done')} />
      </div>

      {showCreate && (
        <CreateTaskModal
          onClose={() => setShowCreate(false)}
          onCreated={refresh}
          companies={companies}
          me={me}
        />
      )}
      {selected && (
        <TaskDetail
          task={selected}
          users={state?.users ?? users}
          me={me}
          checklist={checklist}
          onClose={() => setSelected(null)}
          onRefresh={refresh}
        />
      )}
    </div>
  );
}

function Column({ title, count, tasks, users, me, onSelect, colorClass, onDrop }: {
  title: string; count: number; tasks: AppTask[]; users: AppUser[];
  me: AppUser; onSelect: (t: AppTask) => void; colorClass: string;
  onDrop: (taskId: string) => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <div
      className={`${styles.column} ${colorClass} ${hover ? styles.columnDropHover : ''}`}
      onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setHover(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHover(false); }}
      onDrop={e => { e.preventDefault(); setHover(false); const id = e.dataTransfer.getData('text/plain'); if (id) onDrop(id); }}
    >
      <div className={styles.colHeader}>{title} <span className={styles.colCount}>{count}</span></div>
      <div className={styles.colCards}>
        {tasks.map(t => <TaskCard key={t.id} task={t} users={users} me={me} onClick={() => onSelect(t)} />)}
        {tasks.length === 0 && <p className={styles.empty}>—</p>}
      </div>
    </div>
  );
}
