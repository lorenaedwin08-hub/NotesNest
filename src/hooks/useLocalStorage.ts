'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * A React hook that synchronises a piece of state with localStorage.
 *
 * - Reads from localStorage on mount (returns `initialValue` during SSR).
 * - Persists every update to localStorage.
 * - Dispatches a custom event so other components in the same tab stay in sync.
 * - Listens for the native `storage` event for cross-tab sync.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  // Lazy initialiser – only runs on the client
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;

    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      console.warn(
        `[useLocalStorage] Failed to parse key "${key}". Using initial value.`,
      );
      return initialValue;
    }
  });

  // Keep a ref to the latest value so event handlers always read the
  // freshest state without needing storedValue in their dependency array.
  const valueRef = useRef(storedValue);
  valueRef.current = storedValue;

  /**
   * Public setter – accepts either a direct value or an updater function
   * (same API as React's useState).
   */
  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      try {
        const newValue =
          value instanceof Function ? value(valueRef.current) : value;

        setStoredValue(newValue);

        if (typeof window !== 'undefined') {
          localStorage.setItem(key, JSON.stringify(newValue));

          // Notify other components in the same tab
          window.dispatchEvent(
            new CustomEvent('notesnest-storage-change', {
              detail: { key, value: newValue },
            }),
          );
        }
      } catch (error: unknown) {
        if (
          error instanceof DOMException &&
          error.name === 'QuotaExceededError'
        ) {
          console.error(
            `[useLocalStorage] QuotaExceededError for key "${key}".`,
          );
        } else {
          console.error(
            `[useLocalStorage] Failed to set key "${key}":`,
            error,
          );
        }
      }
    },
    [key],
  );

  // Cross-tab sync via native `storage` event
  useEffect(() => {
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== key) return;

      if (event.newValue === null) {
        setStoredValue(initialValue);
      } else {
        try {
          setStoredValue(JSON.parse(event.newValue) as T);
        } catch {
          setStoredValue(initialValue);
        }
      }
    };

    window.addEventListener('storage', handleStorageEvent);
    return () => window.removeEventListener('storage', handleStorageEvent);
  }, [key, initialValue]);

  // Same-tab sync via our custom event (dispatched by other hook instances)
  useEffect(() => {
    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        key: string;
        value: unknown;
      };
      if (detail.key !== key) return;
      setStoredValue(detail.value as T);
    };

    window.addEventListener('notesnest-storage-change', handleCustomEvent);
    return () =>
      window.removeEventListener(
        'notesnest-storage-change',
        handleCustomEvent,
      );
  }, [key]);

  return [storedValue, setValue];
}
