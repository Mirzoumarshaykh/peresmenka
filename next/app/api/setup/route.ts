import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db';

export async function GET() {
  const db = readDb();
  const owner = Object.values(db.users).find(u => u.role === 'owner');
  const ownerReady = !!(owner && owner.pass);
  return NextResponse.json({ ownerReady });
}
