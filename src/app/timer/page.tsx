'use client';

import Stopwatch from '@/components/timer/Stopwatch';
import SessionHistory from '@/components/timer/SessionHistory';
import { useTimerSessions } from '@/hooks/useTimerSessions';

export default function TimerPage() {
  const { sessions, isLoaded, addSession, deleteSession, totalStudyTime } =
    useTimerSessions();

  const handleSaveSession = (data: {
    subject: string;
    topic: string;
    duration: number;
  }) => {
    addSession({
      subject: data.subject || undefined,
      topic: data.topic || undefined,
      duration: data.duration,
      date: new Date().toISOString(),
    });
  };

  return (
    <main className="min-h-screen bg-[#FAF8F5] px-4 py-8 dark:bg-[#1A1A2E]">
      <div className="mx-auto max-w-2xl">
        {/* Page header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl dark:text-gray-50">
            Study Timer
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Track your study sessions
          </p>
        </div>

        {/* Stopwatch section */}
        <section
          aria-label="Study stopwatch"
          className="rounded-2xl border border-gray-200 bg-white px-6 py-10 shadow-sm sm:px-10 sm:py-14 dark:border-gray-700 dark:bg-[#252547]"
        >
          <Stopwatch onSaveSession={handleSaveSession} />
        </section>

        {/* Session History section */}
        <section aria-label="Session history" className="mt-10">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-gray-100">
            Session History
          </h2>
          {isLoaded ? (
            <SessionHistory
              sessions={sessions}
              totalStudyTime={totalStudyTime}
              onDeleteSession={deleteSession}
            />
          ) : (
            <div className="flex justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-[#2D6A6A] dark:border-gray-600 dark:border-t-[#4ECDC4]" />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
