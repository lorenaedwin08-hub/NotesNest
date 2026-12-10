export const STORAGE_KEYS = {
  EXAMS: 'notesnest-exams',
  SELECTED_EXAM: 'notesnest-selected-exam',
  TASKS: 'notesnest-tasks',
  TIMER_SESSIONS: 'notesnest-timer-sessions',
  REMINDERS: 'notesnest-reminders',
  FILES: 'notesnest-files',
  FOLDERS: 'notesnest-folders',
  STUDY_SESSIONS: 'notesnest-study-sessions',
  SETTINGS: 'notesnest-settings',
  THEME: 'notesnest-theme',
  DISPLAY_NAME: 'notesnest-display-name',
  TIME_FORMAT: 'notesnest-time-format',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** Custom event name dispatched within the same tab when storage changes */
const LOCAL_STORAGE_CHANGE_EVENT = 'notesnest-storage-change';

/**
 * Retrieve a value from localStorage, parsed from JSON.
 * Returns `defaultValue` when the key is missing or the stored value is invalid JSON.
 */
export function getData<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;

  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    // Invalid JSON – return the default
    console.warn(`[storage] Failed to parse key "${key}". Returning default value.`);
    return defaultValue;
  }
}

/**
 * Persist a value to localStorage as JSON.
 * Dispatches a custom event so other components in the same tab can react.
 */
export function setData<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;

  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);

    // Dispatch an in-tab event so hooks / listeners can stay in sync
    window.dispatchEvent(
      new CustomEvent(LOCAL_STORAGE_CHANGE_EVENT, {
        detail: { key, value: data },
      }),
    );
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      console.error(
        `[storage] QuotaExceededError: Cannot save key "${key}". Storage is full.`,
      );
    } else {
      console.error(`[storage] Failed to save key "${key}":`, error);
    }
  }
}

/**
 * Remove a single key from localStorage.
 */
export function removeData(key: string): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(key);
    window.dispatchEvent(
      new CustomEvent(LOCAL_STORAGE_CHANGE_EVENT, {
        detail: { key, value: undefined },
      }),
    );
  } catch (error) {
    console.error(`[storage] Failed to remove key "${key}":`, error);
  }
}

/**
 * Clear every NotesNest key from localStorage.
 */
export function clearAllData(): void {
  if (typeof window === 'undefined') return;

  const keys = Object.values(STORAGE_KEYS);
  keys.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`[storage] Failed to remove key "${key}":`, error);
    }
  });
}

/**
 * Subscribe to changes for a specific key.
 * Listens for both cross-tab `storage` events and in-tab custom events.
 *
 * @returns An unsubscribe function.
 */
export function onStorageChange<T>(
  key: string,
  callback: (newValue: T | undefined) => void,
): () => void {
  // Cross-tab: the native `storage` event fires in *other* tabs
  const handleNativeStorage = (event: StorageEvent) => {
    if (event.key !== key) return;

    if (event.newValue === null) {
      callback(undefined);
    } else {
      try {
        callback(JSON.parse(event.newValue) as T);
      } catch {
        callback(undefined);
      }
    }
  };

  // Same-tab: our custom event
  const handleCustomStorage = (event: Event) => {
    const detail = (event as CustomEvent).detail as {
      key: string;
      value: unknown;
    };
    if (detail.key !== key) return;
    callback(detail.value as T | undefined);
  };

  window.addEventListener('storage', handleNativeStorage);
  window.addEventListener(LOCAL_STORAGE_CHANGE_EVENT, handleCustomStorage);

  return () => {
    window.removeEventListener('storage', handleNativeStorage);
    window.removeEventListener(LOCAL_STORAGE_CHANGE_EVENT, handleCustomStorage);
  };
}
