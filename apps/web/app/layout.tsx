import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { EARLY } from './mode.tsx';
import '@fontsource-variable/mona-sans/wdth.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './style.css';
import './first.css';
import './glass.css';
import './map.css';
import './yarn.css';
import './time.css';
import './findings.css';
import './sheet.css';
import './list.css';
import './mode.css';
import './share.css';
import './phone.css';

const DESCRIPTION = 'Paste a URL. See what your site is really doing.';

export const metadata: Metadata = {
  title: 'Himay',
  description: DESCRIPTION,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/himay.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/himay.webmanifest',
  // Links are shown with a picture only where the full address is known when building: online.
  ...(process.env.HIMAY_STATIC && {
    metadataBase: new URL('https://himay.wbgkf9bxkm.workers.dev'),
    openGraph: {
      title: 'See what your site is really doing',
      description: DESCRIPTION,
      images: [
        {
          url: '/preview.jpg',
          width: 1200,
          height: 630,
          alt: 'A ball of yarn: a page before it is taken apart',
        },
      ],
    },
    twitter: { card: 'summary_large_image' },
  }),
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1ede3' },
    { media: '(prefers-color-scheme: dark)', color: '#12110f' },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    // The script below may add the chosen look before React arrives.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own words, nothing from outside */}
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
