import type { Metadata } from 'next';
import { Suspense } from 'react';
import Studio from '@/components/studio/Studio';
import SiteFooter from '@/components/SiteFooter';
import { KINDS } from '@/lib/prompt';
import { PROVIDERS } from '@/lib/providers';
import { FONT_CHOICES } from '@/lib/engine/engine.mjs';
import '../studio.css';

export const metadata: Metadata = {
  title: 'Studio',
  description: 'Describe what you need and DI designs it: landing pages, app screens, dashboards, brands, logos, decks, posts, posters, email and motion. Free, no sign-up.',
  alternates: { canonical: '/studio' },
};

export default function StudioPage() {
  const kinds = KINDS.map((k) => ({ id: k.id, label: k.label, width: k.width, height: k.height ?? null, responsive: k.responsive }));
  const providers = PROVIDERS.map((p) => ({ id: p.id, name: p.name, free: p.free ?? null, keyUrl: p.keyUrl, wire: p.wire }));
  return (
    <>
      <Suspense fallback={<div className="studio-loading">Loading DI Studio…</div>}>
        <Studio kinds={kinds} providers={providers} fonts={FONT_CHOICES} />
      </Suspense>
      <SiteFooter />
    </>
  );
}
