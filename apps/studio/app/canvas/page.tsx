import type { Metadata } from 'next';
import Canvas from '@/components/canvas/Canvas';
import { KINDS } from '@/lib/prompt';
import '../studio.css';
import '../canvas.css';

export const metadata: Metadata = {
  title: 'Canvas',
  description: 'One brief, a matched set: posts, stories, posters, thumbnails, link previews, landing pages and app screens side by side on one canvas. Free, no sign-up.',
  alternates: { canonical: '/canvas' },
};

export default function CanvasPage() {
  return <Canvas kinds={KINDS.map((k) => ({ id: k.id, label: k.label, width: k.width, height: k.height ?? null }))} />;
}
