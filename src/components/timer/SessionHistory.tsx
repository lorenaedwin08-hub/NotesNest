'use client';

import { useState } from 'react';
import { TimerSession } from '@/lib/types';
import { formatDuration, formatDate } from '@/lib/utils';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface SessionHistoryProps {
  sessions: TimerSession[];
  totalStudyTime: number;
  onDeleteSession: (id: string) => void;
}

export default function SessionHistory({
  sessions,
  totalStudyTime,
  onDeleteSession,
}: SessionHistoryProps) {
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleConfirmDelete = () => {
    if (deleteId) {
      onDeleteSession(deleteId);
      setDeleteId(null);
    }
  };

  // Empty state
  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/50 px-6 py-12 text-center dark:border-gray-700 dark:bg-[#252547]/30">
        <div className="mx-auto mb-3 text-4xl">📚</div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No study sessions saved yet.
          <br />
          Start the timer above to begin tracking your study time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Total study time */}
      <div className="flex items-center justify-between rounded-xl bg-[#2D6A6A]/10 px-5 py-3 dark:bg-[#4ECDC4]/10">
        <span className="text-sm font-medium text-[#2D6A6A] dark:text-[#4ECDC4]">
          Total Study Time
        </span>
        <span className="text-lg font-bold text-[#2D6A6A] dark:text-[#4ECDC4]">
          {formatDuration(totalStudyTime)}
        </span>
      </div>

      {/* Session list */}
      <ul className="space-y-2" role="list" aria-label="Study session history">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="group flex items-start justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-gray-300 dark:border-gray-700 dark:bg-[#252547] dark:hover:border-gray-600"
          >
            <div className="min-w-0 flex-1">
              {/* Duration */}
              <p className="text-base font-semibold text-gray-900 dark:text-gray-100">
                {formatDuration(session.duration)}
              </p>

              {/* Subject & Topic */}
              {(session.subject || session.topic) && (
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  {session.subject && (
                    <span className="inline-flex items-center rounded-md bg-[#2D6A6A]/10 px-2 py-0.5 text-xs font-medium text-[#2D6A6A] dark:bg-[#4ECDC4]/15 dark:text-[#4ECDC4]">
                      {session.subject}
                    </span>
                  )}
                  {session.topic && (
                    <span className="text-gray-500 dark:text-gray-400">
                      {session.topic}
                    </span>
                  )}
                </p>
              )}

              {/* Date */}
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                {formatDate(session.date)}
              </p>
            </div>

            {/* Delete button */}
            <button
              onClick={() => setDeleteId(session.id)}
              aria-label={`Delete session from ${formatDate(session.date)}`}
              className="ml-3 shrink-0 rounded-lg p-1.5 text-gray-400 opacity-0 transition-all hover:bg-red-50 hover:text-red-500 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 group-hover:opacity-100 dark:hover:bg-red-900/30 dark:hover:text-red-400"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </li>
        ))}
      </ul>

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        open={deleteId !== null}
        title="Delete Session?"
        message="This study session will be permanently deleted. This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
