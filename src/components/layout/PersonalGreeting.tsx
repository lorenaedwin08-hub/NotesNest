'use client';

import { useEffect, useState } from 'react';

const DISPLAY_NAME_KEY = 'notesnest-display-name';
const STORAGE_EVENT = 'notesnest-storage-change';

function readDisplayName(raw: string | null): string {
  if (raw === null) return '';
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    // Accept an older plain-text value if one exists.
    return raw.trim();
  }
}

export default function PersonalGreeting() {
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    const refreshFromStorage = () => {
      try {
        setDisplayName(readDisplayName(window.localStorage.getItem(DISPLAY_NAME_KEY)));
      } catch {
        setDisplayName('');
      }
    };

    const handleLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; value?: unknown }>).detail;
      if (detail?.key !== DISPLAY_NAME_KEY) return;
      setDisplayName(typeof detail.value === 'string' ? detail.value.trim() : '');
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === DISPLAY_NAME_KEY) {
        setDisplayName(readDisplayName(event.newValue));
      }
    };

    refreshFromStorage();
    window.addEventListener(STORAGE_EVENT, handleLocalChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener(STORAGE_EVENT, handleLocalChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  return (
    <p className="app-greeting" aria-live="polite">
      Hello, <span>{displayName || 'welcome back'}</span>
    </p>
  );
}
