'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import PersonalGreeting from './PersonalGreeting';
import { useAccountSync } from '@/lib/AccountSyncProvider';

interface AppShellProps { children: React.ReactNode }

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status } = useAccountSync();
  const isPublicPage = pathname === '/login' || pathname.startsWith('/auth/');
  const [accessChecked, setAccessChecked] = useState(false);

  useEffect(() => {
    if (isPublicPage) {
      setAccessChecked(true);
      return;
    }
    if (status === 'loading') {
      setAccessChecked(false);
      return;
    }

    const localMode = document.cookie.split(';').some((item) => item.trim() === 'notesnest-local-mode=1');
    if (user || localMode) {
      setAccessChecked(true);
      return;
    }

    setAccessChecked(false);
    const nextPath = `${window.location.pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
  }, [isPublicPage, pathname, router, status, user]);

  if (isPublicPage) return <>{children}</>;
  if (!accessChecked) {
    return <main className="flex min-h-screen items-center justify-center px-4 text-center" style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text-secondary)' }}>Opening sign-in…</main>;
  }

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--color-background)' }}>
      <Sidebar />
      <main className="min-w-0 flex-1 pb-20 md:pb-0" style={{ backgroundColor: 'var(--color-background)' }}>
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-10"><PersonalGreeting />{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
