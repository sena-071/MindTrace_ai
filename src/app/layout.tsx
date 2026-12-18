import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'MindTrace AI: find the gap, master the concept',
  description:
    'A learning diagnostic that maps how concepts connect, checks the prerequisite behind a wrong answer, and teaches that piece.',
};

export const viewport: Viewport = {
  themeColor: '#10291f',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
