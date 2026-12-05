'use client';
import { useRef, useState } from 'react';

/** The launch film: poster first, plays only on click, captions on, sound up to the viewer. */
export default function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const play = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    v.play().then(() => setPlaying(true)).catch(() => { v.muted = true; v.play().then(() => setPlaying(true)); });
  };
  return (
    <div className={`film ${playing ? 'playing' : ''}`}>
      <div className="film-frame">
        <video
          ref={ref}
          src="/film/launch-film.mp4"
          poster="/film/poster.jpg"
          preload="none"
          playsInline
          controls={playing}
          onPause={() => setPlaying(!ref.current?.ended && !ref.current?.paused)}
          onEnded={() => setPlaying(false)}
          width={1920}
          height={1080}
        >
          <track kind="captions" src="/film/launch-film.vtt" srcLang="en" label="English" default />
        </video>
        {!playing && (
          <button type="button" className="film-play" onClick={play} aria-label="Play the Design Intelligence launch film, 47 seconds">
            <span className="film-btn" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg></span>
            <span className="film-meta"><b>Watch the film</b><span className="mono">0:47 · sound on</span></span>
          </button>
        )}
      </div>
    </div>
  );
}
