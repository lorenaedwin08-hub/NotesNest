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
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-2xl">
        {/* Page header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
            Study Timer
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            Track your study sessions
          </p>
        </div>

        {/* Stopwatch section */}
        <section
          aria-label="Study stopwatch"
          className="card rounded-2xl px-6 py-10 shadow-sm sm:px-10 sm:py-14"
        >
          <Stopwatch onSaveSession={handleSaveSession} />
        </section>

        {/* Session History section */}
        <section aria-label="Session history" className="mt-10">
          <h2 className="mb-4 text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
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
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" style={{ color: 'var(--color-primary)' }} />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
