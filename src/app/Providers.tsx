'use client';

import React from 'react';
import { ThemeProvider } from '@/lib/ThemeProvider';
import { AccountSyncProvider } from '@/lib/AccountSyncProvider';

export default function Providers({ children }: { children: React.ReactNode }) {
  return <AccountSyncProvider><ThemeProvider>{children}</ThemeProvider></AccountSyncProvider>;
}
