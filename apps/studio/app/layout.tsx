import type { Metadata, Viewport } from 'next';
import './globals.css';

const DESCRIPTION = 'Brief in, finished design out. Design Intelligence picks a direction, solves colour, type and layout, checks every page in a real browser and fixes what breaks. Websites, brands, decks, posts and video. Free models, no keys, works inside any AI.';

export const metadata: Metadata = {
  title: 'Design Intelligence | Brief in. Finished design out.',
  description: DESCRIPTION,
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://di-studio.vercel.app'),
  openGraph: {
    title: 'Design Intelligence | Brief in. Finished design out.',
    description: DESCRIPTION,
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Design Intelligence: brief in, finished design out' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/apple-touch-icon.png' },
  manifest: '/site.webmanifest',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#07080F' },
    { media: '(prefers-color-scheme: light)', color: '#F7F8FA' },
  ],
  colorScheme: 'dark light',
};

// Runs before paint so the page never flashes the wrong theme.
const THEME = `try{var t=localStorage.getItem('di-theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Host+Grotesk:ital,wght@0,300..800;1,400..600&family=Geist+Mono:wght@400;500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
