'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage('Your password has been updated.');
      setTimeout(() => router.replace('/'), 900);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the password. Request a new reset link and try again.');
    } finally {
      setBusy(false);
    }
  };

  return <main className="flex min-h-[75vh] items-center justify-center px-4 py-10"><section className="card w-full max-w-md rounded-2xl p-6 sm:p-8">
    <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>Choose a new password</h1>
    <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
      <label className="block text-sm font-medium" style={{ color: 'var(--color-text)' }}>New password
        <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2.5" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {message && <p role="status" className="text-sm" style={{ color: 'var(--color-primary)' }}>{message}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full rounded-lg px-4 py-3 font-semibold disabled:opacity-60">{busy ? 'Saving…' : 'Save new password'}</button>
    </form>
  </section></main>;
}
