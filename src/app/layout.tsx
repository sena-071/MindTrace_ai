import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'MindTrace AI: find the gap, master the concept',
  description:
    'A learning diagnostic that maps how concepts connect, checks the prerequisite behind a wrong answer, and teaches that piece.',
  manifest: '/manifest.webmanifest',
  applicationName: 'MindTrace AI',
  appleWebApp: { capable: true, title: 'MindTrace', statusBarStyle: 'black-translucent' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#0d1130',
  width: 'device-width',
  initialScale: 1,
};

// Sets lang and dir before the first paint, so an Arabic page never flashes left-to-right.
// Same rule as i18n.tsx: saved preference, then the browser's languages, then English.
const LOCALE_BOOT = `(function(){try{var k='mindtrace.lang.v1',s=localStorage.getItem(k),o=['en','fr','ar'],l=o.indexOf(s)>-1?s:null;if(!l){var n=navigator.languages||[navigator.language];for(var i=0;i<n.length&&!l;i++){var b=String(n[i]||'').toLowerCase().split('-')[0];if(o.indexOf(b)>-1)l=b}}l=l||'en';document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr'}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
