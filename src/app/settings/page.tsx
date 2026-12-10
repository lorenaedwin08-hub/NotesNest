'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/lib/ThemeProvider';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAccountSync } from '@/lib/AccountSyncProvider';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { configured, status, user, syncError, signOut } = useAccountSync();
  const [displayName, setDisplayName] = useLocalStorage<string>('notesnest-display-name', '');
  const [nameInput, setNameInput] = useState(displayName);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => setNameInput(displayName), [displayName]);

  const handleSaveName = (event?: FormEvent) => {
    event?.preventDefault();
    setDisplayName(nameInput.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try { await signOut(); window.location.assign('/login'); } finally { setSigningOut(false); }
  };

  return (
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 text-center"><h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>⚙️ Settings</h1><p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Customize your NotesNest experience</p></header>

        <section className="card mb-6 rounded-xl p-5" aria-labelledby="account-title">
          <h2 id="account-title" className="mb-1 text-lg font-semibold" style={{ color: 'var(--color-text)' }}>Account & sync</h2>
          <p className="mb-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>Your study data is private to your account and syncs between signed-in devices.</p>
          {user ? <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>{user.email}</p><p className="mt-1 text-xs" style={{ color: 'var(--color-primary)' }}>{status === 'ready' ? 'Cloud sync is on' : 'Connecting…'}</p></div><button type="button" onClick={() => void handleSignOut()} disabled={signingOut} className="btn btn-ghost rounded-lg border px-4 py-2 text-sm disabled:opacity-60">{signingOut ? 'Signing out…' : 'Sign out'}</button></div>
            : configured ? <div><p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>You are signed out.</p><Link href="/login?account=1" className="btn btn-primary mt-3 inline-flex rounded-lg px-4 py-2 text-sm">Sign in or create account</Link></div>
              : <div><p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>Connect a Supabase project to enable accounts and cross-device sync. Until then, your data stays in this browser.</p><Link href="/login?account=1" className="btn btn-ghost mt-3 inline-flex rounded-lg border px-4 py-2 text-sm">Sign-in setup</Link></div>}
          {syncError && <p role="status" className="mt-3 text-xs text-red-700 dark:text-red-300">Some changes could not sync yet: {syncError}</p>}
        </section>

        <section className="card mb-6 rounded-xl p-5" aria-labelledby="display-name-title">
          <h2 id="display-name-title" className="mb-1 text-lg font-semibold" style={{ color: 'var(--color-text)' }}>Display Name</h2><p className="mb-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>How you&apos;d like to be greeted across the app.</p>
          <form onSubmit={handleSaveName} className="flex gap-3"><input type="text" className="input flex-1 rounded-lg border px-3 py-2 text-sm" placeholder="Enter your name" value={nameInput} onChange={(event) => setNameInput(event.target.value)} style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text)', borderColor: 'var(--color-border)' }} /><button type="submit" className="btn btn-primary rounded-lg px-5 py-2 text-sm font-medium">{saved ? '✓ Saved' : 'Save'}</button></form>
        </section>

        <section className="card mb-6 rounded-xl p-5" aria-labelledby="theme-title"><h2 id="theme-title" className="mb-1 text-lg font-semibold" style={{ color: 'var(--color-text)' }}>Theme</h2><p className="mb-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>Switch between light and dark mode.</p><div className="flex items-center justify-between"><span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>{theme === 'dark' ? '🌙 Dark Mode' : '☀️ Light Mode'}</span><button type="button" onClick={toggleTheme} className="btn btn-ghost rounded-lg border px-4 py-2 text-sm" aria-label="Toggle theme">Switch theme</button></div></section>

        <section className="card rounded-xl p-5" aria-labelledby="about-title"><h2 id="about-title" className="mb-1 text-lg font-semibold" style={{ color: 'var(--color-text)' }}>About</h2><div className="mt-4 space-y-3 text-sm"><div className="flex justify-between"><span style={{ color: 'var(--color-text-secondary)' }}>App name</span><span style={{ color: 'var(--color-text)' }}>NotesNest</span></div><div className="flex justify-between"><span style={{ color: 'var(--color-text-secondary)' }}>Version</span><span style={{ color: 'var(--color-text)' }}>1.0.0</span></div><div className="flex justify-between"><span style={{ color: 'var(--color-text-secondary)' }}>Built with</span><span style={{ color: 'var(--color-text)' }}>Next.js + Tailwind CSS</span></div></div></section>
      </div>
    </main>
  );
}
