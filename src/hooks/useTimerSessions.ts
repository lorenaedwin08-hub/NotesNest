'use client';

import { useMemo, useCallback, useState, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '@/lib/storage';
import { generateId } from '@/lib/utils';
import type { TimerSession } from '@/lib/types';

/**
 * Hook that manages timer session history.
 */
export function useTimerSessions() {
  const [sessions, setSessions] = useLocalStorage<TimerSession[]>(
    STORAGE_KEYS.TIMER_SESSIONS,
    [],
  );

  // Track whether we've hydrated from localStorage
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    setIsLoaded(true);
  }, []);

  // ── Derived data ──────────────────────────────────────────────

  const totalStudyTime = useMemo(
    () => sessions.reduce((sum, s) => sum + s.duration, 0),
    [sessions],
  );

  // ── CRUD ──────────────────────────────────────────────────────

  const addSession = useCallback(
    (
      data: Omit<TimerSession, 'id' | 'createdAt'>,
    ): TimerSession => {
      const newSession: TimerSession = {
        ...data,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      setSessions((prev) => [...prev, newSession]);
      return newSession;
    },
    [setSessions],
  );

  const deleteSession = useCallback(
    (id: string): void => {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    },
    [setSessions],
  );

  return {
    sessions,
    isLoaded,
    addSession,
    deleteSession,
    totalStudyTime,
  };
}
