// Пересменка — сервер передачи смен fleet-отдела.
// Без внешних зависимостей: нужен только Node.js 18+.
// Данные хранятся в data/db.json, ежедневные копии — в data/backups/.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || undefined; // по умолчанию слушаем все адреса, IPv4 и IPv6
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const DB_FILE = path.join(DATA, 'db.json');
const BACKUPS = path.join(DATA, 'backups');
const OWNER_CODE_FILE = path.join(DATA, 'owner-code.txt');
const SESSION_TTL = 60 * 864e5;
const INVITE_TTL = 7 * 864e5;

fs.mkdirSync(BACKUPS, { recursive: true });

/* ---------- seed ---------- */
const DEFAULT_CHECKLIST = [
  { id: 'group', label: 'Написал в группу водителя апдейт, что всё закончено' },
  { id: 'invoice', label: 'Добавил инвойс в базу данных' }
];
const OLD_CHECKLIST_LABELS = { group: 'Отписались в группе водителя, что всё готово?', invoice: 'Инвойс добавили в базу данных?' };
const MANUAL_MIN = 30;          // «Я на смене» вне графика — доступ на 30 минут
const HANDOVER_GRACE_MIN = 240; // после конца смены по графику 4 часа можно сдать смену
const SEED_USERS = [
  { id: 'u-ruslan', login: 'dylan', aliases: ['ruslan'], name: 'Dylan / Руслан', role: 'owner', label: 'менеджер отдела', color: '#ffc93c' },
  { id: 'u-iskander', login: 'jake', aliases: ['iskander'], name: 'Jake / Искандер', role: 'staff', label: 'день · ранний', color: '#5b9cff' },
  { id: 'u-umid', login: 'aaron', aliases: ['umid'], name: 'Aaron / Умид', role: 'staff', label: 'день · поздний', color: '#2fd6bd' },
  { id: 'u-madih', login: 'thomas', aliases: ['madih'], name: 'Thomas / Мадих', role: 'staff', label: 'ночь · ранняя', color: '#b07cff' },
  { id: 'u-kamron', login: 'eric', aliases: ['kamron'], name: 'Eric / Камрон', role: 'staff', label: 'ночь · поздняя', color: '#ec6cf5' }
];
// Подписи из прошлых версий — обновляем, если менеджер их не менял.
const OLD_SEED_NAMES = {
  'u-ruslan': ['Руслан / Dylan'], 'u-iskander': ['Искандер', 'Искандер / Jake'], 'u-umid': ['Умид', 'Умид / Aaron'],
  'u-madih': ['Мадих', 'Мадих / Thomas'], 'u-kamron': ['Камрон', 'Камрон / Eric']
};
const MIN_PASS = 4;
// Неделя с понедельника. Время — Eastern Time. Если конец раньше начала, смена заканчивается на следующий день.
const s = (userId, start, end) => ({ userId, start, end });
const SEED_SCHEDULE = {
  tz: 'America/New_York',
  windowStart: 9,
  days: [
    /* Пн */ [s('u-iskander', '09:00', '19:00'), s('u-umid', '11:00', '21:00'), s('u-madih', '21:00', '07:00'), s('u-kamron', '23:00', '10:00')],
    /* Вт */ [s('u-umid', '10:00', '21:00'), s('u-madih', '21:00', '07:00'), s('u-kamron', '23:00', '09:00')],
    /* Ср */ [s('u-iskander', '09:00', '20:00'), s('u-madih', '20:00', '07:00'), s('u-kamron', '23:00', '09:00')],
    /* Чт */ [s('u-iskander', '09:00', '19:00'), s('u-umid', '11:00', '22:00'), s('u-kamron', '22:00', '09:00')],
    /* Пт */ [s('u-iskander', '09:00', '19:00'), s('u-umid', '11:00', '21:00'), s('u-madih', '21:00', '08:00')],
    /* Сб */ [s('u-iskander', '08:00', '19:00'), s('u-umid', '11:00', '21:00'), s('u-madih', '21:00', '07:00'), s('u-kamron', '23:00', '09:00')],
    /* Вс */ [s('u-iskander', '09:00', '19:00'), s('u-umid', '11:00', '21:00'), s('u-madih', '21:00', '07:00'), s('u-kamron', '23:00', '09:00')]
  ]
};

/* ---------- storage ---------- */
const now = () => Date.now();
const rid = (n = 12) => crypto.randomBytes(n).toString('base64url');
// own = owner-operator (O/O), rent = lease-operator (L/O), comp = компанейский.
function classifyOwnership(number) {
  const n = String(number || '');
  if (/\bl\s*\/\s*o\b/i.test(n) || /lease/i.test(n)) return 'rent';
  if (/\bo\s*\/\s*o\b/i.test(n) || /owner[-\s]?operator/i.test(n)) return 'own';
  return 'comp';
}
// Версия сборки читается из файла data/build.txt и НЕ меняется при обычных перезапусках —
// чтобы правки/рестарты во время разработки не перезагружали страницы у сотрудников.
// Чтобы принудительно обновить всем страницу: увеличить число в data/build.txt и перезапустить.
const BUILD_FILE = path.join(DATA, 'build.txt');
let BUILD;
try { BUILD = String(fs.readFileSync(BUILD_FILE, 'utf8')).trim() || '1'; }
catch (e) { BUILD = '1'; try { fs.writeFileSync(BUILD_FILE, BUILD); } catch (x) {} }

function freshDb() {
  const db = { version: 1, rev: 0, taskSeq: 0, users: {}, sessions: {}, tasks: {}, updates: {}, handovers: {}, shifts: {}, companies: {}, units: {}, notifs: {}, pushSubs: {},
    config: { checklist: DEFAULT_CHECKLIST, schedule: SEED_SCHEDULE } };
  for (const u of SEED_USERS) db.users[u.id] = Object.assign({ active: true, createdAt: now(), pass: null, invite: null }, u);
  return db;
}
let db;
if (fs.existsSync(DB_FILE)) {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (!db.notifs) db.notifs = {};
  if (!db.pushSubs) db.pushSubs = {};
  if (!db.units) db.units = {};
  // Категория владения юнита: own (O/O), rent (L/O), comp (компанейский). Проставляем по номеру.
  for (const u of Object.values(db.units)) if (!u.ownership) u.ownership = classifyOwnership(u.number);
  // Миграция старого флага canUnits → perms.units.
  for (const u of Object.values(db.users)) { if (u.canUnits) { u.perms = u.perms || {}; if (!u.perms.units) u.perms.units = true; delete u.canUnits; } }
  // Порядковые номера задач: проставляем существующим по дате создания, заводим счётчик.
  if (db.taskSeq == null) {
    const all = Object.values(db.tasks).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    let n = 0;
    for (const t of all) { if (!t.num) t.num = ++n; else if (t.num > n) n = t.num; }
    db.taskSeq = n;
  }
} else {
  db = freshDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(db));
}

let saveTimer = null;
function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
  const day = new Date().toISOString().slice(0, 10);
  const bk = path.join(BACKUPS, 'db-' + day + '.json');
  if (!fs.existsSync(bk)) {
    fs.copyFileSync(DB_FILE, bk);
    const old = fs.readdirSync(BACKUPS).filter(f => f.startsWith('db-')).sort().slice(0, -30);
    for (const f of old) fs.unlinkSync(path.join(BACKUPS, f));
  }
}
function persist() { if (!saveTimer) saveTimer = setTimeout(flush, 150); }
function commit() { db.rev++; persist(); broadcast(); }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { flush(); } catch (e) {} process.exit(0); });

/* ---------- web push (системные уведомления вне сайта) ---------- */
let webpush = null, VAPID_PUBLIC = '';
try {
  webpush = require('web-push');
  const keys = JSON.parse(fs.readFileSync(path.join(DATA, 'vapid.json'), 'utf8'));
  VAPID_PUBLIC = keys.publicKey;
  webpush.setVapidDetails('mailto:admin@peresmenka.local', keys.publicKey, keys.privateKey);
} catch (e) { console.log('web-push выключен:', e.message); }
// Системное уведомление всем подпискам пользователя (работает, когда вкладка свёрнута/закрыта).
function sendPush(userId, payload) {
  if (!webpush || !userId) return;
  const subs = db.pushSubs[userId] || [];
  if (!subs.length) return;
  const body = JSON.stringify(payload);
  for (const sub of subs.slice()) {
    webpush.sendNotification(sub, body)
      .then(() => console.log('push OK →', userId, (sub.endpoint || '').slice(0, 40)))
      .catch(err => {
        const code = err && err.statusCode;
        console.log('push FAIL →', userId, 'code=' + code, (err && err.body ? String(err.body).slice(0, 120) : (err && err.message)));
        if (code === 404 || code === 410) {
          db.pushSubs[userId] = (db.pushSubs[userId] || []).filter(s => s.endpoint !== sub.endpoint);
          persist();
        }
      });
  }
}

/* ---------- secrets ---------- */
function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(String(secret), salt, 64).toString('hex') };
}
function checkSecret(secret, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const a = crypto.scryptSync(String(secret), rec.salt, 64), b = Buffer.from(rec.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function makeCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c = '';
  for (const b of crypto.randomBytes(8)) c += abc[b % abc.length];
  return c.slice(0, 4) + '-' + c.slice(4);
}
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Второе имя для входа (aaron, jake…) и новые подписи для уже созданной базы.
for (const seed of SEED_USERS) {
  const u = db.users[seed.id];
  if (!u) continue;
  const names = new Set([u.login, ...(u.aliases || []), seed.login, ...(seed.aliases || [])]);
  u.login = seed.login; names.delete(seed.login);
  u.aliases = [...names];
  if ((OLD_SEED_NAMES[seed.id] || []).includes(u.name)) u.name = seed.name;
}
for (const item of db.config.checklist || []) {
  const fresh = DEFAULT_CHECKLIST.find(d => d.id === item.id);
  if (fresh && item.label === OLD_CHECKLIST_LABELS[item.id]) item.label = fresh.label;
}
flush();

/* ---------- смены по графику (Eastern Time) ---------- */
const WEEK = 10080;
const etParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function etWeekMin(t) {
  const p = {};
  for (const x of etParts.formatToParts(new Date(t))) p[x.type] = x.value;
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) * 1440 + (Number(p.hour) % 24) * 60 + Number(p.minute);
}
const toMin = v => { const [a, b] = v.split(':').map(Number); return a * 60 + b; };
function instancesOf(userId) {
  const out = [];
  (db.config.schedule.days || []).forEach((list, d) => list.forEach(x => {
    if (x.userId !== userId) return;
    const start = d * 1440 + toMin(x.start);
    out.push({ start, len: ((toMin(x.end) - toMin(x.start) + 1440) % 1440) || 1440, startHm: x.start, endHm: x.end });
  }));
  return out;
}
// mode: 'schedule' — смена по графику идёт; 'handover' — смена закончилась, а смену ещё не сдали;
// 'manual' — нажал «Я на смене» (30 минут); null — только просмотр.
function shiftStatus(userId, t = now()) {
  const m = etWeekMin(t), insts = instancesOf(userId);
  for (const i of insts) {
    const into = ((m - i.start) % WEEK + WEEK) % WEEK;
    if (into < i.len) return { mode: 'schedule', start: t - into * 60000, end: t + (i.len - into) * 60000, startHm: i.startHm, endHm: i.endHm };
  }
  let last = null;
  for (const i of insts) {
    const ago = ((m - (i.start + i.len)) % WEEK + WEEK) % WEEK;
    if (ago <= HANDOVER_GRACE_MIN && (!last || ago < last.ago)) last = { i, ago };
  }
  if (last) {
    const end = t - last.ago * 60000, start = end - last.i.len * 60000;
    const done = Object.values(db.handovers).some(h => h.by === userId && h.at >= start);
    if (!done) return { mode: 'handover', start, end, startHm: last.i.startHm, endHm: last.i.endHm };
  }
  const sh = db.shifts[userId];
  if (sh && sh.manual && sh.expiresAt > t) return { mode: 'manual', start: sh.startedAt, end: sh.expiresAt };
  return { mode: null };
}
// Доступ на запись у всех авторизованных — не привязан к смене (решение Мирзо 2026-11-12).
const canWrite = u => !!u;
// Выдаваемые права по разделам (owner имеет все).
const PERM_KEYS = ['units', 'unitDelete', 'companies', 'schedule', 'config'];
const hasPerm = (u, k) => !!u && (u.role === 'owner' || !!(u.perms && u.perms[k]));

// Первый запуск: код для первого входа менеджера кладём в data/owner-code.txt.
// Забыли пароль менеджера: создайте пустой файл data/RESET_OWNER и перезапустите сервер — появится новый код.
(function ensureOwnerCode() {
  const owner = Object.values(db.users).find(u => u.role === 'owner');
  const resetFlag = path.join(DATA, 'RESET_OWNER');
  if (owner && fs.existsSync(resetFlag)) {
    owner.pass = null; dropSessions(owner.id);
    fs.unlinkSync(resetFlag);
    console.log('Пароль менеджера сброшен по файлу RESET_OWNER.');
  }
  if (!owner || owner.pass) { try { fs.unlinkSync(OWNER_CODE_FILE); } catch (e) {} return; }
  const code = makeCode();
  owner.invite = Object.assign(hashSecret(normCode(code)), { expires: null });
  flush();
  fs.writeFileSync(OWNER_CODE_FILE,
    'Код первого входа для менеджера\n\nЛогин: ' + owner.login + '\nКод:   ' + code +
    '\n\nОткройте сайт — он сам покажет форму первого запуска. Введите код и придумайте пароль.\nПосле этого файл удалится сам.\n');
  console.log('\n  Первый вход менеджера: логин ' + owner.login + ', код ' + code + '  (также в data/owner-code.txt)\n');
})();

/* ---------- helpers ---------- */
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const lastAct = t => t.lastUpdateAt || t.createdAt || 0;

function pubUser(u, forOwner) {
  const o = { id: u.id, name: u.name, role: u.role, label: u.label || '', color: u.color || '#aab1a8', avatar: u.avatar || null, active: u.active !== false, perms: u.perms || {} };
  if (forOwner) Object.assign(o, { login: u.login, aliases: u.aliases || [], hasPassword: !!u.pass, inviteActive: !!(u.invite && (!u.invite.expires || u.invite.expires > now())) });
  return o;
}
function findByLogin(login) {
  const l = String(login || '').trim().toLowerCase();
  return Object.values(db.users).find(u => u.login === l || (u.aliases || []).includes(l));
}
function addUpdate(taskId, by, kind, text, images) {
  const id = rid(9);
  db.updates[id] = { id, taskId, by, at: now(), kind, text, images: imgList(images) };
  return db.updates[id];
}
// Только корректные ссылки на наши загруженные картинки, максимум 10.
function imgList(a) { return Array.isArray(a) ? a.filter(u => typeof u === 'string' && /^\/uploads\/[\w.-]+$/.test(u)).slice(0, 10) : []; }
function touchTask(t, by, text, at) { t.lastUpdateAt = at || now(); t.lastUpdateBy = by; t.lastUpdateText = text; }
// Уведомление ответственному по заданию. Себя не уведомляем.
function notify(userId, task, kind, text, actorId) {
  if (!userId || userId === actorId) return;
  if (!db.notifs) db.notifs = {};
  const id = rid(9);
  db.notifs[id] = { id, userId, taskId: task.id, title: task.title, kind, text, by: actorId, at: now(), read: false };
  const all = Object.values(db.notifs);
  if (all.length > 500) { all.sort((a, b) => a.at - b.at); for (const n of all.slice(0, all.length - 400)) delete db.notifs[n.id]; }
  const byName = (db.users[actorId] && db.users[actorId].name) || '';
  sendPush(userId, { title: task.title, body: (NKIND_PUSH[kind] || 'обновление') + (byName ? ' · ' + byName : '') + (text ? ' — ' + text : ''), taskId: task.id, kind });
}
const NKIND_PUSH = { update: 'новый апдейт', assign: 'новое задание', close: 'задание закрыто', urgent: 'срочность', reopen: 'вернули в работу' };
// Уведомление по заданию ВСЕМ активным сотрудникам, кроме автора действия.
function notifyTask(task, kind, text, actorId) {
  for (const u of Object.values(db.users)) {
    if (u.active === false) continue;
    notify(u.id, task, kind, text, actorId);
  }
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = msg => { throw new HttpError(400, msg); };
// Удаление компаний/юнитов/документов — только Мирзо.
const onlyMirzo = ctx => { if (!ctx.user || ctx.user.id !== 'u-mirzo') throw new HttpError(403, 'Удалять может только менеджер Мирзо.'); };

/* ---------- sessions ---------- */
function cookies(req) {
  const out = {};
  for (const p of String(req.headers.cookie || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  }
  return out;
}
function sessionOf(req) {
  const tok = cookies(req).ps_session;
  const ses = tok && db.sessions[tok];
  if (!ses) return null;
  if (now() - ses.createdAt > SESSION_TTL) { delete db.sessions[tok]; persist(); return null; }
  const u = db.users[ses.userId];
  if (!u || u.active === false) return null;
  return { token: tok, user: u };
}
function startSession(res, userId) {
  const tok = rid(32);
  db.sessions[tok] = { userId, createdAt: now() };
  res.setHeader('Set-Cookie', 'ps_session=' + tok + '; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=' + Math.floor(SESSION_TTL / 1000));
}
function dropSessions(userId, except) {
  for (const [k, v] of Object.entries(db.sessions)) if (v.userId === userId && k !== except) delete db.sessions[k];
}
const fails = new Map();
function limited(ip) { const r = fails.get(ip); return !!(r && r.n >= 10 && now() - r.t < 15 * 60e3); }
function failed(ip) { const r = fails.get(ip); if (!r || now() - r.t > 15 * 60e3) fails.set(ip, { n: 1, t: now() }); else r.n++; }

/* ---------- live updates (SSE) ---------- */
const clients = new Set();
function broadcast() { for (const c of clients) c.write('event: change\ndata: ' + db.rev + '\n\n'); }
setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 25000);

/* ---------- routes ---------- */
const routes = [];
const route = (method, pattern, opts, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), opts, fn });
const AUTH = { auth: true }, WRITE = { auth: true, write: true }, OWNER = { auth: true, owner: true }, PUBLIC = {};
const PERM = k => ({ auth: true, perm: k });

route('POST', '/api/login', PUBLIC, (ctx) => {
  if (limited(ctx.ip)) throw new HttpError(429, 'Слишком много попыток. Подождите 15 минут.');
  const u = findByLogin(ctx.body.login);
  if (!u || u.active === false || !u.pass || !checkSecret(String(ctx.body.password || ''), u.pass)) {
    failed(ctx.ip);
    if (u && !u.pass && u.active !== false) {
      if (u.role === 'owner') bad('Первый вход менеджера — по коду из файла data/owner-code.txt.');
      bad('Пароль для этого логина ещё не задан. Попросите менеджера задать его в настройках.');
    }
    throw new HttpError(401, 'Неверный логин или пароль.');
  }
  startSession(ctx.res, u.id); persist();
  return { ok: true };
});
route('GET', '/api/setup', PUBLIC, () => {
  const owner = Object.values(db.users).find(u => u.role === 'owner');
  return { ownerReady: !!(owner && owner.pass) };
});
route('POST', '/api/activate', PUBLIC, (ctx) => {
  if (limited(ctx.ip)) throw new HttpError(429, 'Слишком много попыток. Подождите 15 минут.');
  const u = findByLogin(ctx.body.login);
  const pw = String(ctx.body.password || '');
  const inv = u && u.invite;
  if (!u || u.active === false || !inv || (inv.expires && inv.expires < now()) || !checkSecret(normCode(ctx.body.code), inv)) {
    failed(ctx.ip);
    throw new HttpError(401, 'Код не подходит или устарел. Попросите менеджера выдать новый.');
  }
  if (pw.length < MIN_PASS) bad('Пароль должен быть не короче 4 символов.');
  u.pass = hashSecret(pw); u.invite = null;
  dropSessions(u.id);
  startSession(ctx.res, u.id);
  if (u.role === 'owner') { try { fs.unlinkSync(OWNER_CODE_FILE); } catch (e) {} }
  commit();
  return { ok: true };
});
route('POST', '/api/logout', AUTH, (ctx) => {
  delete db.sessions[ctx.session.token]; persist();
  ctx.res.setHeader('Set-Cookie', 'ps_session=; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=0');
  return { ok: true };
});
route('POST', '/api/me/password', AUTH, (ctx) => {
  const u = ctx.user;
  if (!checkSecret(String(ctx.body.current || ''), u.pass)) bad('Текущий пароль неверный.');
  const pw = String(ctx.body.next || '');
  if (pw.length < MIN_PASS) bad('Новый пароль должен быть не короче 4 символов.');
  u.pass = hashSecret(pw);
  dropSessions(u.id, ctx.session.token); persist();
  return { ok: true };
});
route('POST', '/api/me/name', AUTH, (ctx) => {
  const name = str(ctx.body.name, 40);
  if (!name) bad('Введите имя.');
  ctx.user.name = name; commit();
  return { ok: true };
});
route('POST', '/api/me/avatar', AUTH, (ctx) => {
  const url = ctx.body.url == null ? '' : String(ctx.body.url);
  if (url && !/^\/uploads\/[\w.-]+$/.test(url)) bad('Некорректная ссылка на картинку.');
  ctx.user.avatar = url || null; commit();
  return { ok: true };
});

route('GET', '/api/state', AUTH, (ctx) => {
  const from = Number(ctx.query.get('doneFrom')) || now() - 31 * 864e5;
  const isOwner = ctx.user.role === 'owner';
  const tasks = Object.values(db.tasks);
  return {
    rev: db.rev,
    build: BUILD,
    vapidKey: VAPID_PUBLIC,
    me: pubUser(ctx.user, true),
    users: Object.values(db.users).map(u => pubUser(u, isOwner)),
    open: tasks.filter(t => t.status === 'open'),
    done: tasks.filter(t => t.status === 'done' && t.closedAt >= from),
    doneFrom: from,
    now: now(),
    status: Object.fromEntries(Object.values(db.users).filter(u => u.active !== false).map(u => [u.id, shiftStatus(u.id)])),
    canWrite: canWrite(ctx.user),
    companies: Object.values(db.companies).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    units: Object.values(db.units || {}),
    checklist: db.config.checklist,
    schedule: db.config.schedule,
    extendedTaskForm: !!db.config.extendedTaskForm,    games: Object.values(db.games || {}).filter(r => r.at >= from).map(r => ({ userId: r.userId, game: r.game, mode: r.mode, total: r.total, points: gamePoints(r), at: r.at })),
    handovers: Object.values(db.handovers).sort((a, b) => b.at - a.at).slice(0, 40),
    feed: Object.values(db.updates).filter(u => u.kind === 'update').sort((a, b) => b.at - a.at).slice(0, 60)
      .map(u => { const t = db.tasks[u.taskId]; return { id: u.id, taskId: u.taskId, by: u.by, at: u.at, text: u.text, images: u.images || [], title: t ? t.title : 'Задание удалено', exists: !!t }; }),
    notifs: Object.values(db.notifs || {}).filter(n => n.userId === ctx.user.id).sort((a, b) => b.at - a.at).slice(0, 50)
  };
});
route('POST', '/api/push/subscribe', AUTH, (ctx) => {
  const sub = ctx.body && ctx.body.subscription;
  if (!sub || !sub.endpoint) bad('Нет данных подписки.');
  const arr = db.pushSubs[ctx.user.id] || (db.pushSubs[ctx.user.id] = []);
  if (!arr.some(s => s.endpoint === sub.endpoint)) { arr.push(sub); persist(); }
  return { ok: true };
});
route('POST', '/api/push/unsubscribe', AUTH, (ctx) => {
  const ep = ctx.body && ctx.body.endpoint;
  if (ep && db.pushSubs[ctx.user.id]) { db.pushSubs[ctx.user.id] = db.pushSubs[ctx.user.id].filter(s => s.endpoint !== ep); persist(); }
  return { ok: true };
});
route('POST', '/api/notifs/read', AUTH, (ctx) => {
  const ids = Array.isArray(ctx.body.ids) ? ctx.body.ids : null;
  let changed = false;
  for (const n of Object.values(db.notifs || {})) {
    if (n.userId === ctx.user.id && !n.read && (!ids || ids.includes(n.id))) { n.read = true; changed = true; }
  }
  if (changed) commit();
  return { ok: true };
});

route('POST', '/api/tasks', WRITE, (ctx) => {
  const b = ctx.body, me = ctx.user.id, t0 = now();
  const title = str(b.title, 140);
  if (!title) bad('Название задания обязательно.');
  const company = str(b.company, 60);
  if (!company) bad('Укажите компанию — без неё задание не сохраняется.');
  if (!Object.values(db.companies).some(c => c.name.toLowerCase() === company.toLowerCase())) {
    const cid = rid(6); db.companies[cid] = { id: cid, name: company, createdBy: me, createdAt: t0 };
  }
  const first = str(b.first, 2000);
  const id = rid(9);
  const num = (db.taskSeq = (db.taskSeq || 0) + 1);
  db.tasks[id] = { id, num, title, company, type: str(b.type, 40), truck: str(b.truck, 30), trailer: str(b.trailer, 30), driver: str(b.driver, 60),
    location: str(b.location, 120), urgent: !!b.urgent, monthly: !!b.monthly, pti: !!b.pti, status: 'open', createdBy: me, createdAt: t0, assignee: me,
    lastUpdateAt: first ? t0 : null, lastUpdateBy: first ? me : null, lastUpdateText: first || null, closedBy: null, closedAt: null, checklist: null };
  addUpdate(id, me, 'create', first || 'Задание создано', b.images);
  notifyTask(db.tasks[id], 'assign', 'Новое задание: ' + title, me);
  commit();
  return { id };
});
// Загрузка картинки: клиент шлёт data-URL, сервер кладёт файл в public/uploads и возвращает ссылку.
route('POST', '/api/upload', WRITE, (ctx) => {
  const url = saveDataUrlImage((ctx.body && ctx.body.data) || '');
  if (!url) bad('Не изображение или больше 6 МБ (png, jpg, gif, webp).');
  return { url };
});
function taskOr404(id) { const t = db.tasks[id]; if (!t) throw new HttpError(404, 'Задание не найдено — возможно, его удалили.'); return t; }
route('GET', '/api/tasks/:id/updates', AUTH, (ctx) => {
  taskOr404(ctx.params.id);
  return { updates: Object.values(db.updates).filter(u => u.taskId === ctx.params.id).sort((a, b) => b.at - a.at) };
});
// Удалить запись истории (апдейт/комментарий) — только руководитель (owner).
route('DELETE', '/api/tasks/:id/updates/:uid', OWNER, (ctx) => {
  const t = taskOr404(ctx.params.id);
  const u = db.updates[ctx.params.uid];
  if (!u || u.taskId !== t.id) throw new HttpError(404, 'Запись не найдена — возможно, уже удалена.');
  delete db.updates[ctx.params.uid];
  const rest = Object.values(db.updates).filter(x => x.taskId === t.id).sort((a, b) => a.at - b.at);
  const last = rest[rest.length - 1];
  if (last) touchTask(t, last.by, last.text, last.at);
  else { t.lastUpdateAt = null; t.lastUpdateBy = null; t.lastUpdateText = null; }
  commit();
  return { ok: true };
});
// Редактировать текст записи истории — только руководитель (owner).
route('POST', '/api/tasks/:id/updates/:uid/edit', OWNER, (ctx) => {
  const t = taskOr404(ctx.params.id);
  const u = db.updates[ctx.params.uid];
  if (!u || u.taskId !== t.id) throw new HttpError(404, 'Запись не найдена.');
  const text = str(ctx.body.text, 2000);
  if (!text) bad('Текст не может быть пустым.');
  u.text = text; u.editedAt = now(); u.editedBy = ctx.user.id;
  const rest = Object.values(db.updates).filter(x => x.taskId === t.id).sort((a, b) => a.at - b.at);
  const last = rest[rest.length - 1];
  if (last && last.id === u.id) t.lastUpdateText = text;
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/updates', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id), text = str(ctx.body.text, 2000);
  const images = imgList(ctx.body.images);
  if (t.status !== 'open') bad('Задание уже закрыто.');
  if (!text && !images.length) bad('Напишите текст апдейта или прикрепите фото.');
  const u = addUpdate(t.id, ctx.user.id, 'update', text, images);
  touchTask(t, ctx.user.id, text || '📷 фото', u.at);
  notifyTask(t, 'update', text || 'Прикреплено фото', ctx.user.id);
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/assign', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  const to = ctx.body.to || null;
  if (to && !(db.users[to] && db.users[to].active !== false)) bad('Такого сотрудника нет.');
  if (t.status !== 'open') bad('Задание уже закрыто.');
  t.assignee = to;
  const text = to ? db.users[to].name + ' — теперь ответственный' : 'Задание в общей очереди';
  const u = addUpdate(t.id, ctx.user.id, 'assign', text);
  touchTask(t, ctx.user.id, text, u.at);
  notifyTask(t, 'assign', text, ctx.user.id);
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/close', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.status !== 'open') bad('Задание уже закрыто.');
  const text = str(ctx.body.text, 2000);
  if (!text) bad('Напишите финальный апдейт.');
  const answers = ctx.body.answers || {};
  const checklist = {};
  for (const item of db.config.checklist) {
    const a = answers[item.id];
    if (a !== 'done' && a !== 'na') bad('Ответьте на напоминание: «' + item.label + '»');
    checklist[item.id] = { label: item.label, answer: a };
  }
  const u = addUpdate(t.id, ctx.user.id, 'close', text);
  touchTask(t, ctx.user.id, text, u.at);
  notifyTask(t, 'close', 'Задание закрыто: ' + text, ctx.user.id);
  Object.assign(t, { status: 'done', closedBy: ctx.user.id, closedAt: u.at, checklist });
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/urgent', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.status !== 'open') bad('Задание закрыто — сначала верните его в работу.');
  const urgent = !!ctx.body.urgent;
  if (t.urgent === urgent) return { ok: true };
  t.urgent = urgent;
  const text = urgent ? 'Помечено как срочное' : 'Срочность снята';
  const u = addUpdate(t.id, ctx.user.id, 'urgent', text);
  touchTask(t, ctx.user.id, text, u.at);
  notifyTask(t, 'urgent', text, ctx.user.id);
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/monthly', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.status !== 'open') bad('Задание закрыто — сначала верните его в работу.');
  const monthly = !!ctx.body.monthly;
  if (!!t.monthly === monthly) return { ok: true };
  t.monthly = monthly;
  if (monthly) { t.urgent = false; t.pti = false; } // стадии взаимоисключающие
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/pti', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.status !== 'open') bad('Задание закрыто — сначала верните его в работу.');
  const pti = !!ctx.body.pti;
  if (!!t.pti === pti) return { ok: true };
  t.pti = pti;
  if (pti) { t.urgent = false; t.monthly = false; } // стадии взаимоисключающие
  commit();
  return { ok: true };
});
route('POST', '/api/tasks/:id/reopen', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.status === 'open') return { ok: true };
  const text = 'Задание возвращено в работу';
  const u = addUpdate(t.id, ctx.user.id, 'reopen', text);
  touchTask(t, ctx.user.id, text, u.at);
  notifyTask(t, 'reopen', text, ctx.user.id);
  Object.assign(t, { status: 'open', closedBy: null, closedAt: null, checklist: null, assignee: ctx.user.id });
  commit();
  return { ok: true };
});
// Сменить компанию у задания (можно для существующих).
route('POST', '/api/tasks/:id/company', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  const company = str(ctx.body && ctx.body.company, 60);
  if (!company) bad('Укажите компанию.');
  if (!Object.values(db.companies).some(c => c.name.toLowerCase() === company.toLowerCase())) {
    const cid = rid(6); db.companies[cid] = { id: cid, name: company, createdBy: ctx.user.id, createdAt: now() };
  }
  t.company = company;
  commit();
  return { ok: true, company };
});
// Снять/вернуть очко за закрытую задачу — только руководитель (owner).
route('POST', '/api/tasks/:id/score', OWNER, (ctx) => {
  const t = taskOr404(ctx.params.id);
  t.noScore = !!(ctx.body && ctx.body.noScore);
  commit();
  return { ok: true, noScore: t.noScore };
});
route('DELETE', '/api/tasks/:id', WRITE, (ctx) => {
  const t = taskOr404(ctx.params.id);
  if (t.createdBy !== ctx.user.id && ctx.user.role !== 'owner') throw new HttpError(403, 'Удалить задание может только тот, кто его создал, или менеджер.');
  delete db.tasks[t.id];
  for (const [k, u] of Object.entries(db.updates)) if (u.taskId === t.id) delete db.updates[k];
  commit();
  return { ok: true };
});

// «Я на смене» вне графика: открывает (или продлевает) доступ на 30 минут, потом он закрывается сам.
route('POST', '/api/shift/start', AUTH, (ctx) => {
  const st = shiftStatus(ctx.user.id);
  if (st.mode === 'schedule' || st.mode === 'handover') return { ok: true, status: st };
  const cur = db.shifts[ctx.user.id], t = now();
  db.shifts[ctx.user.id] = { manual: true, startedAt: st.mode === 'manual' ? cur.startedAt : t, expiresAt: t + MANUAL_MIN * 60000 };
  commit();
  return { ok: true, status: shiftStatus(ctx.user.id) };
});
route('POST', '/api/shift/stop', AUTH, (ctx) => {
  const cur = db.shifts[ctx.user.id];
  if (cur && cur.manual && cur.expiresAt > now()) { cur.expiresAt = now(); commit(); }
  return { ok: true };
});
// Сдача смены: по каждому активному заданию за смену должна появиться запись — апдейт или закрытие.
route('POST', '/api/shift/handover', AUTH, (ctx) => {
  const me = ctx.user.id, st = shiftStatus(me);
  if (st.mode !== 'schedule' && st.mode !== 'handover') bad('Сдавать смену нужно в свою смену по графику.');
  const start = st.start;
  const to = ctx.body.to || null;
  if (to && (to === me || !db.users[to] || db.users[to].active === false)) bad('Выберите, кому передаёте смену.');
  const texts = {};
  for (const it of Array.isArray(ctx.body.items) ? ctx.body.items : []) {
    const text = str(it && it.text, 2000);
    if (text && db.tasks[it.taskId] && db.tasks[it.taskId].status === 'open') texts[it.taskId] = text;
  }
  const missing = Object.values(db.tasks).filter(t => t.status === 'open' && lastAct(t) < start && !texts[t.id]);
  if (missing.length) bad('Напишите апдейт или закройте: ' + missing.map(t => '«' + t.title + '»').join(', '));
  const at = now(), items = [];
  for (const t of Object.values(db.tasks)) {
    if (t.status !== 'open') continue;
    const text = texts[t.id], isMine = t.assignee === me;
    if (!text && !isMine) continue;
    if (text) { addUpdate(t.id, me, 'handover', text); touchTask(t, me, text, at); }
    if (isMine && to) t.assignee = to;
    items.push({ taskId: t.id, title: t.title, text: text || t.lastUpdateText || '' });
  }
  const id = rid(9);
  db.handovers[id] = { id, by: me, at, to, shiftStartedAt: start, note: str(ctx.body.note, 3000), items };
  delete db.shifts[me];
  commit();
  return { ok: true };
});

route('POST', '/api/companies', PERM('companies'), (ctx) => {
  const name = str(ctx.body.name, 60);
  if (!name) bad('Введите название компании.');
  if (Object.values(db.companies).some(c => c.name.toLowerCase() === name.toLowerCase())) bad('Такая компания уже есть.');
  const id = rid(6); db.companies[id] = { id, name, createdBy: ctx.user.id, createdAt: now() }; commit();
  return { id };
});
route('PATCH', '/api/companies/:id', PERM('companies'), (ctx) => {
  const c = db.companies[ctx.params.id];
  if (!c) bad('Компания не найдена.');
  const b = ctx.body || {};
  if (b.name != null) {
    const name = str(b.name, 80);
    if (!name) bad('Введите название компании.');
    if (Object.values(db.companies).some(x => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) bad('Такая компания уже есть.');
    c.name = name;
  }
  if (b.address != null) c.address = str(b.address, 200);
  if (b.usdot != null) c.usdot = str(b.usdot, 40);
  if (b.mc != null) c.mc = str(b.mc, 40);
  commit();
  return { ok: true };
});
route('DELETE', '/api/companies/:id', OWNER, (ctx) => {
  onlyMirzo(ctx);
  const cid = ctx.params.id;
  delete db.companies[cid];
  for (const u of Object.values(db.units)) if (u.companyId === cid) delete db.units[u.id];
  commit(); return { ok: true };
});

// ===== Юниты компании: траки и трейлеры =====
const UNIT_INFO_KEYS = ['vin', 'make', 'year', 'fuelType', 'state', 'country', 'grossWeight', 'axles', 'unladenWeight', 'color', 'inService', 'plate', 'purchaseType', 'equipProvider', 'ifta', 'fuelCards', 'tolls', 'eld', 'tablets', 'cameras', 'other', 'iftaSticker', 'hutSticker', 'notes', 'annInsp', 'curMileage', 'nextOil', 'nextDue', 'lastPmDate', 'lastPmMileage', 'trailerAnn', 'pti', 'oilLast', 'oilCur'];
function pickInfo(src) {
  const out = {}; if (!src || typeof src !== 'object') return out;
  for (const k of UNIT_INFO_KEYS) if (src[k] != null) out[k] = str(src[k], k === 'notes' ? 2000 : 120);
  return out;
}
route('POST', '/api/units', WRITE, (ctx) => {
  const b = ctx.body || {};
  const companyId = str(b.companyId, 20);
  if (!db.companies[companyId]) bad('Компания не найдена.');
  const kind = b.kind === 'trailer' ? 'trailer' : 'truck';
  const number = str(b.number, 40);
  if (!number) bad('Укажите номер юнита.');
  const vin = str((b.info || {}).vin, 120);
  const plate = str((b.info || {}).plate, 120);
  if (!vin) bad('Укажите VIN.');
  if (!plate) bad('Укажите Plate (гос. номер).');
  const normUnit = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nvin = normUnit(vin), nplate = normUnit(plate);
  for (const ex of Object.values(db.units)) {
    const ei = ex.info || {};
    if (nvin && normUnit(ei.vin) === nvin) bad('Юнит с таким VIN уже существует (№ ' + ex.number + ').');
    if (nplate && normUnit(ei.plate) === nplate) bad('Юнит с таким Plate уже существует (№ ' + ex.number + ').');
  }
  const status = b.status === 'inactive' ? 'inactive' : 'active';
  const ownership = ['own', 'rent', 'comp'].includes(b.ownership) ? b.ownership : classifyOwnership(number);
  const driver = str(b.driver, 80);
  const docs = Array.isArray(b.docs) ? b.docs.map(d => ({ name: str(d && d.name, 120) })).filter(d => d.name).slice(0, 50) : [];
  const info = pickInfo(b.info);
  const id = rid(8);
  db.units[id] = { id, companyId, kind, number, ownership, driver, status, info, docs, createdBy: ctx.user.id, createdAt: now() };
  commit();
  return { id };
});
route('PATCH', '/api/units/:id', WRITE, (ctx) => {
  const u = db.units[ctx.params.id];
  if (!u) bad('Юнит не найден.');
  const b = ctx.body || {};
  if (b.number != null) { const n = str(b.number, 40); if (n) u.number = n; }
  if (b.kind === 'truck' || b.kind === 'trailer') u.kind = b.kind;
  if (['own', 'rent', 'comp'].includes(b.ownership)) u.ownership = b.ownership;
  if (b.status === 'active' || b.status === 'inactive') u.status = b.status;
  if (b.driver != null) u.driver = str(b.driver, 80);
  if (b.info && typeof b.info === 'object') {
    const normUnit = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const nvin = b.info.vin != null ? normUnit(str(b.info.vin, 120)) : null;
    const nplate = b.info.plate != null ? normUnit(str(b.info.plate, 120)) : null;
    for (const ex of Object.values(db.units)) {
      if (ex.id === u.id) continue;
      const ei = ex.info || {};
      if (nvin && normUnit(ei.vin) === nvin) bad('Юнит с таким VIN уже существует (№ ' + ex.number + ').');
      if (nplate && normUnit(ei.plate) === nplate) bad('Юнит с таким Plate уже существует (№ ' + ex.number + ').');
    }
    u.info = u.info || {};
    for (const k of UNIT_INFO_KEYS) if (b.info[k] != null) u.info[k] = str(b.info[k], k === 'notes' ? 2000 : 120);
  }
  if (Array.isArray(b.docs)) {
    u.docs = b.docs.map(dd => ({ name: str(dd && dd.name, 120), url: str(dd && dd.url, 300) }))
      .filter(dd => dd.name).slice(0, 100);
  }
  commit();
  return { ok: true };
});
route('DELETE', '/api/units/:id', PERM('unitDelete'), (ctx) => { delete db.units[ctx.params.id]; commit(); return { ok: true }; });

// ===== Поиск ремонтных шопов (truck/trailer) — бесплатно через OSM (Nominatim + Overpass) =====
const SHOP_HEADERS = { 'User-Agent': 'PeresmenkaTMS/1.0 fleet-repair-finder (mirzokli4ev@gmail.com)' };
const SHOP_CACHE = new Map();
route('GET', '/api/shops/geocode', AUTH, async (ctx) => {
  const q = str(ctx.query.get('q'), 200);
  if (!q) bad('Укажите адрес или город.');
  const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=us&q=' + encodeURIComponent(q);
  let arr;
  try { const r = await fetch(url, { headers: SHOP_HEADERS }); if (!r.ok) throw 0; arr = await r.json(); }
  catch (e) { throw new HttpError(502, 'Геокодер недоступен, попробуйте ещё раз.'); }
  return { results: (arr || []).map(x => ({ label: x.display_name, lat: +x.lat, lon: +x.lon })) };
});
route('GET', '/api/shops/near', AUTH, async (ctx) => {
  const lat = +ctx.query.get('lat'), lon = +ctx.query.get('lon');
  if (!isFinite(lat) || !isFinite(lon)) bad('Нет координат.');
  const radius = Math.min(Math.max(parseInt(ctx.query.get('radius'), 10) || 40000, 2000), 160000);
  const A = '(around:' + radius + ',' + lat + ',' + lon + ')';
  const q = '[out:json][timeout:25];(' +
    'nwr' + A + '[shop=truck_repair];' +
    'nwr' + A + '[shop=car_repair][hgv=yes];' +
    'nwr' + A + '[shop=car_repair]["service:vehicle:truck_repair"=yes];' +
    'nwr' + A + '[shop=tyres][hgv=yes];' +
    'nwr' + A + '[amenity=vehicle_inspection];' +
    'nwr' + A + '[shop~"car_repair|truck_repair"]["name"~"truck|diesel|trailer|fleet|semi|big rig",i];' +
    ');out center tags 80;';
  const cacheKey = lat.toFixed(2) + ',' + lon.toFixed(2) + ',' + radius;
  const cached = SHOP_CACHE.get(cacheKey);
  if (cached && (now() - cached.at) < 6 * 3600 * 1000) return { shops: cached.shops };
  const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  let data = null, gotAny = false;
  // два прохода по зеркалам — публичный Overpass бывает нестабилен
  for (let attempt = 0; attempt < 2 && !(data && data.elements && data.elements.length); attempt++) {
    for (const ep of OVERPASS) {
      try {
        const r = await fetch(ep, { method: 'POST', headers: SHOP_HEADERS, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(14000) });
        if (!r.ok) continue;
        const txt = await r.text();
        if (txt[0] !== '{') continue;
        const d = JSON.parse(txt);
        gotAny = true;
        if (d.elements && d.elements.length) { data = d; break; }
        if (!data) data = d; // валидный пустой ответ запомним как запасной
      } catch (e) { /* таймаут/сбой — следующее зеркало */ }
    }
  }
  if (!data && !gotAny) throw new HttpError(502, 'Сервис поиска шопов сейчас занят, попробуйте ещё раз через минуту.');
  if (!data) data = { elements: [] };
  const R = 6371000, toR = d => d * Math.PI / 180;
  const dist = (la, lo) => { const dLa = toR(la - lat), dLo = toR(lo - lon); const a = Math.sin(dLa / 2) ** 2 + Math.cos(toR(lat)) * Math.cos(toR(la)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); };
  const seen = new Set(), out = [];
  for (const el of (data.elements || [])) {
    const la = el.lat != null ? el.lat : (el.center && el.center.lat);
    const lo = el.lon != null ? el.lon : (el.center && el.center.lon);
    if (la == null || lo == null) continue;
    const t = el.tags || {};
    const name = t.name || t.operator || 'Без названия';
    const key = name + '|' + la.toFixed(4) + '|' + lo.toFixed(4);
    if (seen.has(key)) continue; seen.add(key);
    const addr = [t['addr:housenumber'], t['addr:street'], t['addr:city'], t['addr:state'], t['addr:postcode']].filter(Boolean).join(', ');
    out.push({ name, lat: la, lon: lo, dist: Math.round(dist(la, lo)), phone: t.phone || t['contact:phone'] || '', addr, website: t.website || t['contact:website'] || '', hours: t.opening_hours || '', kind: t.shop || t.amenity || '' });
  }
  out.sort((a, b) => a.dist - b.dist);
  const shops = out.slice(0, 60);
  if (shops.length) { SHOP_CACHE.set(cacheKey, { at: now(), shops }); if (SHOP_CACHE.size > 300) SHOP_CACHE.delete(SHOP_CACHE.keys().next().value); }
  return { shops };
});

// Документы юнита: загрузка файла (PDF/картинка) и удаление.
route('POST', '/api/units/:id/docs', WRITE, (ctx) => {
  const u = db.units[ctx.params.id];
  if (!u) bad('Юнит не найден.');
  const b = ctx.body || {};
  const url = saveDataUrlDoc(b.data || '');
  if (!url) bad('Не удалось загрузить: нужен PDF или изображение до 25 МБ.');
  const name = str(b.name, 120) || ('Документ.' + url.split('.').pop());
  const cat = b.cat === 'photo' ? 'photo' : 'doc';
  if (!Array.isArray(u.docs)) u.docs = [];
  u.docs.push({ name, url, cat });
  commit();
  return { ok: true, url };
});
route('DELETE', '/api/units/:id/docs', OWNER, (ctx) => {
  onlyMirzo(ctx);
  const u = db.units[ctx.params.id];
  if (!u) bad('Юнит не найден.');
  const url = str((ctx.body || {}).url, 300);
  if (Array.isArray(u.docs)) u.docs = u.docs.filter(d => d.url !== url);
  // удаляем сам файл, если он лежит внутри uploads
  try {
    if (url.startsWith('/uploads/')) {
      const fp = path.normalize(path.join(PUB, url));
      if (fp.startsWith(UPLOADS + path.sep)) fs.unlinkSync(fp);
    }
  } catch (e) {}
  commit();
  return { ok: true };
});

route('PUT', '/api/config/checklist', PERM('config'), (ctx) => {
  const items = (Array.isArray(ctx.body.items) ? ctx.body.items : [])
    .map(i => ({ id: str(i && i.id, 30) || rid(4), label: str(i && i.label, 200) })).filter(i => i.label).slice(0, 12);
  if (!items.length) bad('Нужно хотя бы одно напоминание.');
  db.config.checklist = items; commit();
  return { ok: true };
});
// Короткая форма (название + первый апдейт) по умолчанию; подробную менеджер включает в настройках.
route('PUT', '/api/config/task-form', PERM('config'), (ctx) => {
  db.config.extendedTaskForm = !!ctx.body.extended; commit();
  return { ok: true };
});
route('PUT', '/api/config/schedule', PERM('schedule'), (ctx) => {
  const days = ctx.body.days;
  if (!Array.isArray(days) || days.length !== 7) bad('График должен содержать 7 дней.');
  const clean = days.map(list => (Array.isArray(list) ? list : []).filter(x => x && db.users[x.userId] && isTime(x.start) && isTime(x.end) && x.start !== x.end)
    .map(x => ({ userId: x.userId, start: x.start, end: x.end })));
  db.config.schedule = Object.assign({}, db.config.schedule, { days: clean }); commit();
  return { ok: true };
});

route('POST', '/api/admin/users', OWNER, (ctx) => {
  const b = ctx.body, login = str(b.login, 32).toLowerCase(), name = str(b.name, 40);
  if (!name) bad('Введите имя.');
  if (!/^[a-z0-9._-]{2,32}$/.test(login)) bad('Логин: латиница, цифры, точка, дефис; от 2 символов.');
  if (findByLogin(login)) bad('Такой логин уже занят.');
  const pw = typeof b.password === 'string' ? b.password : '';
  if (pw && pw.length < MIN_PASS) bad('Пароль должен быть не короче 4 символов.');
  const id = 'u-' + rid(6);
  db.users[id] = { id, login, name, role: 'staff', label: str(b.label, 40), color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#8fb9e0',
    active: true, createdAt: now(), pass: pw ? hashSecret(pw) : null, invite: null };
  commit();
  return { id };
});
route('POST', '/api/admin/users/:id/password', OWNER, (ctx) => {
  const u = db.users[ctx.params.id]; if (!u) throw new HttpError(404, 'Сотрудник не найден.');
  const pw = typeof ctx.body.password === 'string' ? ctx.body.password : '';
  if (pw.length < MIN_PASS) bad('Пароль должен быть не короче 4 символов.');
  u.pass = hashSecret(pw); u.invite = null;
  dropSessions(u.id, u.id === ctx.user.id ? ctx.session.token : null);
  commit();
  return { ok: true };
});
route('PATCH', '/api/admin/users/:id', OWNER, (ctx) => {
  const u = db.users[ctx.params.id]; if (!u) throw new HttpError(404, 'Сотрудник не найден.');
  const b = ctx.body;
  if ('name' in b) { const v = str(b.name, 40); if (!v) bad('Имя не может быть пустым.'); u.name = v; }
  if ('label' in b) u.label = str(b.label, 40);
  if ('color' in b && /^#[0-9a-f]{6}$/i.test(b.color)) u.color = b.color;
  if ('active' in b) {
    if (u.role === 'owner') bad('Менеджера отключить нельзя.');
    u.active = !!b.active; if (!u.active) dropSessions(u.id);
  }
  if ('perms' in b && b.perms && typeof b.perms === 'object') {
    if (u.role === 'owner') bad('У менеджера и так полный доступ.');
    u.perms = u.perms || {};
    for (const k of PERM_KEYS) u.perms[k] = !!b.perms[k];
  }
  commit();
  return { ok: true };
});
route('POST', '/api/admin/users/:id/invite', OWNER, (ctx) => {
  const u = db.users[ctx.params.id]; if (!u) throw new HttpError(404, 'Сотрудник не найден.');
  const code = makeCode();
  u.invite = Object.assign(hashSecret(normCode(code)), { expires: now() + INVITE_TTL });
  commit();
  return { code, login: u.login, expires: u.invite.expires };
});

/* ---------- игры ---------- */
// Результаты игр. Играть можно в любое время, это не меняет задания.
const GAMES = {
  'us-states': { modes: { '30': 30, '50': 50 } },
  'state-abbr': { modes: { 'toname': 50, 'toabbr': 50, 'mixed': 50 } }
};
if (!db.games) db.games = {};
if (!db.suggestions) db.suggestions = {};
const UPLOADS = path.join(PUB, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });
// data:image/...;base64,... → сохраняет файл в public/uploads, возвращает путь /uploads/xxx.ext
function saveDataUrlImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) return null; // до 6МБ на картинку
  const name = rid(10) + '.' + ext;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  return '/uploads/' + name;
}
// Документ юнита: картинка или PDF, до 25 МБ. data:(image|application/pdf);base64,...
function saveDataUrlDoc(dataUrl) {
  const m = /^data:(image\/(png|jpe?g|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const ext = m[1] === 'application/pdf' ? 'pdf' : (m[2] === 'jpeg' ? 'jpg' : m[2]);
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > 25 * 1024 * 1024) return null;
  const name = rid(12) + '.' + ext;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  return '/uploads/' + name;
}
// результаты первой версии хранили проценты и «correct» — это то же число штатов с первой попытки
const gamePoints = r => (typeof r.points === 'number' ? r.points : r.correct || 0);
function gameOr404(id) { const g = GAMES[id]; if (!g) throw new HttpError(404, 'Такой игры нет.'); return g; }
route('POST', '/api/games/:game/result', AUTH, (ctx) => {
  const g = gameOr404(ctx.params.game), b = ctx.body;
  const mode = String(b.mode), total = g.modes[mode];
  if (!total) bad('Неизвестный режим игры.');
  // Очки = штаты, найденные с первой попытки (0…total)
  const points = Math.round(Number(b.points)), timeMs = Math.round(Number(b.timeMs));
  if (!(points >= 0 && points <= total) || !(timeMs >= 5000 && timeMs < 6 * 36e5)) bad('Некорректный результат.');
  const id = rid(8);
  db.games[id] = { id, game: ctx.params.game, mode, userId: ctx.user.id, points, total, timeMs, at: now() };
  commit();
  return { id };
});
// ===== предложения улучшений (любой сотрудник) → только в Telegram-группу =====
const TG_CFG_FILE = path.join(DATA, 'tg.json');
function tgCfg() { try { return JSON.parse(fs.readFileSync(TG_CFG_FILE, 'utf8')); } catch (e) { return {}; } }
// Ссылка-страница скриншотера → достаём прямой URL картинки (og:image)
async function resolveImageUrl(u) {
  try {
    const r = await fetch(u, { redirect: 'follow' });
    const ct = r.headers.get('content-type') || '';
    if (ct.indexOf('image/') === 0) return u;
    if (ct.indexOf('text/html') === 0) {
      const html = await r.text();
      const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
      if (m) return m[1];
    }
  } catch (e) {}
  return u;
}
async function notifySuggestion(s) {
  const cfg = tgCfg();
  if (!cfg.token || !cfg.chatId) return;
  const base = cfg.base || 'https://peresmenka.astrotms.com';
  const name = db.users[s.by] ? db.users[s.by].name : '—';
  const caption = '💡 Новое предложение\nОт: ' + name + (s.text ? '\n\n' + s.text : '');
  const api = m => 'https://api.telegram.org/bot' + cfg.token + '/' + m;
  const post = (m, body) => fetch(api(m), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    let imgs = (s.images || []).map(p => /^https?:\/\//i.test(p) ? p : base + p);
    imgs = await Promise.all(imgs.map(u => /^https?:\/\//i.test(u) && u.indexOf(base) !== 0 ? resolveImageUrl(u) : u));
    if (imgs.length === 1) {
      await post('sendPhoto', { chat_id: cfg.chatId, photo: imgs[0], caption: caption.slice(0, 1024) });
    } else if (imgs.length > 1) {
      const media = imgs.slice(0, 10).map((u, i) => Object.assign({ type: 'photo', media: u }, i === 0 ? { caption: caption.slice(0, 1024) } : {}));
      await post('sendMediaGroup', { chat_id: cfg.chatId, media });
    } else {
      await post('sendMessage', { chat_id: cfg.chatId, text: caption });
    }
  } catch (e) { console.log('TG notify err', e.message); }
}
route('POST', '/api/suggestions', AUTH, (ctx) => {
  const text = str(ctx.body.text, 4000);
  const imgsIn = Array.isArray(ctx.body.images) ? ctx.body.images.slice(0, 6) : [];
  const images = [];
  for (const d of imgsIn) {
    if (typeof d === 'string' && /^https?:\/\//i.test(d)) { images.push(d.slice(0, 500)); continue; }
    const p = saveDataUrlImage(d); if (p) images.push(p);
  }
  if (!text && !images.length) bad('Напиши предложение или приложи фото.');
  // Предложения нигде не хранятся на сайте — только уходят в Telegram-группу.
  notifySuggestion({ by: ctx.user.id, text, images }).catch(() => {});
  return { ok: true };
});
route('GET', '/api/games/:game/leaders', AUTH, (ctx) => {
  gameOr404(ctx.params.game);
  const mode = String(ctx.query.get('mode') || '30');
  const rows = Object.values(db.games).filter(r => r.game === ctx.params.game && r.mode === mode);
  const better = (a, b) => gamePoints(a) !== gamePoints(b) ? gamePoints(a) > gamePoints(b) : a.timeMs < b.timeMs;
  const best = {}, plays = {};
  for (const r of rows) {
    plays[r.userId] = (plays[r.userId] || 0) + 1;
    if (!best[r.userId] || better(r, best[r.userId])) best[r.userId] = r;
  }
  const leaders = Object.values(best).sort((a, b) => gamePoints(b) - gamePoints(a) || a.timeMs - b.timeMs)
    .map(r => ({ userId: r.userId, points: gamePoints(r), timeMs: r.timeMs, at: r.at, plays: plays[r.userId] }));
  return { leaders, totalPlays: rows.length };
});

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 25 * 1024 * 1024) { reject(new HttpError(413, 'Слишком большой запрос.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(v && typeof v === 'object' ? v : {}); }
      catch (e) { reject(new HttpError(400, 'Некорректный JSON.')); }
    });
    req.on('error', reject);
  });
}
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || !path.extname(rel)) rel = '/index.html';
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено'); }
    const ext = path.extname(file);
    // Картинки кэшируем надолго, код (html/js/css) — всегда ревалидируем,
    // чтобы правки доходили сразу (без застревания в кэше Cloudflare/браузера).
    const longCache = ext === '.avif' || ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp' || ext === '.svg' || ext === '.ico';
    const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream' };
    if (longCache) {
      headers['Cache-Control'] = 'public, max-age=86400';
    } else {
      // Код (html/js/css) — вообще не хранить: иначе браузер ревалидирует старую
      // копию через 304 (CF добавляет ETag) и подсовывает устаревший файл.
      headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
      headers['Pragma'] = 'no-cache';
      headers['Expires'] = '0';
    }
    res.writeHead(200, headers);
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', CSP);
  const url = new URL(req.url, 'http://local');
  // Файлы из /uploads (сканы документов) можно встраивать в iframe на своём же домене — для превью PDF.
  if (url.pathname.startsWith('/uploads/')) res.setHeader('Content-Security-Policy', CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
  const ip = req.socket.remoteAddress || '';
  try {
    if (url.pathname === '/api/events' && req.method === 'GET') {
      if (!sessionOf(req)) return send(res, 401, { error: 'Нужно войти.' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 3000\nevent: change\ndata: ' + db.rev + '\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      return serveStatic(req, res, url.pathname);
    }
    const r = routes.find(x => x.method === req.method && x.re.test(url.pathname));
    if (!r) return send(res, 404, { error: 'Нет такого адреса.' });
    if (req.method !== 'GET' && req.headers['x-ps'] !== '1') return send(res, 403, { error: 'Запрос отклонён.' });
    const ctx = { req, res, ip, query: url.searchParams, params: url.pathname.match(r.re).groups || {} };
    if (r.opts.auth) {
      const ses = sessionOf(req);
      if (!ses) return send(res, 401, { error: 'Нужно войти.' });
      ctx.session = ses; ctx.user = ses.user;
      if (r.opts.owner && ses.user.role !== 'owner') return send(res, 403, { error: 'Это может только менеджер.' });
      if (r.opts.perm && !hasPerm(ses.user, r.opts.perm)) return send(res, 403, { error: 'Нет доступа к этому разделу.' });
      if (r.opts.write && !canWrite(ses.user)) return send(res, 403, { error: 'Сейчас не твоя смена — только просмотр. Нажми «Я на смене», чтобы открыть доступ на ' + MANUAL_MIN + ' минут.', code: 'off_shift' });
    }
    ctx.body = req.method === 'GET' ? {} : await readBody(req);
    send(res, 200, await r.fn(ctx));
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Ошибка сервера. Попробуйте ещё раз.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log('Пересменка запущена.');
  console.log('  На этом Маке:  http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
    if (a.family !== 'IPv4' || a.internal) continue;
    const kind = a.address.startsWith('100.') ? 'Tailscale' : 'локальная сеть';
    console.log('  ' + kind + ':  http://' + a.address + ':' + PORT);
  }
});
