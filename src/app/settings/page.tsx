'use client';

import { useState } from 'react';
import { useTheme } from '@/lib/ThemeProvider';
import { useLocalStorage } from '@/hooks/useLocalStorage';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [displayName, setDisplayName] = useLocalStorage<string>('notesnest-display-name', '');
  const [nameInput, setNameInput] = useState(displayName);
  const [saved, setSaved] = useState(false);

  const handleSaveName = () => {
    setDisplayName(nameInput);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
            ⚙️ Settings
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            Customize your NotesNest experience
          </p>
        </div>

        {/* Display Name */}
        <div
          className="card mb-6 rounded-xl p-5"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <h2 className="text-lg font-semibold mb-1" style={{ color: 'var(--color-text)' }}>
            Display Name
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--color-text-secondary)' }}>
            How you&apos;d like to be greeted across the app.
          </p>
          <div className="flex gap-3">
            <input
              type="text"
              className="input flex-1 rounded-lg px-3 py-2 text-sm"
              placeholder="Enter your name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
              }}
              style={{
                backgroundColor: 'var(--color-background)',
                color: 'var(--color-text)',
                border: '1px solid var(--color-border)',
              }}
            />
            <button
              className="btn btn-primary rounded-lg px-5 py-2 text-sm font-medium"
              onClick={handleSaveName}
              style={{
                backgroundColor: 'var(--color-primary)',
                color: '#fff',
              }}
            >
              {saved ? '✓ Saved' : 'Save'}
            </button>
          </div>
        </div>

        {/* Theme Toggle */}
        <div
          className="card mb-6 rounded-xl p-5"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <h2 className="text-lg font-semibold mb-1" style={{ color: 'var(--color-text)' }}>
            Theme
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--color-text-secondary)' }}>
            Switch between light and dark mode.
          </p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{theme === 'dark' ? '🌙' : '☀️'}</span>
              <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </span>
            </div>
            <button
              onClick={toggleTheme}
              className="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300"
              style={{
                backgroundColor: theme === 'dark' ? 'var(--color-primary)' : 'var(--color-border)',
              }}
              aria-label="Toggle theme"
            >
              <span
                className="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300"
                style={{
                  transform: theme === 'dark' ? 'translateX(1.35rem)' : 'translateX(0.2rem)',
                }}
              />
            </button>
          </div>
        </div>

        {/* About */}
        <div
          className="card rounded-xl p-5"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <h2 className="text-lg font-semibold mb-1" style={{ color: 'var(--color-text)' }}>
            About
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--color-text-secondary)' }}>
            App information
          </p>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                App Name
              </span>
              <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                NotesNest
              </span>
            </div>
            <div
              className="border-t"
              style={{ borderColor: 'var(--color-border)' }}
            />
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                Version
              </span>
              <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                1.0.0
              </span>
            </div>
            <div
              className="border-t"
              style={{ borderColor: 'var(--color-border)' }}
            />
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                Built with
              </span>
              <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                Next.js + Tailwind CSS
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
