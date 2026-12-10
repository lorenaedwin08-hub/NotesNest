'use client';

import { useMemo, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '@/lib/storage';
import { generateId, isToday } from '@/lib/utils';
import type { Task } from '@/lib/types';

/**
 * Hook that manages Task CRUD operations plus convenience accessors
 * (tasks by date, today's tasks, etc.).
 */
export function useTasks() {
  const [tasks, setTasks] = useLocalStorage<Task[]>(STORAGE_KEYS.TASKS, []);

  // ── Derived data ──────────────────────────────────────────────

  const getTasksByDate = useCallback(
    (date: string): Task[] => {
      return tasks
        .filter((t) => t.date === date)
        .sort((a, b) => {
          // Incomplete first, then by due time
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
          if (a.dueTime) return -1;
          if (b.dueTime) return 1;
          return 0;
        });
    },
    [tasks],
  );

  const todayTasks = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return tasks
      .filter((t) => t.date === todayStr)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
        if (a.dueTime) return -1;
        if (b.dueTime) return 1;
        return 0;
      });
  }, [tasks]);

  const todayIncompleteTasks = useMemo(
    () => todayTasks.filter((t) => !t.completed),
    [todayTasks],
  );

  // ── CRUD ──────────────────────────────────────────────────────

  const addTask = useCallback(
    (data: Omit<Task, 'id' | 'createdAt' | 'completed'>): Task => {
      const newTask: Task = {
        ...data,
        id: generateId(),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [...prev, newTask]);
      return newTask;
    },
    [setTasks],
  );

  const updateTask = useCallback(
    (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>): void => {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...data } : t)),
      );
    },
    [setTasks],
  );

  const deleteTask = useCallback(
    (id: string): void => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    },
    [setTasks],
  );

  const toggleTask = useCallback(
    (id: string): void => {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
      );
    },
    [setTasks],
  );

  return {
    tasks,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    getTasksByDate,
    todayTasks,
    todayIncompleteTasks,
  };
}
