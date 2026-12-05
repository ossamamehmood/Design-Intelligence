import { useId } from 'react';

/** The DI lens: a ring that sees, a pupil that thinks. Same geometry as assets/brand/di-mark.svg. */
export function Logo({ size = 28, tile = true }: { size?: number; tile?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id={`dig${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#02FEDC" />
          <stop offset=".5" stopColor="#5A5CFF" />
          <stop offset="1" stopColor="#F502FD" />
        </linearGradient>
      </defs>
      {tile && <rect x="8" y="8" width="112" height="112" rx="30" fill="#07080F" stroke={`url(#dig${id})`} strokeWidth="5" />}
      <circle cx="64" cy="64" r="28" fill="none" stroke={`url(#dig${id})`} strokeWidth={tile ? 8 : 7} />
      <circle cx="64" cy="64" r="10" fill="#F5F7FB" />
    </svg>
  );
}

/** Logo plus wordmark, for navs and footers. */
export function Lockup({ size = 30, label = 'Design Intelligence' }: { size?: number; label?: string }) {
  return (
    <span className="lockup">
      <Logo size={size} />
      <span className="lockup-word">{label}</span>
    </span>
  );
}
