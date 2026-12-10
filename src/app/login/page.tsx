'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const initialMessage = new URLSearchParams(window.location.search).get('message');
    if (initialMessage) setMessage(initialMessage);
  }, []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const continueLocally = () => {
    document.cookie = 'notesnest-local-mode=1; Path=/; SameSite=Lax';
    const nextPath = new URLSearchParams(window.location.search).get('next');
    router.replace(nextPath?.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/');
    router.refresh();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!isSupabaseConfigured()) {
      setError('Cloud sign-in is not configured yet. Follow the Supabase setup steps in the README.');
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      if (mode === 'reset') {
        const redirectTo = `${window.location.origin}/auth/callback?next=/auth/reset-password`;
        const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (requestError) throw requestError;
        setMessage('If an account uses this email, a password reset link is on its way.');
        return;
      }

      if (mode === 'signup') {
        const redirectTo = `${window.location.origin}/auth/callback`;
        const { data, error: signupError } = await supabase.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: redirectTo },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setMessage('Check your email for a confirmation link, then return here to sign in.');
          setMode('signin');
          return;
        }
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signinError) throw signinError;
      }
      const nextPath = new URLSearchParams(window.location.search).get('next');
      router.replace(nextPath?.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back';
  return (
    <main className="flex min-h-[75vh] items-center justify-center px-4 py-10">
      <section className="card w-full max-w-md rounded-2xl p-6 sm:p-8">
        <header className="mb-6 text-center">
          <p className="text-3xl" aria-hidden="true">📚</p>
          <h1 className="mt-3 text-2xl font-bold" style={{ color: 'var(--color-text)' }}>NotesNest</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>{title}</p>
        </header>
        {!isSupabaseConfigured() && <div className="mb-4 rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>
          Cloud accounts need a Supabase project. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local `.env.local` after following the README setup.
        </div>}
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <label className="block text-sm font-medium" style={{ color: 'var(--color-text)' }}>Email
            <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2.5" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
          </label>
          {mode !== 'reset' && <label className="block text-sm font-medium" style={{ color: 'var(--color-text)' }}>Password
            <input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2.5" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
          </label>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{error}</p>}
          {message && <p role="status" className="rounded-lg p-3 text-sm" style={{ backgroundColor: 'var(--color-nav-active-bg)', color: 'var(--color-text-secondary)' }}>{message}</p>}
          <button type="submit" disabled={busy} className="btn btn-primary w-full rounded-lg px-4 py-3 font-semibold disabled:opacity-60">{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
        </form>
        <div className="mt-5 flex flex-wrap justify-center gap-x-3 gap-y-2 text-sm">
          {mode === 'signin' && <><button type="button" onClick={() => { setMode('signup'); setError(''); setMessage(''); }} className="underline">Create account</button><button type="button" onClick={() => { setMode('reset'); setError(''); setMessage(''); }} className="underline">Forgot password?</button></>}
          {mode !== 'signin' && <button type="button" onClick={() => { setMode('signin'); setError(''); setMessage(''); }} className="underline">Back to sign in</button>}
          <button type="button" onClick={continueLocally} className="underline">Continue without an account</button>
        </div>
      </section>
    </main>
  );
}
