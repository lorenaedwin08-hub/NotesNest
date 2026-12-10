'use client';

import { useMemo, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '@/lib/storage';
import { generateId } from '@/lib/utils';
import type { Exam } from '@/lib/types';

function getExamTimestamp(exam: Exam): number {
  return new Date(`${exam.date.slice(0, 10)}T${exam.time || '00:00'}`).getTime();
}

/**
 * Hook that manages Exam CRUD operations, selection state,
 * and derived lists (upcoming / past).
 */
export function useExams() {
  const [exams, setExams] = useLocalStorage<Exam[]>(STORAGE_KEYS.EXAMS, []);
  const [selectedExamId, setSelectedExamId] = useLocalStorage<string | null>(
    STORAGE_KEYS.SELECTED_EXAM,
    null,
  );

  // ── Derived data ──────────────────────────────────────────────

  const sortedExams = useMemo(
    () =>
      [...exams].sort(
        (a, b) => getExamTimestamp(a) - getExamTimestamp(b),
      ),
    [exams],
  );

  const upcomingExams = useMemo(() => {
    const now = Date.now();
    return sortedExams.filter((e) => getExamTimestamp(e) >= now);
  }, [sortedExams]);

  const pastExams = useMemo(() => {
    const now = Date.now();
    return sortedExams
      .filter((e) => getExamTimestamp(e) < now)
      .reverse(); // most recent first
  }, [sortedExams]);

  // Auto-resolve the selected exam. If the currently-selected exam is in the
  // past (or doesn't exist), fall back to the next upcoming exam.
  const selectedExam = useMemo(() => {
    if (selectedExamId) {
      const found = exams.find((e) => e.id === selectedExamId);
      if (found) {
        const isUpcoming = getExamTimestamp(found) >= Date.now();
        if (isUpcoming) return found;
      }
    }
    // Fallback: first upcoming exam
    return upcomingExams.length > 0 ? upcomingExams[0] : null;
  }, [exams, selectedExamId, upcomingExams]);

  // ── CRUD ──────────────────────────────────────────────────────

  const addExam = useCallback(
    (data: Omit<Exam, 'id' | 'createdAt'>): Exam => {
      const newExam: Exam = {
        ...data,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      setExams((prev) => [...prev, newExam]);
      return newExam;
    },
    [setExams],
  );

  const updateExam = useCallback(
    (id: string, data: Partial<Omit<Exam, 'id' | 'createdAt'>>): void => {
      setExams((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...data } : e)),
      );
    },
    [setExams],
  );

  const deleteExam = useCallback(
    (id: string): void => {
      setExams((prev) => prev.filter((e) => e.id !== id));
      // Deselect if the deleted exam was selected
      if (selectedExamId === id) {
        setSelectedExamId(null);
      }
    },
    [setExams, selectedExamId, setSelectedExamId],
  );

  return {
    exams: sortedExams,
    addExam,
    updateExam,
    deleteExam,
    selectedExamId,
    setSelectedExamId,
    selectedExam,
    upcomingExams,
    pastExams,
  };
}
