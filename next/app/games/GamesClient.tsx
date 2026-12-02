'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppState, AppUser } from '@/hooks/useAppState';

const CORRECT_PER_POINT = 20;
const GAME_POINTS_MAX = 5;

const US_STATES = [
  ['Alabama','AL'],['Alaska','AK'],['Arizona','AZ'],['Arkansas','AR'],['California','CA'],
  ['Colorado','CO'],['Connecticut','CT'],['Delaware','DE'],['Florida','FL'],['Georgia','GA'],
  ['Hawaii','HI'],['Idaho','ID'],['Illinois','IL'],['Indiana','IN'],['Iowa','IA'],
  ['Kansas','KS'],['Kentucky','KY'],['Louisiana','LA'],['Maine','ME'],['Maryland','MD'],
  ['Massachusetts','MA'],['Michigan','MI'],['Minnesota','MN'],['Mississippi','MS'],['Missouri','MO'],
  ['Montana','MT'],['Nebraska','NE'],['Nevada','NV'],['New Hampshire','NH'],['New Jersey','NJ'],
  ['New Mexico','NM'],['New York','NY'],['North Carolina','NC'],['North Dakota','ND'],['Ohio','OH'],
  ['Oklahoma','OK'],['Oregon','OR'],['Pennsylvania','PA'],['Rhode Island','RI'],['South Carolina','SC'],
  ['South Dakota','SD'],['Tennessee','TN'],['Texas','TX'],['Utah','UT'],['Vermont','VT'],
  ['Virginia','VA'],['Washington','WA'],['West Virginia','WV'],['Wisconsin','WI'],['Wyoming','WY'],
].map(([name, abbr]) => ({ name, abbr }));

function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

function mmss(ms: number) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function thisMonth() {
  const n = new Date();
  return [new Date(n.getFullYear(), n.getMonth(), 1).getTime(), new Date(n.getFullYear(), n.getMonth() + 1, 1).getTime()] as [number, number];
}

interface Props { me: AppUser }

type GameId = 'us-states' | 'state-abbr' | null;

export default function GamesClient({ me }: Props) {
  const { state } = useAppState();
  const [gameId, setGameId] = useState<GameId>(null);

  if (!state) return <div style={{ padding: '2rem', color: 'var(--muted)' }}>Загрузка…</div>;

  const games = state.games || [];
  const [a, b] = thisMonth();
  const myGames = games.filter(g => g.userId === me.id && g.at >= a && g.at < b);
  const correct = myGames.reduce((s, g) => s + (g.points || 0), 0);
  const pts = Math.min(GAME_POINTS_MAX, Math.floor(correct / CORRECT_PER_POINT));
  const progress = pts >= GAME_POINTS_MAX
    ? `В этом месяце набран максимум: ${GAME_POINTS_MAX} из ${GAME_POINTS_MAX} очков. Дальше — только на рекорд.`
    : `В этом месяце: ${correct} правильных · очков ${pts} из ${GAME_POINTS_MAX} · до следующего очка ещё ${CORRECT_PER_POINT - correct % CORRECT_PER_POINT} правильных.`;

  if (gameId === 'us-states') {
    return <AbbrGame mode="us-states" me={me} onBack={() => setGameId(null)} />;
  }
  if (gameId === 'state-abbr') {
    return <AbbrGame mode="state-abbr" me={me} onBack={() => setGameId(null)} />;
  }

  return (
    <div>
      <div className="games-head">
        <div>
          <h2 className="big">игры.</h2>
          <div className="col-sub">Пока на линии тихо. У каждой игры своя таблица лучших — её видят все.</div>
          <div className="note" style={{ marginTop: 8 }}>{progress}</div>
        </div>
      </div>
      <div className="games-list">
        <button className="game-card" type="button" onClick={() => setGameId('us-states')}>
          <span className="tag" style={{ justifySelf: 'start' }}>география</span>
          <div style={{ aspectRatio: '975/610', background: 'var(--panel-2)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: 'var(--muted)' }}>🗺 карта штатов</div>
          <h3>штаты сша.</h3>
          <p>Найди штат на карте: 30 случайных из 50 или все 50 — на очки и время.</p>
        </button>
        <button className="game-card" type="button" onClick={() => setGameId('state-abbr')}>
          <span className="tag" style={{ justifySelf: 'start' }}>география</span>
          <div style={{ aspectRatio: '975/610', background: 'var(--panel-2)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
            <div style={{ font: '800 54px/1 var(--f-display)', color: 'var(--amber)' }}>AZ</div>
            <div style={{ font: '600 14px var(--f-mono)', color: 'var(--muted)' }}>→ Arizona</div>
          </div>
          <h3>аббревиатуры.</h3>
          <p>Аббревиатура ⇄ название штата: пиши ответ и жми Enter. Регистр не важен.</p>
        </button>
        <div className="game-card soon">
          <span className="tag" style={{ justifySelf: 'start' }}>скоро</span>
          <h3>ещё игры.</h3>
          <p>Сюда будут добавляться новые игры.</p>
        </div>
      </div>
    </div>
  );
}

// Abbreviation / name game (works for both modes)
interface AbbrGameProps { mode: 'us-states' | 'state-abbr'; me: AppUser; onBack: () => void }

type AbbrMode = 'toname' | 'toabbr' | 'mixed';

function AbbrGame({ mode, me, onBack }: AbbrGameProps) {
  const COUNT = 30;
  const [abbrMode, setAbbrMode] = useState<AbbrMode>('toname');
  const [queue, setQueue] = useState(() => shuffle(US_STATES).slice(0, COUNT));
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [status, setStatus] = useState<'ok' | 'err' | null>(null);
  const [over, setOver] = useState(false);
  const [startMs] = useState(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [leaders, setLeaders] = useState<{ name: string; points: number; timeMs: number }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (over) return;
    const id = setInterval(() => setElapsed(Date.now() - startMs), 500);
    return () => clearInterval(id);
  }, [over, startMs]);

  const fetchLeaders = useCallback(async () => {
    try {
      const r = await fetch(`/api/games/${mode}/leaders?mode=${abbrMode}`);
      const d = await r.json() as { leaders: { name: string; points: number; timeMs: number }[] };
      setLeaders(d.leaders || []);
    } catch { /* ok */ }
  }, [mode, abbrMode]);

  useEffect(() => { fetchLeaders(); }, [fetchLeaders]);

  const current = queue[idx];
  const question = abbrMode === 'toname' ? current?.abbr : (abbrMode === 'toabbr' ? current?.name : (idx % 2 === 0 ? current?.abbr : current?.name));
  const answer = abbrMode === 'toname' ? current?.name : (abbrMode === 'toabbr' ? current?.abbr : (idx % 2 === 0 ? current?.name : current?.abbr));
  const qLabel = abbrMode === 'toname' ? 'Аббревиатура → название' : (abbrMode === 'toabbr' ? 'Название → аббревиатура' : 'Оба направления');

  async function finish(c: number) {
    setOver(true);
    const pts = c;
    const timeMs = Date.now() - startMs;
    try {
      await fetch(`/api/games/${mode}/result`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points: pts, timeMs, mode: abbrMode }),
      });
      await fetchLeaders();
    } catch { /* ok */ }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (over || !current) return;
    const val = input.trim();
    const isOk = val.toLowerCase() === answer?.toLowerCase();
    if (isOk) {
      setStatus('ok');
      const nc = correct + 1;
      setCorrect(nc);
      setTimeout(() => {
        setStatus(null);
        setInput('');
        if (idx + 1 >= queue.length) { finish(nc); }
        else setIdx(i => i + 1);
        inputRef.current?.focus();
      }, 400);
    } else {
      setStatus('err');
      setWrong(w => w + 1);
      setTimeout(() => { setStatus(null); setInput(''); inputRef.current?.focus(); }, 600);
    }
  }

  function restart() {
    const q = shuffle(US_STATES).slice(0, COUNT);
    setQueue(q); setIdx(0); setInput(''); setCorrect(0); setWrong(0);
    setStatus(null); setOver(false); setElapsed(0);
  }

  return (
    <div>
      <div className="game-top">
        <button className="btn sm ghost" onClick={onBack}>← все игры</button>
        <h2 className="big" style={{ margin: 0 }}>{mode === 'us-states' ? 'штаты сша.' : 'аббревиатуры.'}</h2>
        <div className="game-stats">
          <span>✓ <b>{correct}</b></span>
          <span>✗ <b>{wrong}</b></span>
          <span>{mmss(over ? (Date.now() - startMs) : elapsed)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['toname','toabbr','mixed'] as AbbrMode[]).map(m => (
          <button key={m} className={`btn sm ${abbrMode === m ? '' : 'ghost'}`}
            onClick={() => { setAbbrMode(m); restart(); }}>
            {m === 'toname' ? 'аббр → назв' : m === 'toabbr' ? 'назв → аббр' : 'оба'}
          </button>
        ))}
      </div>
      <div className="game-grid">
        <div>
          {over ? (
            <div style={{ padding: '2rem 0' }}>
              <h3>Готово! {correct} из {queue.length} за {mmss(Date.now() - startMs)}</h3>
              <button className="btn primary" onClick={restart} style={{ marginTop: 16 }}>Ещё раз</button>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>{qLabel} · {idx + 1} / {queue.length}</div>
              <div style={{ font: '800 clamp(28px,5vw,54px)/1 var(--f-display)', marginBottom: 20, color: status === 'ok' ? 'var(--sage)' : status === 'err' ? 'var(--red)' : 'var(--fg)' }}>
                {question}
              </div>
              <form onSubmit={submit}>
                <input ref={inputRef} className="in" value={input} onChange={e => setInput(e.target.value)}
                  placeholder="Ответ…" autoFocus autoCapitalize="off" spellCheck={false}
                  style={{ width: '100%', maxWidth: 320 }} />
              </form>
              {status === 'err' && <div style={{ color: 'var(--red)', marginTop: 8, fontSize: 14 }}>Правильно: {answer}</div>}
            </div>
          )}
        </div>
        <aside>
          <h3 className="sect-title">Лидерборд</h3>
          {leaders.length === 0 && <p className="note">Нет результатов.</p>}
          {leaders.map((l, i) => (
            <div key={l.name} className="comp-row">
              <span>{i + 1}. {l.name}{l.name === me.name ? ' (ты)' : ''}</span>
              <b>{l.points} правильн. · {mmss(l.timeMs)}</b>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
