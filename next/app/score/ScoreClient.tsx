'use client';
import { useState } from 'react';
import { useAppState, AppUser } from '@/hooks/useAppState';

const MONTHS = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const CORRECT_PER_POINT = 10;
const GAME_POINTS_MAX = 20;

function pl(n: number, forms: [string, string, string]) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return n + ' ' + forms[2];
  if (b === 1) return n + ' ' + forms[0];
  if (b >= 2 && b <= 4) return n + ' ' + forms[1];
  return n + ' ' + forms[2];
}

function dur(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const hh = Math.floor(m / 60);
  const dd = Math.floor(hh / 24);
  if (dd) return `${dd} д ${hh % 24} ч`;
  if (hh) return `${hh} ч ${m % 60} мин`;
  return `${m} мин`;
}

interface Props { me: AppUser }

export default function ScoreClient({ me }: Props) {
  const { state } = useAppState();
  const now = new Date();
  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  if (!state) return <div style={{ padding: '2rem', color: 'var(--muted)' }}>Загрузка…</div>;

  const [a, b] = mode === 'month'
    ? [new Date(year, month, 1).getTime(), new Date(year, month + 1, 1).getTime()]
    : [new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime()];

  const done = state.done.filter(t => t.closedAt != null && t.closedAt >= a && t.closedAt < b);
  const scored = done.filter(t => !t.noScore);
  const created = [...state.open, ...state.done].filter(t => t.createdAt >= a && t.createdAt < b).length;
  const avg = done.length ? done.reduce((s, t) => s + (t.closedAt! - t.createdAt), 0) / done.length : 0;

  const activeUsers = state.users.filter(u => u.active !== false);
  const by: Record<string, number> = {};
  for (const t of scored) if (t.closedBy) by[t.closedBy] = (by[t.closedBy] || 0) + 1;
  for (const u of activeUsers) if (!(u.id in by)) by[u.id] = 0;
  const rows = Object.entries(by).sort((x, y) => y[1] - x[1] || nameOf(x[0]).localeCompare(nameOf(y[0]), 'ru'));
  const max = Math.max(1, ...rows.map(r => r[1]));

  // Game points
  const games = state.games || [];
  const gp: Record<string, number> = {};
  const plays: Record<string, number> = {};
  for (const u of activeUsers) {
    const ug = games.filter(g => g.userId === u.id && g.at >= a && g.at < b);
    const correct = ug.reduce((s, g) => s + (g.points || 0), 0);
    plays[u.id] = correct;
    gp[u.id] = Math.min(mode === 'month' ? GAME_POINTS_MAX : Infinity, Math.floor(correct / CORRECT_PER_POINT));
  }
  const gameRows = activeUsers.map(u => [u.id, gp[u.id] || 0] as [string, number])
    .sort((x, y) => y[1] - x[1] || (plays[y[0]] || 0) - (plays[x[0]] || 0) || nameOf(x[0]).localeCompare(nameOf(y[0]), 'ru'));

  function nameOf(id: string) {
    const u = state!.users.find(u => u.id === id);
    return u ? u.name : 'Бывший сотрудник';
  }

  function shiftPrev() {
    if (mode === 'month') { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); }
    else setYear(y => y - 1);
  }
  function shiftNext() {
    if (mode === 'month') { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); }
    else setYear(y => y + 1);
  }

  const isCurrent = b > Date.now();
  const label = mode === 'month' ? `${MONTHS[month]} ${year}` : `${year} год`;
  const gpText = (n: number) => mode === 'month' ? `${n} из ${GAME_POINTS_MAX} ${pl(GAME_POINTS_MAX, ['очко','очка','очков']).split(' ')[1]}` : pl(n, ['очко','очка','очков']);

  async function toggleScore(taskId: string, noScore: boolean) {
    await fetch(`/api/tasks/${taskId}/score`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noScore }),
    });
  }

  let rank = 0, prev: number | null = null;

  const comp: Record<string, number> = {};
  for (const t of done) { const k = t.company || 'Без компании'; comp[k] = (comp[k] || 0) + 1; }

  return (
    <div style={{ paddingBottom: 64 }}>
      <div className="score-head">
        <h2 className="big">очки.<sup>{scored.length}</sup></h2>
        <div className="period">
          <div className="seg">
            <button aria-pressed={String(mode === 'month') as 'true' | 'false'} onClick={() => setMode('month')}>месяц</button>
            <button aria-pressed={String(mode === 'year') as 'true' | 'false'} onClick={() => setMode('year')}>год</button>
          </div>
          <button className="arrow-btn" aria-label="Предыдущий период" onClick={shiftPrev}>‹</button>
          <span className="label">{label}</span>
          <button className="arrow-btn" aria-label="Следующий период" disabled={isCurrent} onClick={shiftNext}>›</button>
        </div>
      </div>
      <div className="score-grid">
        <section>
          <p className="note" style={{ margin: '0 0 14px' }}>
            1 закрытое задание = 1 очко тому, кто его закрыл.
            {me.role === 'owner' ? ' Нажми на сотрудника — увидишь его задания и сможешь снять очко.' : ''}
          </p>
          <div className="lb">
            {rows.map(([id, n]) => {
              if (n !== prev) { rank++; prev = n; }
              return (
                <div key={id} className={`lb-row${rank === 1 && n > 0 ? ' first' : ''}${id === me.id ? ' me' : ''}`}>
                  <span className="rank">{rank}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="lb-name">{nameOf(id)}{id === me.id ? ' (ты)' : ''}</div>
                    <div className="bar"><i style={{ width: `${n / max * 100}%` }} /></div>
                    <div className="mono muted" style={{ marginTop: 6, fontSize: 12 }}>
                      игры: {gpText(gp[id] || 0)} · правильных: {plays[id] || 0}
                    </div>
                  </div>
                  <div className="pts">{n}<small>{pl(n, ['очко','очка','очков']).split(' ')[1]} за задания</small></div>
                </div>
              );
            })}
          </div>
        </section>
        <aside className="side">
          <div className="kpis">
            <div className="kpi"><span>закрыто</span><b>{done.length}</b></div>
            <div className="kpi"><span>создано</span><b>{created}</b></div>
            <div className="kpi"><span>среднее время</span><b style={{ fontSize: 26 }}>{done.length ? dur(avg) : '—'}</b></div>
          </div>
          <section>
            <h3 className="sect-title">Игры</h3>
            <p className="note" style={{ margin: '-6px 0 6px', fontSize: 12 }}>
              1 очко = {CORRECT_PER_POINT} правильных. Не больше {GAME_POINTS_MAX} в месяц.
            </p>
            {gameRows.map(([id, n]) => (
              <div key={id} className="comp-row">
                <span>{nameOf(id)}{id === me.id ? ' (ты)' : ''}</span>
                <b>{gpText(n)} · {plays[id] || 0} правильн.</b>
              </div>
            ))}
          </section>
          <section>
            <h3 className="sect-title">По компаниям</h3>
            {Object.keys(comp).length
              ? Object.entries(comp).sort((x, y) => y[1] - x[1]).map(([k, n]) => (
                <div key={k} className="comp-row"><span>{k}</span><b>{n}</b></div>
              ))
              : <p className="note">Нет закрытых заданий за период.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
