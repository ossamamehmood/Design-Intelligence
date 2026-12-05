'use client';
import { useEffect, useRef, useState } from 'react';

type State = 'idle' | 'playing' | 'paused';

/**
 * The launch film. One control and nothing else: a play/pause button. It starts from the poster with sound, the
 * button fades away while the film plays and comes back when the pointer moves, on focus, or when it is paused.
 * Clicking anywhere on the film also toggles it. A transcript sits under the film on the page for anyone who
 * can't play sound.
 */
export default function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>('idle');
  const [awake, setAwake] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // While playing, the button hides 1.6 s after the last pointer movement.
  const wake = () => {
    setAwake(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAwake(false), 1600);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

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
      wake();
    } else v.pause();
  };

  const playing = state === 'playing';
  return (
    <div className={`film film-${state}${playing && !awake ? ' film-quiet' : ''}`} onPointerMove={playing ? wake : undefined}>
      <div className="film-frame">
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
            setAwake(true);
          }}
          onClick={toggle}
          width={1920}
          height={1080}
          aria-label="Design Intelligence launch film"
        />
        <button
          type="button"
          className="film-toggle"
          onClick={toggle}
          onFocus={() => setAwake(true)}
          aria-label={playing ? 'Pause the film' : 'Play the Design Intelligence launch film, 47 seconds, with sound'}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" /><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4a.8.8 0 0 0-1.2.7z" fill="currentColor" /></svg>
          )}
        </button>
      </div>
    </div>
  );
}
