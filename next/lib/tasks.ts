import crypto from 'crypto';
import { Db, DbTask } from './db';

export const rid = (n = 12) => crypto.randomBytes(n).toString('base64url');
export const now = () => Date.now();
export const str = (v: unknown, max = 200) =>
  String(v ?? '').trim().slice(0, max);

export function addUpdate(
  db: Db,
  taskId: string,
  by: string,
  kind: string,
  text: string,
  images?: string[]
) {
  const id = rid(9);
  const at = now();
  const imgs = Array.isArray(images) ? images.filter(Boolean).slice(0, 10) : [];
  (db.updates as Record<string, unknown>)[id] = { id, taskId, by, kind, text, images: imgs, at };
  return { id, at };
}

export function touchTask(t: DbTask, by: string, text: string, at: number) {
  t.lastUpdateAt = at;
  t.lastUpdateBy = by;
  t.lastUpdateText = text;
}
