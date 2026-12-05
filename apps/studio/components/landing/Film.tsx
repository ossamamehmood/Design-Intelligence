'use client';
import { useEffect, useRef, useState } from 'react';

type Mode = 'poster' | 'preview' | 'sound';

/** Skip the muted preview for people who asked for less motion or less data. */
function canPreview() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData) return false;
  if (c?.effectiveType && /(^|-)2g|3g/.test(c.effectiveType)) return false;
  return true;
}

/**
 * The launch film. In the hero it plays muted with captions as soon as it is on screen, then
 * "Play with sound" restarts it from the top with audio and controls. With reduced motion or
 * data saver it stays a poster until clicked.
 */
export default function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('poster');

  useEffect(() => {
    const v = ref.current;
    const el = box.current;
    if (!v || !el || !canPreview()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!ref.current) return;
        if (e.isIntersecting) {
          setMode((m) => {
            if (m === 'poster') {
              v.muted = true;
              v.loop = true;
              v.play().then(() => setMode((x) => (x === 'poster' ? 'preview' : x))).catch(() => {});
            } else if (m === 'preview') v.play().catch(() => {});
            return m;
          });
        } else if (!v.paused && v.muted) v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const withSound = () => {
    const v = ref.current;
    if (!v) return;
    v.loop = false;
    v.currentTime = 0;
    v.muted = false;
    v.play()
      .then(() => setMode('sound'))
      .catch(() => { v.muted = true; v.play().then(() => setMode('sound')).catch(() => {}); });
  };

  const sound = mode === 'sound';
  return (
    <div ref={box} className={`film film-${mode}`}>
      <div className="film-frame">
        <video
          ref={ref}
          src="/film/launch-film.mp4"
          poster="/film/poster.jpg"
          preload="none"
          playsInline
          muted={!sound}
          controls={sound}
          onEnded={() => setMode('poster')}
          width={1920}
          height={1080}
          aria-label="Design Intelligence launch film"
        >
          <track kind="captions" src="/film/launch-film.vtt" srcLang="en" label="English" default />
        </video>
        {!sound && (
          <button type="button" className="film-play" onClick={withSound} aria-label="Play the Design Intelligence launch film with sound, 47 seconds">
            <span className="film-btn" aria-hidden="true">
              {mode === 'preview' ? (
                <svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" /></svg>
              ) : (
                <svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
              )}
            </span>
            <span className="film-meta">
              <b>{mode === 'preview' ? 'Play with sound' : 'Watch the film'}</b>
              <span className="mono">0:47 · sound on</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
