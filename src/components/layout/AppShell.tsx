'use client';

import React from 'react';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--color-background)' }}>
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Main content */}
      <main
        className="flex-1 min-w-0 pb-20 md:pb-0"
        style={{ backgroundColor: 'var(--color-background)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <BottomNav />
    </div>
  );
}
