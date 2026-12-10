'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';

interface AppShellProps { children: React.ReactNode }

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  if (pathname === '/login' || pathname.startsWith('/auth/')) return <>{children}</>;

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--color-background)' }}>
      <Sidebar />
      <main className="min-w-0 flex-1 pb-20 md:pb-0" style={{ backgroundColor: 'var(--color-background)' }}>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
