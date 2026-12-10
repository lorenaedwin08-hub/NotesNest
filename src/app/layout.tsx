import type { Metadata, Viewport } from 'next';
import './globals.css';
import Providers from './Providers';
import AppShell from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'NotesNest – Your Study Companion',
  description:
    'NotesNest helps students organize notes, manage study sessions, track assignments, and stay on top of their academic life.',
  keywords: ['study', 'notes', 'students', 'timer', 'calendar', 'organization'],
  authors: [{ name: 'NotesNest' }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F5' },
    { media: '(prefers-color-scheme: dark)', color: '#1A1A2E' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
