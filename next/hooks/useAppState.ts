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
  noScore?: boolean;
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

export interface AppHandover {
  id: string; by: string; at: number; to: string | null; note?: string;
  items?: Array<{ taskId: string; title: string; text: string }>;
}

export interface AppNotif {
  id: string; userId: string; taskId?: string; kind: string; text: string; at: number; read: boolean;
}

export interface AppGameResult {
  id: string; game: string; userId: string; points: number; timeMs: number; mode: string; at: number;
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
  extendedTaskForm?: boolean;
  shifts?: Record<string, { start: number; manual?: boolean }>;
  handovers?: AppHandover[];
  notifs?: AppNotif[];
  vapidKey?: string;
  games?: AppGameResult[];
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

    // SSE for real-time updates, fallback to polling
    let es: EventSource | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      try {
        es = new EventSource('/api/events');
        es.onmessage = (e) => {
          try {
            const d = JSON.parse(e.data);
            if (d.rev !== undefined && d.rev !== revRef.current) refresh();
          } catch {}
        };
        es.onerror = () => {
          // SSE failed, fall back to polling
          if (es) { es.close(); es = null; }
          if (!pollInterval) pollInterval = setInterval(refresh, 20000);
        };
      } catch {
        pollInterval = setInterval(refresh, 20000);
      }
    } else {
      pollInterval = setInterval(refresh, 20000);
    }

    return () => {
      if (es) es.close();
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [refresh]);

  return { state, loading, error, refresh };
}
