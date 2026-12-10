'use client';

import { useState, useMemo, useEffect } from 'react';
import { useTasks } from '@/hooks/useTasks';
import { useExams } from '@/hooks/useExams';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

export default function CalendarPage() {
  // Wait until hydration completes before rendering browser-local dates and
  // data loaded from localStorage, which are unavailable to the server.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const today = new Date();
  const todayStr = formatDate(today.getFullYear(), today.getMonth(), today.getDate());

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Add task form
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDueTime, setTaskDueTime] = useState('');

  // Add exam form
  const [showAddExam, setShowAddExam] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examLocation, setExamLocation] = useState('');

  const { tasks, addTask, toggleTask, deleteTask } = useTasks();
  const { exams, addExam, deleteExam } = useExams();

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);

  // Build map: dateStr -> { taskCount, examCount }
  const dateInfoMap = useMemo(() => {
    const map: Record<string, { taskCount: number; examCount: number }> = {};
    tasks.forEach((t) => {
      const d = t.date;
      if (!map[d]) map[d] = { taskCount: 0, examCount: 0 };
      map[d].taskCount++;
    });
    exams.forEach((e) => {
      const d = e.date.slice(0, 10);
      if (!map[d]) map[d] = { taskCount: 0, examCount: 0 };
      map[d].examCount++;
    });
    return map;
  }, [tasks, exams]);

  // Tasks and exams for selected date
  const selectedTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate],
  );
  const selectedExams = useMemo(
    () => exams.filter((e) => e.date.slice(0, 10) === selectedDate),
    [exams, selectedDate],
  );

  const goToPrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const goToToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDate(todayStr);
  };

  const handleAddTask = () => {
    if (!taskTitle.trim()) return;
    addTask({
      title: taskTitle.trim(),
      date: selectedDate,
      subject: taskSubject.trim() || undefined,
      dueTime: taskDueTime || undefined,
    });
    setTaskTitle('');
    setTaskSubject('');
    setTaskDueTime('');
    setShowAddTask(false);
  };

  const handleAddExam = () => {
    if (!examTitle.trim() || !examSubject.trim()) return;
    addExam({
      title: examTitle.trim(),
      subject: examSubject.trim(),
      date: selectedDate,
      time: examTime || '09:00',
      location: examLocation.trim() || undefined,
    });
    setExamTitle('');
    setExamSubject('');
    setExamTime('');
    setExamLocation('');
    setShowAddExam(false);
  };

  // Build calendar grid cells
  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);
  // Pad to complete the last row
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  if (!mounted) {
    return <main aria-busy="true" aria-label="Loading calendar" />;
  }

  return (
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
            📅 Calendar
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            Plan your study schedule
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Calendar Grid */}
          <div className="flex-1">
            <div
              className="card rounded-xl p-4 sm:p-5"
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              {/* Month Navigation */}
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={goToPrevMonth}
                  className="btn btn-ghost rounded-lg p-2 text-lg"
                  style={{ color: 'var(--color-text)' }}
                  aria-label="Previous month"
                >
                  ←
                </button>
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
                    {MONTH_NAMES[currentMonth]} {currentYear}
                  </h2>
                  <button
                    onClick={goToToday}
                    className="text-xs font-medium rounded-full px-3 py-1"
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: '#fff',
                    }}
                  >
                    Today
                  </button>
                </div>
                <button
                  onClick={goToNextMonth}
                  className="btn btn-ghost rounded-lg p-2 text-lg"
                  style={{ color: 'var(--color-text)' }}
                  aria-label="Next month"
                >
                  →
                </button>
              </div>

              {/* Day of week headers */}
              <div className="grid grid-cols-7 mb-1">
                {DAYS_OF_WEEK.map((day) => (
                  <div
                    key={day}
                    className="text-center text-xs font-medium py-2"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar days */}
              <div className="grid grid-cols-7">
                {calendarCells.map((day, i) => {
                  if (day === null) {
                    return <div key={`empty-${i}`} className="p-1" />;
                  }
                  const dateStr = formatDate(currentYear, currentMonth, day);
                  const isToday = dateStr === todayStr;
                  const isSelected = dateStr === selectedDate;
                  const info = dateInfoMap[dateStr];

                  return (
                    <div key={dateStr} className="p-0.5">
                      <button
                        onClick={() => setSelectedDate(dateStr)}
                        className="w-full aspect-square rounded-lg flex flex-col items-center justify-center gap-0.5 text-sm transition-all duration-150 hover:opacity-80"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--color-primary)'
                            : isToday
                              ? 'var(--color-accent)'
                              : 'transparent',
                          color: isSelected
                            ? '#fff'
                            : isToday
                              ? '#fff'
                              : 'var(--color-text)',
                          fontWeight: isToday || isSelected ? 700 : 400,
                          border: isToday && !isSelected ? '2px solid var(--color-primary)' : '2px solid transparent',
                        }}
                      >
                        <span>{day}</span>
                        {info && (
                          <span className="flex gap-0.5" aria-hidden="true">
                            {info.taskCount > 0 && (
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: isSelected || isToday ? '#fff' : 'var(--color-primary)' }}
                              />
                            )}
                            {info.examCount > 0 && (
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: isSelected || isToday ? '#fff' : 'var(--color-warning)' }}
                              />
                            )}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center gap-4 mt-4 pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-primary)' }} />
                  <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Tasks</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-warning)' }} />
                  <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Exams</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar: Selected Day Details */}
          <div className="lg:w-80">
            <div
              className="card rounded-xl p-4 sm:p-5"
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--color-text)' }}>
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </h3>
              <p className="text-xs mb-4" style={{ color: 'var(--color-text-secondary)' }}>
                {selectedTasks.length} task{selectedTasks.length !== 1 ? 's' : ''} · {selectedExams.length} exam{selectedExams.length !== 1 ? 's' : ''}
              </p>

              {/* Tasks */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    📝 Tasks
                  </span>
                  <button
                    onClick={() => { setShowAddTask(!showAddTask); setShowAddExam(false); }}
                    className="text-xs font-medium px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: '#fff',
                    }}
                  >
                    + Add
                  </button>
                </div>

                {showAddTask && (
                  <div
                    className="rounded-lg p-3 mb-3 space-y-2"
                    style={{
                      backgroundColor: 'var(--color-background)',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    <input
                      type="text"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      placeholder="Task title *"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAddTask(); }}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <input
                      type="text"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      placeholder="Subject (optional)"
                      value={taskSubject}
                      onChange={(e) => setTaskSubject(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <input
                      type="time"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      value={taskDueTime}
                      onChange={(e) => setTaskDueTime(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleAddTask}
                        className="btn btn-primary flex-1 rounded-md py-1.5 text-xs font-medium"
                        style={{ backgroundColor: 'var(--color-primary)', color: '#fff' }}
                      >
                        Add Task
                      </button>
                      <button
                        onClick={() => setShowAddTask(false)}
                        className="btn btn-ghost flex-1 rounded-md py-1.5 text-xs font-medium"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {selectedTasks.length === 0 && !showAddTask && (
                  <p className="text-xs py-2" style={{ color: 'var(--color-text-secondary)' }}>
                    No tasks for this day.
                  </p>
                )}
                <div className="space-y-1.5">
                  {selectedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center gap-2 rounded-lg px-3 py-2"
                      style={{
                        backgroundColor: 'var(--color-background)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <button
                        onClick={() => toggleTask(task.id)}
                        className="flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-colors"
                        style={{
                          borderColor: task.completed ? 'var(--color-success)' : 'var(--color-border)',
                          backgroundColor: task.completed ? 'var(--color-success)' : 'transparent',
                        }}
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {task.completed && (
                          <span className="text-white text-[10px]">✓</span>
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-medium truncate"
                          style={{
                            color: 'var(--color-text)',
                            textDecoration: task.completed ? 'line-through' : 'none',
                            opacity: task.completed ? 0.6 : 1,
                          }}
                        >
                          {task.title}
                        </p>
                        {(task.subject || task.dueTime) && (
                          <p className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                            {[task.subject, task.dueTime].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="flex-shrink-0 text-xs opacity-50 hover:opacity-100 transition-opacity"
                        style={{ color: 'var(--color-error)' }}
                        aria-label="Delete task"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exams */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    🎓 Exams
                  </span>
                  <button
                    onClick={() => { setShowAddExam(!showAddExam); setShowAddTask(false); }}
                    className="text-xs font-medium px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--color-warning)',
                      color: '#fff',
                    }}
                  >
                    + Add
                  </button>
                </div>

                {showAddExam && (
                  <div
                    className="rounded-lg p-3 mb-3 space-y-2"
                    style={{
                      backgroundColor: 'var(--color-background)',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    <input
                      type="text"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      placeholder="Exam title *"
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <input
                      type="text"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      placeholder="Subject *"
                      value={examSubject}
                      onChange={(e) => setExamSubject(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <input
                      type="time"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <input
                      type="text"
                      className="input w-full rounded-md px-2.5 py-1.5 text-xs"
                      placeholder="Location (optional)"
                      value={examLocation}
                      onChange={(e) => setExamLocation(e.target.value)}
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border)',
                      }}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleAddExam}
                        className="btn btn-primary flex-1 rounded-md py-1.5 text-xs font-medium"
                        style={{ backgroundColor: 'var(--color-warning)', color: '#fff' }}
                      >
                        Add Exam
                      </button>
                      <button
                        onClick={() => setShowAddExam(false)}
                        className="btn btn-ghost flex-1 rounded-md py-1.5 text-xs font-medium"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {selectedExams.length === 0 && !showAddExam && (
                  <p className="text-xs py-2" style={{ color: 'var(--color-text-secondary)' }}>
                    No exams for this day.
                  </p>
                )}
                <div className="space-y-1.5">
                  {selectedExams.map((exam) => (
                    <div
                      key={exam.id}
                      className="rounded-lg px-3 py-2"
                      style={{
                        backgroundColor: 'var(--color-background)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate" style={{ color: 'var(--color-text)' }}>
                            {exam.title}
                          </p>
                          <p className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                            {[exam.subject, exam.time, exam.location].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <button
                          onClick={() => deleteExam(exam.id)}
                          className="flex-shrink-0 text-xs opacity-50 hover:opacity-100 transition-opacity ml-2"
                          style={{ color: 'var(--color-error)' }}
                          aria-label="Delete exam"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
