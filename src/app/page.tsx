'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/lib/ThemeProvider';
import { useExams } from '@/hooks/useExams';

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15z" />
    </svg>
  );
}

function TimerIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="8.5" />
      <path d="M12 9v4l2.5 1.5M9 2h6M12 2v2.5" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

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

  const quickLinks = [
    {
      href: '/assistant',
      title: 'Study Assistant',
      description: 'Turn your notes into summaries, flashcards, and exam answers.',
      icon: <BookIcon />,
      label: 'OPEN ASSISTANT',
    },
    {
      href: '/timer',
      title: 'Study Timer',
      description: 'Track focused sessions and review your study history.',
      icon: <TimerIcon />,
      label: 'START A SESSION',
    },
    {
      href: '/calendar',
      title: 'Calendar',
      description: 'Keep tasks and exam dates in one place.',
      icon: <CalendarIcon />,
      label: 'VIEW CALENDAR',
    },
  ];

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">NOTESNEST / OVERVIEW</p>
          <h1 className="dashboard-title">Your study space</h1>
          <p className="dashboard-subtitle">A clear view of what is coming up and where to begin.</p>
          {mounted && (
            <p className="dashboard-date">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="theme-switch"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? (
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
            </svg>
          )}
          <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
        </button>
      </header>

      <div className="dashboard-grid">
        <section className="exam-panel" aria-label="Next exam countdown">
          <div className="panel-topline">
            <span className="panel-kicker">UP NEXT</span>
            {selectedExam && <span className="panel-live"><span aria-hidden="true" /> COUNTDOWN</span>}
          </div>

          {mounted && selectedExam && countdown ? (
            <>
              <div className="exam-heading">
                <div>
                  <p className="exam-subject">{selectedExam.subject || 'Upcoming exam'}</p>
                  <h2 className="exam-title">{selectedExam.title}</h2>
                  <p className="exam-date">
                    {examDate?.toLocaleString(undefined, {
                      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
                      hour: 'numeric', minute: '2-digit',
                    })}
                  </p>
                </div>
                <Link href="/calendar" className="text-link">Calendar <span aria-hidden="true">↗</span></Link>
              </div>

              {secondsRemaining === 0 ? (
                <p className="exam-arrived">The scheduled exam time has arrived.</p>
              ) : (
                <div className="countdown-grid" aria-live="off">
                  {Object.entries(countdown).map(([unit, value]) => (
                    <div key={unit} className="countdown-cell">
                      <span className="countdown-value">{String(value).padStart(2, '0')}</span>
                      <span className="countdown-unit">{unit}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : mounted ? (
            <div className="exam-empty">
              <div>
                <h2>No exam scheduled</h2>
                <p>Add an exam to see the countdown here.</p>
              </div>
              <Link href="/calendar" className="panel-action">Add an exam <span aria-hidden="true">→</span></Link>
            </div>
          ) : (
            <div className="countdown-skeleton" aria-hidden="true" />
          )}
        </section>

        <section className="tools-section" aria-labelledby="tools-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">GET STARTED</p>
              <h2 id="tools-title">Study tools</h2>
            </div>
            <span className="section-index">01—03</span>
          </div>

          <div className="tool-list">
            {quickLinks.map((item, index) => (
              <Link href={item.href} key={item.href} className="tool-link">
                <span className="tool-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="tool-icon">{item.icon}</span>
                <span className="tool-copy">
                  <span className="tool-title">{item.title}</span>
                  <span className="tool-description">{item.description}</span>
                </span>
                <span className="tool-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <footer className="dashboard-footer">
        <span>Make the next study session count.</span>
        <span>NOTESNEST</span>
      </footer>
    </div>
  );
}
