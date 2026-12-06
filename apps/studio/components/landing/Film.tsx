'use client';
import { useEffect, useRef, useState } from 'react';

type State = 'idle' | 'playing' | 'paused';

/** Length of public/film/launch-film.mp4. Update it when the film is re-rendered. */
export const FILM_SECONDS = 47;

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * The launch film, with one control: a "Watch the film" pill. Tap it (or anywhere on the film) to play with sound,
 * tap again to pause. While the film plays nothing sits on top of it; the pill comes back when it is paused or ends.
 */
export default function Film({ transcript }: { transcript?: string[] }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>('idle');
  const [left, setLeft] = useState(FILM_SECONDS);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const tick = () => setLeft(Math.max(0, (v.duration || FILM_SECONDS) - v.currentTime));
    v.addEventListener('timeupdate', tick);
    return () => v.removeEventListener('timeupdate', tick);
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.muted = false;
      v.play().catch(() => {
        // Browsers that refuse sound without a gesture still get the film, muted.
        v.muted = true;
        void v.play().catch(() => {});
      });
    } else v.pause();
  };

  const playing = state === 'playing';
  const label = state === 'paused' ? 'Resume' : 'Watch the film';
  return (
    <div className={`film film-${state}`}>
      <div className="film-frame" onClick={toggle}>
        <video
          ref={ref}
          src="/film/launch-film.mp4"
          poster="/film/poster.jpg"
          preload="none"
          playsInline
          onPlay={() => setState('playing')}
          onPause={() => setState((s) => (s === 'idle' ? s : 'paused'))}
          onEnded={() => {
            if (ref.current) ref.current.currentTime = 0;
            setState('idle');
            setLeft(FILM_SECONDS);
          }}
          width={1920}
          height={1080}
          aria-label="Design Intelligence launch film"
          aria-describedby={transcript ? 'film-transcript' : undefined}
        />
        <button
          type="button"
          className="film-pill"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          aria-label={playing ? 'Pause the film' : `${label}, ${clock(state === 'idle' ? FILM_SECONDS : left)}, with sound`}
        >
          <span className="film-pill-icon" aria-hidden="true">
            {playing ? (
              <svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" /><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M8.2 5.3v13.4a1 1 0 0 0 1.5.86l10.5-6.7a1 1 0 0 0 0-1.72L9.7 4.44a1 1 0 0 0-1.5.86z" fill="currentColor" /></svg>
            )}
          </span>
          <span className="film-pill-text">{label}</span>
          <span className="film-pill-time mono">{clock(state === 'idle' ? FILM_SECONDS : left)}</span>
        </button>
      </div>
      {transcript && (
        <div id="film-transcript" className="sr-only">
          {transcript.join(' ')}
        </div>
      )}
    </div>
  );
}
