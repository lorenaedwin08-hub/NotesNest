'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from '@/lib/ThemeProvider';
import { useExams } from '@/hooks/useExams';

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const { selectedExam } = useExams();
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setMounted(true);
    const updateTime = () => setNow(Date.now());
    updateTime();
    const interval = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const examDate = selectedExam
    ? new Date(`${selectedExam.date.slice(0, 10)}T${selectedExam.time || '00:00'}`)
    : null;
  const secondsRemaining = examDate && now !== null
    ? Math.max(0, Math.floor((examDate.getTime() - now) / 1000))
    : null;
  const countdown = secondsRemaining !== null
    ? {
        days: Math.floor(secondsRemaining / 86400),
        hours: Math.floor((secondsRemaining % 86400) / 3600),
        minutes: Math.floor((secondsRemaining % 3600) / 60),
        seconds: secondsRemaining % 60,
      }
    : null;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      {/* Hero icon */}
      <div
        className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6"
        style={{ backgroundColor: 'var(--color-primary)' }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3L2 12h3v8h14v-8h3L12 3z" />
          <path d="M9 16c0-1.7 1.3-3 3-3s3 1.3 3 3" />
        </svg>
      </div>

      <h1 className="text-3xl sm:text-4xl font-bold mb-3" style={{ color: 'var(--color-text)' }}>
        Welcome to NotesNest
      </h1>

      <p
        className="text-lg max-w-md mb-8"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        Your calm, organized study companion. Navigate using the sidebar or bottom menu to get
        started.
      </p>

      {mounted && (
        <section
          aria-label="Next exam countdown"
          className="card mb-8 w-full max-w-xl rounded-2xl p-5 sm:p-6"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          {selectedExam && countdown ? (
            <>
              <p className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                Your next exam
              </p>
              <h2 className="mt-1 text-xl font-semibold" style={{ color: 'var(--color-text)' }}>
                {selectedExam.subject}: {selectedExam.title}
              </h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                {examDate?.toLocaleString(undefined, {
                  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
                  hour: 'numeric', minute: '2-digit',
                })}
              </p>
              {secondsRemaining === 0 ? (
                <p className="mt-5 text-lg font-semibold" style={{ color: 'var(--color-primary)' }}>
                  Exam time has arrived
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-4 gap-2 sm:gap-3" aria-live="off">
                  {Object.entries(countdown).map(([unit, value]) => (
                    <div key={unit} className="rounded-xl px-2 py-3" style={{ backgroundColor: 'var(--color-nav-active-bg)' }}>
                      <div className="text-2xl font-bold tabular-nums sm:text-3xl" style={{ color: 'var(--color-primary)' }}>
                        {String(value).padStart(2, '0')}
                      </div>
                      <div className="mt-1 text-xs capitalize" style={{ color: 'var(--color-text-secondary)' }}>
                        {unit}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="py-2">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
                No upcoming exam yet
              </h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                Add an exam to see your countdown here.
              </p>
              <a href="/calendar" className="btn btn-primary mt-4 inline-flex">
                Add an exam
              </a>
            </div>
          )}
        </section>
      )}

      {/* Quick action cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-xl">
        <a href="/assistant" className="card flex flex-col items-center gap-2 py-5 hover:no-underline transition-transform hover:scale-[1.02]">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ color: 'var(--color-primary)' }} aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15z" />
          </svg>
          <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>Study Assistant</span>
        </a>
        <a href="/timer" className="card flex flex-col items-center gap-2 py-5 hover:no-underline transition-transform hover:scale-[1.02]">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ color: 'var(--color-primary)' }} aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>Study Timer</span>
        </a>
        <a href="/calendar" className="card flex flex-col items-center gap-2 py-5 hover:no-underline transition-transform hover:scale-[1.02]">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ color: 'var(--color-primary)' }} aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>Calendar</span>
        </a>
      </div>

      {/* Theme toggle for quick testing */}
      <button
        onClick={toggleTheme}
        className="btn btn-ghost mt-8 text-sm"
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      >
        {theme === 'light' ? (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
        )}
        <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
      </button>
    </div>
  );
}
