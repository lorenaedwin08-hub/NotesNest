/**
 * Generate a unique identifier.
 * Uses `crypto.randomUUID()` where available, otherwise falls back to a
 * timestamp + random string combo.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for older environments
  return (
    Date.now().toString(36) +
    '-' +
    Math.random().toString(36).substring(2, 10) +
    '-' +
    Math.random().toString(36).substring(2, 10)
  );
}

/**
 * Format a date string (ISO or YYYY-MM-DD) into a human-readable string.
 *
 * Examples:
 *   "Nov 6, 2025, 2:30 PM"   (12h)
 *   "Nov 6, 2025, 14:30"     (24h)
 */
export function formatDate(
  date: string | Date,
  format: '12h' | '24h' = '12h',
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return 'Invalid date';

  const options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: format === '12h',
  };

  return d.toLocaleDateString('en-US', options);
}

/**
 * Format a duration in milliseconds into a human-readable string.
 * e.g. 5025000 → "1h 23m 45s"
 */
export function formatDuration(ms: number): string {
  if (ms < 0) ms = 0;

  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
}

/**
 * Compute the countdown components to a target date.
 * Returns `null` if the target date is in the past.
 */
export function formatCountdown(
  targetDate: Date,
): { days: number; hours: number; minutes: number; seconds: number } | null {
  const now = new Date();
  const diff = targetDate.getTime() - now.getTime();
  if (diff <= 0) return null;

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

/**
 * Return a relative label for a YYYY-MM-DD date string.
 * "Today", "Tomorrow", "Yesterday", or a short formatted date like "Mon, Nov 6".
 */
export function getRelativeDate(date: string): string {
  const target = new Date(date + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetDay = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  );

  const diffDays = Math.round(
    (targetDay.getTime() - today.getTime()) / 86400000,
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';

  return target.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Check whether a YYYY-MM-DD string represents today's date.
 */
export function isToday(date: string): boolean {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return date === today;
}

/**
 * Check whether a date string is in the past (before today, or before now for ISO strings).
 */
export function isPast(date: string): boolean {
  const d = new Date(date);
  return d.getTime() < Date.now();
}

/**
 * Check whether a date string is in the future.
 */
export function isFuture(date: string): boolean {
  const d = new Date(date);
  return d.getTime() > Date.now();
}

/**
 * Conditionally join class name strings (falsy values are filtered out).
 */
export function classNames(
  ...classes: (string | boolean | undefined | null)[]
): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Truncate text to a maximum length, appending an ellipsis if truncated.
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
}

/**
 * Create a debounced version of a function.
 * The returned function delays invoking `fn` until after `delay` ms have
 * elapsed since the last time it was invoked.
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number,
): T {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: Parameters<T>) => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      fn(...args);
      timer = null;
    }, delay);
  };

  return debounced as unknown as T;
}
