import { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type Theme = 'light' | 'dark';
interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
const STORAGE_KEY = 'notesnest-theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
      if (stored === 'light' || stored === 'dark') setThemeState(stored);
    } catch { /* localStorage may not be available */ }
    setMounted(true);
  }, []);

  useEffect(() => {
    const applyTheme = (value: unknown) => {
      if (value === 'light' || value === 'dark') setThemeState(value);
    };
    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; value?: unknown }>).detail;
      if (detail?.key === STORAGE_KEY) applyTheme(detail.value);
    };
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) applyTheme(event.newValue);
    };
    window.addEventListener('notesnest-storage-change', handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);
    return () => {
      window.removeEventListener('notesnest-storage-change', handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      if (localStorage.getItem(STORAGE_KEY) !== theme) {
        localStorage.setItem(STORAGE_KEY, theme);
        window.dispatchEvent(new CustomEvent('notesnest-storage-change', { detail: { key: STORAGE_KEY, value: theme } }));
      }
    } catch { /* ignore unavailable localStorage */ }
  }, [theme, mounted]);

  const setTheme = useCallback((newTheme: Theme) => setThemeState(newTheme), []);
  const toggleTheme = useCallback(() => setThemeState((previous) => previous === 'light' ? 'dark' : 'light'), []);
  const value: ThemeContextValue = { theme, setTheme, toggleTheme };
  if (!mounted) return <ThemeContext.Provider value={value}><div style={{ visibility: 'hidden' }}>{children}</div></ThemeContext.Provider>;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}
