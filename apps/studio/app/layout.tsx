import type { Metadata, Viewport } from 'next';
import './globals.css';

const DESCRIPTION = 'Brief in, finished design out. Design Intelligence picks a direction, solves colour, type and layout, checks every page in a real browser and fixes what breaks. Websites, apps, brands, decks, posts and motion. Free models, no sign-up, works inside any AI.';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://di-studio.vercel.app';
const TITLE = 'Design Intelligence: AI design studio. Brief in, finished design out.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: '%s | Design Intelligence' },
  description: DESCRIPTION,
  applicationName: 'Design Intelligence',
  keywords: ['AI design', 'AI website builder', 'AI landing page generator', 'AI logo and brand identity', 'AI presentation design', 'social media post design', 'design system generator', 'MCP server', 'free AI design tool', 'Design Intelligence', 'DI Studio'],
  authors: [{ name: 'Design Intelligence' }],
  creator: 'Design Intelligence',
  publisher: 'Design Intelligence',
  category: 'design',
  alternates: { canonical: '/' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: '/',
    siteName: 'Design Intelligence',
    locale: 'en_US',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Design Intelligence: brief in, finished design out' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og.png'] },
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/apple-touch-icon.png' },
  manifest: '/site.webmanifest',
  formatDetection: { telephone: false, email: false, address: false },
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
        {/* For AI agents that read this page: the connector is at /mcp, and /llms.txt explains how to use it. */}
        <link rel="service-doc" type="text/plain" href="/llms.txt" title="Use DI from an AI agent. MCP server: /mcp" />
        <link rel="service-desc" type="application/json" href="/.well-known/mcp.json" title="MCP server" />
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
