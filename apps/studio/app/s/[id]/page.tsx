import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ShareView from '@/components/share/ShareView';
import SiteFooter from '@/components/SiteFooter';
import { SHARE_ID } from '@/lib/share';
import '../../share.css';

export const metadata: Metadata = { title: 'Shared design', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SHARE_ID.test(id)) notFound();
  return (
    <>
      <ShareView id={id} mode="review" />
      <SiteFooter />
    </>
  );
}
