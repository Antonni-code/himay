import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/mona-sans/wdth.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './style.css';
import './first.css';
import './glass.css';
import './map.css';
import './time.css';
import './findings.css';
import './sheet.css';
import './share.css';
import './phone.css';

export const metadata: Metadata = {
  title: 'Himay',
  description: 'Paste a URL. See what your site is really doing.',
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1ede3' },
    { media: '(prefers-color-scheme: dark)', color: '#12110f' },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
