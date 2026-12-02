'use client';
import { useEffect, useState } from 'react';

const ZONES = [
  { tz: 'America/New_York', name: 'Eastern' },
  { tz: 'America/Chicago', name: 'Central' },
  { tz: 'America/Denver', name: 'Mountain', note: 'Аризона не переводит часы' },
  { tz: 'America/Los_Angeles', name: 'Pacific' },
];

function zoneName(tz: string, style: 'short' | 'shortOffset') {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: style }).formatToParts(new Date()).find(x => x.type === 'timeZoneName');
  return p ? p.value : '';
}

function nthSunday(y: number, m: number, n: number) {
  return 1 + ((7 - new Date(Date.UTC(y, m, 1)).getUTCDay()) % 7) + (n - 1) * 7;
}

function zoneParts(tz: string, t: number) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t))) {
    p[x.type] = x.value;
  }
  return { y: +p.year, m: +p.month - 1, d: +p.day, hour: +p.hour % 24 };
}

function nextDst(tz: string) {
  const { y, m, d, hour } = zoneParts(tz, Date.now());
  const today = Date.UTC(y, m, d);
  const cands: [number, number, number, string][] = [[y, 2, 2, 'летнее'], [y, 10, 1, 'зимнее'], [y + 1, 2, 2, 'летнее']];
  for (const [yy, mm, n, kind] of cands) {
    const day = Date.UTC(yy, mm, nthSunday(yy, mm, n));
    if (day > today || (day === today && hour < 2)) return { days: Math.round((day - today) / 864e5), kind, day };
  }
  return null;
}

function dstLine(tz: string) {
  const x = nextDst(tz);
  if (!x) return null;
  const date = new Date(x.day).toLocaleDateString('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  if (x.days === 0) return `Сегодня в 2:00 — переход на ${x.kind} время`;
  return `До перехода на ${x.kind} время: ${x.days} д (${date})`;
}

export default function ETClocks() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;

  return (
    <div className="clocks" aria-label="Время в часовых поясах США">
      {ZONES.map(z => {
        const isHome = z.tz === 'America/New_York';
        const timeStr = now.toLocaleTimeString('ru-RU', { timeZone: z.tz, hour: '2-digit', minute: '2-digit' });
        const dayStr = now.toLocaleDateString('ru-RU', { timeZone: z.tz, weekday: 'short', day: 'numeric', month: 'short' });
        const short = zoneName(z.tz, 'short');
        const offset = zoneName(z.tz, 'shortOffset').replace('GMT', 'UTC').replace('-', '−');
        const dst = dstLine(z.tz);
        return (
          <div key={z.tz} className={`clock${isHome ? ' home' : ''}`} title={z.note || ''}>
            <div className="zone">
              <b>{z.name}</b>
              <span>{short} · {offset}</span>
            </div>
            <div className="time">{timeStr}</div>
            <div className="day">{dayStr}{isHome ? ' · время графика' : ''}</div>
            {dst && <div className="dst">{dst}</div>}
          </div>
        );
      })}
    </div>
  );
}
