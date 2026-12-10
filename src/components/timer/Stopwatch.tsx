'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

/** Stopwatch state machine */
type StopwatchState = 'idle' | 'running' | 'paused';

interface StopwatchProps {
  /** Called when the user saves & finishes a session. */
  onSaveSession: (data: {
    subject: string;
    topic: string;
    duration: number;
  }) => void;
}

/**
 * Format milliseconds to HH:MM:SS display string.
 */
function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    hours.toString().padStart(2, '0'),
    minutes.toString().padStart(2, '0'),
    seconds.toString().padStart(2, '0'),
  ].join(':');
}

export default function Stopwatch({ onSaveSession }: StopwatchProps) {
  const [state, setState] = useState<StopwatchState>('idle');
  const [displayTime, setDisplayTime] = useState(0); // ms to display
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Refs for accurate time tracking
  const accumulatedRef = useRef(0); // total ms accumulated before latest run
  const startTimestampRef = useRef(0); // when the current run started
  const animFrameRef = useRef<number>(0);
  const stateRef = useRef<StopwatchState>('idle');

  // Aria live announcement
  const [announcement, setAnnouncement] = useState('');

  // Keep stateRef in sync
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /** Calculate the current elapsed time in ms. */
  const getElapsed = useCallback(() => {
    if (stateRef.current === 'running') {
      return accumulatedRef.current + (Date.now() - startTimestampRef.current);
    }
    return accumulatedRef.current;
  }, []);

  /** Update the display on every animation frame while running. */
  const tick = useCallback(() => {
    if (stateRef.current === 'running') {
      setDisplayTime(getElapsed());
      animFrameRef.current = requestAnimationFrame(tick);
    }
  }, [getElapsed]);

  /** Handle visibility change – recalculate time when user returns to tab. */
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && stateRef.current === 'running') {
        setDisplayTime(getElapsed());
        // Restart animation frame loop
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [getElapsed, tick]);

  /** Cleanup animation frame on unmount. */
  useEffect(() => {
    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // ── Actions ──

  const start = useCallback(() => {
    startTimestampRef.current = Date.now();
    setState('running');
    setAnnouncement('Timer started');
    // Kick off display loop
    animFrameRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const pause = useCallback(() => {
    // Accumulate elapsed time
    accumulatedRef.current += Date.now() - startTimestampRef.current;
    cancelAnimationFrame(animFrameRef.current);
    setDisplayTime(accumulatedRef.current);
    setState('paused');
    setAnnouncement('Timer paused');
  }, []);

  const resume = useCallback(() => {
    startTimestampRef.current = Date.now();
    setState('running');
    setAnnouncement('Timer resumed');
    animFrameRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const resetTimer = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    accumulatedRef.current = 0;
    startTimestampRef.current = 0;
    setDisplayTime(0);
    setState('idle');
    setAnnouncement('Timer reset');
    setShowResetConfirm(false);
  }, []);

  const handleReset = useCallback(() => {
    if (accumulatedRef.current > 0) {
      setShowResetConfirm(true);
    } else {
      resetTimer();
    }
  }, [resetTimer]);

  const handleSaveAndFinish = useCallback(() => {
    // If running, pause first to get final time
    let finalMs = accumulatedRef.current;
    if (stateRef.current === 'running') {
      finalMs += Date.now() - startTimestampRef.current;
    }
    cancelAnimationFrame(animFrameRef.current);

    onSaveSession({
      subject: subject.trim(),
      topic: topic.trim(),
      duration: finalMs,
    });

    // Reset everything
    accumulatedRef.current = 0;
    startTimestampRef.current = 0;
    setDisplayTime(0);
    setState('idle');
    setSubject('');
    setTopic('');
    setAnnouncement('Session saved');
  }, [onSaveSession, subject, topic]);

  // ── Keyboard shortcuts ──

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current === 'idle') start();
        else if (stateRef.current === 'running') pause();
        else if (stateRef.current === 'paused') resume();
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (stateRef.current === 'paused') {
          handleReset();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [start, pause, resume, handleReset]);

  const hasElapsedTime = displayTime > 0 || state === 'running';

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Subject & Topic inputs */}
      <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label
            htmlFor="timer-subject"
            className="mb-1 block text-sm font-medium text-gray-600 dark:text-gray-400"
          >
            Subject
          </label>
          <input
            id="timer-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Math"
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2D6A6A] focus:outline-none focus:ring-2 focus:ring-[#2D6A6A]/30 dark:border-gray-600 dark:bg-[#252547] dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-[#4ECDC4]"
          />
        </div>
        <div className="flex-1">
          <label
            htmlFor="timer-topic"
            className="mb-1 block text-sm font-medium text-gray-600 dark:text-gray-400"
          >
            Topic
          </label>
          <input
            id="timer-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Chapter 5"
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2D6A6A] focus:outline-none focus:ring-2 focus:ring-[#2D6A6A]/30 dark:border-gray-600 dark:bg-[#252547] dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-[#4ECDC4]"
          />
        </div>
      </div>

      {/* Timer display */}
      <div className="flex flex-col items-center gap-2">
        <div
          role="timer"
          aria-label={`Elapsed time: ${formatElapsed(displayTime)}`}
          className="select-none font-mono text-7xl font-bold tracking-tight text-gray-900 sm:text-8xl lg:text-9xl dark:text-gray-50"
        >
          {formatElapsed(displayTime)}
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {state === 'idle' && 'Ready to study'}
          {state === 'running' && 'Studying...'}
          {state === 'paused' && 'Paused'}
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {/* Start – only when idle */}
        {state === 'idle' && (
          <button
            onClick={start}
            aria-label="Start timer"
            className="rounded-xl bg-[#2D6A6A] px-8 py-3.5 text-lg font-semibold text-white shadow-lg shadow-[#2D6A6A]/25 transition-all hover:bg-[#245555] hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A6A] focus-visible:ring-offset-2 active:scale-[0.98] dark:bg-[#4ECDC4] dark:text-gray-900 dark:shadow-[#4ECDC4]/20 dark:hover:bg-[#3db8b0] dark:focus-visible:ring-[#4ECDC4] dark:focus-visible:ring-offset-[#1A1A2E]"
          >
            ▶ Start
          </button>
        )}

        {/* Pause – only when running */}
        {state === 'running' && (
          <button
            onClick={pause}
            aria-label="Pause timer"
            className="rounded-xl bg-amber-500 px-8 py-3.5 text-lg font-semibold text-white shadow-lg shadow-amber-500/25 transition-all hover:bg-amber-600 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 active:scale-[0.98] dark:focus-visible:ring-offset-[#1A1A2E]"
          >
            ⏸ Pause
          </button>
        )}

        {/* Resume – only when paused */}
        {state === 'paused' && (
          <button
            onClick={resume}
            aria-label="Resume timer"
            className="rounded-xl bg-[#2D6A6A] px-8 py-3.5 text-lg font-semibold text-white shadow-lg shadow-[#2D6A6A]/25 transition-all hover:bg-[#245555] hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A6A] focus-visible:ring-offset-2 active:scale-[0.98] dark:bg-[#4ECDC4] dark:text-gray-900 dark:shadow-[#4ECDC4]/20 dark:hover:bg-[#3db8b0] dark:focus-visible:ring-[#4ECDC4] dark:focus-visible:ring-offset-[#1A1A2E]"
          >
            ▶ Resume
          </button>
        )}

        {/* Reset – only when paused */}
        {state === 'paused' && (
          <button
            onClick={handleReset}
            aria-label="Reset timer"
            className="rounded-xl border border-gray-300 bg-white px-6 py-3.5 text-lg font-semibold text-gray-700 transition-all hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2 active:scale-[0.98] dark:border-gray-600 dark:bg-[#252547] dark:text-gray-300 dark:hover:bg-[#2d2d5e] dark:focus-visible:ring-offset-[#1A1A2E]"
          >
            ↺ Reset
          </button>
        )}
      </div>

      {/* Save & Finish */}
      {hasElapsedTime && (
        <button
          onClick={handleSaveAndFinish}
          aria-label="Save session and finish"
          className="mt-2 rounded-xl border-2 border-[#2D6A6A] bg-transparent px-6 py-3 text-base font-semibold text-[#2D6A6A] transition-all hover:bg-[#2D6A6A]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A6A] focus-visible:ring-offset-2 active:scale-[0.98] dark:border-[#4ECDC4] dark:text-[#4ECDC4] dark:hover:bg-[#4ECDC4]/10 dark:focus-visible:ring-[#4ECDC4] dark:focus-visible:ring-offset-[#1A1A2E]"
        >
          ✓ Save &amp; Finish
        </button>
      )}

      {/* Keyboard shortcuts hint */}
      <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
        <kbd className="rounded border border-gray-300 bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] dark:border-gray-600 dark:bg-[#252547]">
          Space
        </kbd>{' '}
        start / pause{' '}
        <span className="mx-1">·</span>{' '}
        <kbd className="rounded border border-gray-300 bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] dark:border-gray-600 dark:bg-[#252547]">
          Esc
        </kbd>{' '}
        reset
      </p>

      {/* Reset confirmation dialog */}
      <ConfirmDialog
        open={showResetConfirm}
        title="Reset Timer?"
        message="You have unsaved study time. Resetting will discard it. Are you sure?"
        confirmLabel="Reset"
        cancelLabel="Keep Going"
        variant="danger"
        onConfirm={resetTimer}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
}
