'use client';

import { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '@/lib/storage';
import { generateId } from '@/lib/utils';
import type { Reminder } from '@/lib/types';

/**
 * Hook that manages reminders with notification support.
 */
export function useReminders() {
  const [reminders, setReminders] = useLocalStorage<Reminder[]>(
    STORAGE_KEYS.REMINDERS,
    [],
  );

  const [notificationStatus, setNotificationStatus] = useState<
    'default' | 'granted' | 'denied'
  >('default');

  // Track which reminders have already been fired this session to avoid duplicates
  const firedRef = useRef<Set<string>>(new Set());

  // Sync notification permission status on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationStatus(
        Notification.permission as 'default' | 'granted' | 'denied',
      );
    }
  }, []);

  // ── Derived data ──────────────────────────────────────────────

  const activeReminders = useMemo(() => {
    const now = Date.now();
    return reminders
      .filter((r) => r.enabled && new Date(r.dateTime).getTime() > now)
      .sort(
        (a, b) =>
          new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
      );
  }, [reminders]);

  // ── CRUD ──────────────────────────────────────────────────────

  const addReminder = useCallback(
    (data: Omit<Reminder, 'id' | 'createdAt' | 'enabled'>): Reminder => {
      const newReminder: Reminder = {
        ...data,
        id: generateId(),
        enabled: true,
        createdAt: new Date().toISOString(),
      };
      setReminders((prev) => [...prev, newReminder]);
      return newReminder;
    },
    [setReminders],
  );

  const updateReminder = useCallback(
    (
      id: string,
      data: Partial<Omit<Reminder, 'id' | 'createdAt'>>,
    ): void => {
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...data } : r)),
      );
    },
    [setReminders],
  );

  const deleteReminder = useCallback(
    (id: string): void => {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      firedRef.current.delete(id);
    },
    [setReminders],
  );

  const toggleReminder = useCallback(
    (id: string): void => {
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
      );
    },
    [setReminders],
  );

  // ── Notifications ─────────────────────────────────────────────

  const requestNotificationPermission =
    useCallback(async (): Promise<NotificationPermission> => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return 'denied';
      }

      const permission = await Notification.requestPermission();
      setNotificationStatus(permission as 'default' | 'granted' | 'denied');
      return permission;
    }, []);

  /**
   * Check all enabled reminders whose `dateTime` has arrived (within the last
   * 60 seconds) and fire a browser notification for each one.
   *
   * Should be called on an interval (e.g. every 30 s) by the consuming component.
   */
  const checkAndFireReminders = useCallback((): void => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const now = Date.now();
    const windowMs = 60_000; // 60-second look-back window

    reminders.forEach((r) => {
      if (!r.enabled) return;
      if (firedRef.current.has(r.id)) return;

      const reminderTime = new Date(r.dateTime).getTime();
      const diff = now - reminderTime;

      // Fire if the reminder is due (within the last 60 s)
      if (diff >= 0 && diff <= windowMs) {
        firedRef.current.add(r.id);

        try {
          new Notification('NotesNest Reminder', {
            body: r.title,
            icon: '/favicon.ico',
            tag: r.id, // prevents duplicate OS notifications
          });
        } catch {
          // Notification constructor can throw in some environments
          console.warn(
            `[useReminders] Failed to fire notification for "${r.title}"`,
          );
        }

        // Auto-disable so it doesn't keep firing
        setReminders((prev) =>
          prev.map((rem) =>
            rem.id === r.id ? { ...rem, enabled: false } : rem,
          ),
        );
      }
    });
  }, [reminders, setReminders]);

  return {
    reminders,
    addReminder,
    updateReminder,
    deleteReminder,
    toggleReminder,
    activeReminders,
    checkAndFireReminders,
    requestNotificationPermission,
    notificationStatus,
  };
}
