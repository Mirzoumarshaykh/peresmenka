'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

export interface AppUser {
  id: string; name: string; login: string; role: 'owner' | 'staff';
  label: string; color: string; avatar?: string | null; active: boolean;
  perms?: Record<string, boolean>;
}

export interface AppTask {
  id: string; num: number; title: string; company: string;
  type?: string; truck?: string; trailer?: string; driver?: string; location?: string;
  urgent: boolean; monthly: boolean; pti: boolean;
  status: 'open' | 'done';
  createdBy: string; createdAt: number; assignee: string;
  lastUpdateAt: number | null; lastUpdateBy: string | null; lastUpdateText: string | null;
  closedBy: string | null; closedAt: number | null; checklist: unknown;
}

export interface AppCompany {
  id: string; name: string; address?: string; usdot?: string; mc?: string;
  createdAt: number; createdBy: string;
}

export interface AppUnit {
  id: string; number: string; kind: 'truck' | 'trailer';
  driver?: string | null; ownership: 'comp' | 'own' | 'rent';
  status: 'active' | 'inactive'; companyId?: string | null;
  info?: Record<string, string>; docs?: Array<{ name: string; url?: string; cat?: string }>;
  createdAt: number; createdBy: string;
}

export interface AppState {
  rev: number;
  me: AppUser;
  users: AppUser[];
  open: AppTask[];
  done: AppTask[];
  companies: AppCompany[];
  units: AppUnit[];
  checklist: { id: string; label: string }[];
  schedule: unknown;
}

export function useAppState() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const revRef = useRef(-1);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) { setError('Ошибка загрузки'); return; }
      const data: AppState = await res.json();
      if (data.rev !== revRef.current) {
        revRef.current = data.rev;
        setState(data);
      }
      setError(null);
    } catch {
      setError('Нет соединения');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 20000);
    return () => clearInterval(interval);
  }, [refresh]);

  return { state, loading, error, refresh };
}
