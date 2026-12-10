'use client';

import React from 'react';
import { ThemeProvider } from '@/lib/ThemeProvider';

export default function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>;
}
