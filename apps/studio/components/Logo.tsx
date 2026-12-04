/** DI mark: a "D" bowl drawn as one stroke, closed by the signal bar that reads as the "I". */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo">
      <path d="M12 14h13c10.5 0 18 7.5 18 18s-7.5 18-18 18H12z" fill="none" stroke="currentColor" strokeWidth="6" />
      <rect x="47" y="14" width="6" height="36" fill="var(--signal)" />
    </svg>
  );
}
