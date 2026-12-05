import { useId } from 'react';

/**
 * The DI mark: a square (design) and a half circle (intelligence) with a cursor-wide gap between them.
 * Together they read as a D; the gap is the I, and the cursor where a brief begins.
 * Geometry on a 128 grid, same as assets/brand/di-mark.svg.
 */
export function Logo({ size = 28, tile = false, mono = false }: { size?: number; tile?: boolean; mono?: boolean }) {
  const id = useId().replace(/:/g, '');
  const fill = mono ? 'currentColor' : `url(#dig${id})`;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" className="logo">
      {!mono && (
        <defs>
          <linearGradient id={`dig${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#02FEDC" />
            <stop offset=".5" stopColor="#5A5CFF" />
            <stop offset="1" stopColor="#F502FD" />
          </linearGradient>
        </defs>
      )}
      {tile ? (
        <>
          <rect width="128" height="128" rx="28" fill="#0B0D14" />
          <rect x="24" y="40" width="40" height="48" fill="#F2F4F8" />
          <path d="M71 40a24 24 0 0 1 0 48z" fill={fill} />
        </>
      ) : (
        <>
          <rect className="logo-sq" x="19" y="34" width="52" height="60" fill="currentColor" />
          <path className="logo-arc" d="M79 34a30 30 0 0 1 0 60z" fill={fill} />
        </>
      )}
    </svg>
  );
}

/** Mark plus wordmark, for navs and footers. Inherits text colour, so it works in both themes. */
export function Lockup({ size = 26, label = 'Design Intelligence' }: { size?: number; label?: string }) {
  return (
    <span className="lockup">
      <Logo size={size} />
      <span className="lockup-word">{label}</span>
    </span>
  );
}
