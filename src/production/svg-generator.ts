export function generateBrandMarkSvg(title: string, primaryHex: string, secondaryHex: string): string {
  const safeLabel = title.replace(/[<>&"']/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="${safeLabel} mark">
  <defs>
    <linearGradient id="di-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primaryHex}" />
      <stop offset="100%" stop-color="${secondaryHex}" />
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#di-grad)" />
  <circle cx="32" cy="32" r="14" fill="none" stroke="#FFFFFF" stroke-width="3.5" />
  <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
</svg>
`;
}
