import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Resolve db.json: in production same path, dev reads from ../data/db.json relative to next/
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), '..', 'data');

const DB_FILE = path.join(DATA_DIR, 'db.json');

// ---- Types ----
export interface PassHash { salt: string; hash: string }
export interface InviteHash { salt: string; hash: string; expires?: number }

export interface DbUser {
  id: string;
  login: string;
  aliases: string[];
  name: string;
  role: 'owner' | 'staff';
  label: string;
  color: string;
  avatar?: string | null;
  active: boolean;
  createdAt: number;
  pass: PassHash | null;
  invite: InviteHash | null;
  perms?: Record<string, boolean>;
}

export interface DbUnit {
  id: string;
  number: string;
  kind: 'truck' | 'trailer';
  driver?: string | null;
  ownership: 'comp' | 'own' | 'rent';
  status: 'active' | 'inactive';
  companyId?: string | null;
  info?: Record<string, string>;
  docs?: string[];
  createdAt: number;
  createdBy: string;
}

export interface DbCompany {
  id: string;
  name: string;
  address?: string;
  usdot?: string;
  mc?: string;
  createdAt: number;
  createdBy: string;
}

export interface DbTask {
  id: string;
  num: number;
  title: string;
  company: string;
  type?: string;
  truck?: string;
  trailer?: string;
  driver?: string;
  location?: string;
  urgent: boolean;
  monthly: boolean;
  pti: boolean;
  status: 'open' | 'done';
  createdBy: string;
  createdAt: number;
  assignee: string;
  lastUpdateAt: number | null;
  lastUpdateBy: string | null;
  lastUpdateText: string | null;
  closedBy: string | null;
  closedAt: number | null;
  checklist: unknown;
}

export interface DbSession {
  userId: string;
  createdAt: number;
}

export interface DbNotif {
  id: string;
  userId: string;
  taskId?: string;
  kind: string;
  text: string;
  at: number;
  read: boolean;
}

export interface DbHandover {
  id: string;
  from?: string;
  by?: string;
  to: string | null;
  at: number;
  note?: string;
  items?: Array<{ taskId: string; title: string; text: string }>;
}

export interface Db {
  version: number;
  rev: number;
  taskSeq: number;
  users: Record<string, DbUser>;
  sessions: Record<string, DbSession>;
  tasks: Record<string, DbTask>;
  updates: Record<string, unknown>;
  handovers: Record<string, DbHandover>;
  shifts: Record<string, unknown>;
  companies: Record<string, DbCompany>;
  units: Record<string, DbUnit>;
  notifs: Record<string, DbNotif>;
  pushSubs: Record<string, unknown[]>;
  games?: Record<string, unknown>;
  config: {
    checklist: { id: string; label: string }[];
    schedule: unknown;
    extendedTaskForm?: boolean;
  };
}

let _db: Db | null = null;
let _mtime = 0;

export function readDb(): Db {
  const stat = fs.statSync(DB_FILE, { throwIfNoEntry: false });
  const mt = stat?.mtimeMs ?? 0;
  if (!_db || mt > _mtime) {
    _db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Db;
    _mtime = mt;
  }
  return _db;
}

let _saveTimer: ReturnType<typeof setTimeout> | null = null;

export function writeDb(db: Db): void {
  _db = db;
  _mtime = Date.now();
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DB_FILE);
  }, 150);
}

// ---- Auth helpers ----
const SESSION_TTL = 60 * 864e5; // 60 days

export function checkSecret(secret: string, rec: PassHash | InviteHash | null): boolean {
  if (!rec || !rec.salt || !rec.hash) return false;
  const a = crypto.scryptSync(String(secret), rec.salt, 64);
  const b = Buffer.from(rec.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashSecret(secret: string): PassHash {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(String(secret), salt, 64).toString('hex') };
}

export function findByLogin(login: string): DbUser | undefined {
  const db = readDb();
  const lo = String(login || '').toLowerCase().trim();
  return Object.values(db.users).find(
    u => u.login === lo || (u.aliases || []).includes(lo)
  );
}

export function sessionUser(token: string | undefined): DbUser | null {
  if (!token) return null;
  const db = readDb();
  const ses = db.sessions[token];
  if (!ses) return null;
  if (Date.now() - ses.createdAt > SESSION_TTL) return null;
  const u = db.users[ses.userId];
  if (!u || u.active === false) return null;
  return u;
}
