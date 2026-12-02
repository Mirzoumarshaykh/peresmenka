import { cookies } from 'next/headers';
import { sessionUser, DbUser } from './db';

export async function getSessionUser(): Promise<DbUser | null> {
  const store = await cookies();
  const token = store.get('ps_session')?.value;
  return sessionUser(token);
}
