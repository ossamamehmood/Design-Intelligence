/**
 * DI Typography Engine.
 *
 * - Curated, license-safe (SIL OFL / Apache) Google Fonts pairings tagged by personality.
 * - Fluid modular scales (clamp()) with per-step line-height and optical tracking.
 * - Pairing selection scored against brief personality, with an "overuse" penalty so DI
 *   does not default every project to the same two typefaces.
 */

export interface FontRole {
  family: string;
  weights: number[];
  category: 'sans' | 'serif' | 'display' | 'mono' | 'slab' | 'handwriting';
  fallback: string;
}

export interface FontPairing {
  id: string;
  name: string;
  display: FontRole;
  body: FontRole;
  mono: FontRole;
  /** Weight to use for headings (some display faces only ship one weight). */
  headingWeight: number;
  /** Uppercase display faces (e.g. Bebas Neue) need different tracking. */
  displayCase?: 'uppercase';
  personality: string[];
  industries: string[];
  overuse: number; // 0 (fresh) .. 1 (everywhere)
  license: 'OFL' | 'Apache-2.0';
  notes: string;
}

const SANS_FALLBACK = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF_FALLBACK = 'ui-serif, Georgia, Cambria, "Times New Roman", serif';
const MONO_FALLBACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

// Only request weights each family actually ships — Google Fonts rejects the whole CSS request otherwise.
const MONO_WEIGHTS: Record<string, number[]> = { 'Space Mono': [400, 700] };
const mono = (family = 'JetBrains Mono'): FontRole => ({ family, weights: MONO_WEIGHTS[family] ?? [400, 500], category: 'mono', fallback: MONO_FALLBACK });
const sans = (family: string, weights = [400, 500, 600, 700]): FontRole => ({ family, weights, category: 'sans', fallback: SANS_FALLBACK });
const serif = (family: string, weights = [400, 600, 700]): FontRole => ({ family, weights, category: 'serif', fallback: SERIF_FALLBACK });
const display = (family: string, weights = [400], category: FontRole['category'] = 'display'): FontRole => ({
  family,
  weights,
  category,
  fallback: category === 'serif' ? SERIF_FALLBACK : SANS_FALLBACK,
});

export const FONT_PAIRINGS: FontPairing[] = [
  { id: 'swiss-inter', name: 'Swiss Neutral', display: sans('Inter Tight', [500, 600, 700]), body: sans('Inter'), mono: mono(), headingWeight: 600, personality: ['neutral', 'precise', 'minimal', 'trustworthy', 'technical'], industries: ['saas', 'fintech', 'enterprise', 'dashboard'], overuse: 0.9, license: 'OFL', notes: 'Maximum legibility for dense product UI; tight display cut keeps headings crisp.' },
  { id: 'grotesk-tech', name: 'Technical Grotesk', display: sans('Space Grotesk', [500, 600, 700]), body: sans('Inter'), mono: mono('Space Mono'), headingWeight: 600, personality: ['technical', 'futuristic', 'bold', 'developer'], industries: ['ai', 'devtools', 'web3', 'cyber'], overuse: 0.7, license: 'OFL', notes: 'Quirky geometric grotesk for tech brands; pair with a calm body face.' },
  { id: 'manrope-modern', name: 'Modern Humanist', display: sans('Manrope', [600, 700, 800]), body: sans('Manrope', [400, 500, 600]), mono: mono(), headingWeight: 700, personality: ['friendly', 'modern', 'clean', 'approachable'], industries: ['saas', 'health', 'education', 'startup'], overuse: 0.45, license: 'OFL', notes: 'Single-family system with warm geometric details.' },
  { id: 'jakarta-product', name: 'Product Jakarta', display: sans('Plus Jakarta Sans', [600, 700, 800]), body: sans('Plus Jakarta Sans', [400, 500, 600]), mono: mono(), headingWeight: 700, personality: ['friendly', 'modern', 'confident'], industries: ['saas', 'ecommerce', 'fintech', 'startup'], overuse: 0.55, license: 'OFL', notes: 'Rounded-geometric product face with good small-size rhythm.' },
  { id: 'fraunces-editorial', name: 'Warm Editorial', display: serif('Fraunces', [400, 600, 700]), body: sans('Inter', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['editorial', 'warm', 'literary', 'crafted', 'organic'], industries: ['editorial', 'food', 'publishing', 'nonprofit', 'hospitality'], overuse: 0.35, license: 'OFL', notes: 'Soft "wonky" optical serif for storytelling headlines over a neutral body.' },
  { id: 'instrument-editorial', name: 'Instrument Editorial', display: display('Instrument Serif', [400], 'serif'), body: sans('Instrument Sans', [400, 500, 600]), mono: mono(), headingWeight: 400, personality: ['editorial', 'elegant', 'modern', 'minimal', 'luxury'], industries: ['agency', 'portfolio', 'fashion', 'architecture', 'publishing'], overuse: 0.4, license: 'OFL', notes: 'Condensed high-contrast serif headlines; use large sizes only.' },
  { id: 'playfair-luxury', name: 'Classic Luxury', display: serif('Playfair Display', [500, 600, 700]), body: sans('Source Sans 3', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['luxury', 'elegant', 'classic', 'premium'], industries: ['fashion', 'hotel', 'jewelry', 'wine', 'wedding'], overuse: 0.65, license: 'OFL', notes: 'High-contrast didone flavour; keep body generous and quiet.' },
  { id: 'cormorant-couture', name: 'Couture Serif', display: serif('Cormorant Garamond', [500, 600, 700]), body: sans('Jost', [400, 500]), mono: mono(), headingWeight: 600, personality: ['luxury', 'romantic', 'refined', 'calm'], industries: ['beauty', 'wedding', 'spa', 'boutique'], overuse: 0.4, license: 'OFL', notes: 'Delicate garalde display; needs ≥ 28px to stay legible.' },
  { id: 'archivo-bold', name: 'Bold Grotesk', display: display('Archivo Black', [400]), body: sans('Archivo', [400, 500, 600]), mono: mono(), headingWeight: 400, personality: ['bold', 'loud', 'energetic', 'brutalist', 'confident'], industries: ['sport', 'streetwear', 'events', 'gaming', 'agency'], overuse: 0.3, license: 'OFL', notes: 'Heavy grotesk for punchy campaign headlines.' },
  { id: 'bebas-impact', name: 'Poster Condensed', display: display('Bebas Neue', [400]), body: sans('Inter', [400, 500, 600]), mono: mono(), headingWeight: 400, displayCase: 'uppercase', personality: ['bold', 'loud', 'sport', 'poster', 'energetic'], industries: ['sport', 'fitness', 'events', 'music'], overuse: 0.6, license: 'OFL', notes: 'All-caps condensed display for posters and event graphics.' },
  { id: 'bricolage-playful', name: 'Playful Modern', display: sans('Bricolage Grotesque', [600, 700, 800]), body: sans('Figtree', [400, 500, 600]), mono: mono(), headingWeight: 700, personality: ['playful', 'quirky', 'creative', 'friendly', 'youthful'], industries: ['consumer', 'kids', 'creative', 'food', 'community'], overuse: 0.25, license: 'OFL', notes: 'Expressive optical grotesk with personality; balanced by Figtree.' },
  { id: 'syne-art', name: 'Art Gallery', display: sans('Syne', [600, 700, 800]), body: sans('Inter', [400, 500]), mono: mono(), headingWeight: 700, personality: ['artsy', 'experimental', 'avant-garde', 'creative'], industries: ['gallery', 'agency', 'fashion', 'music', 'portfolio'], overuse: 0.3, license: 'OFL', notes: 'Wide, experimental display for cultural brands.' },
  { id: 'plex-enterprise', name: 'Engineered Enterprise', display: sans('IBM Plex Sans', [500, 600, 700]), body: sans('IBM Plex Sans', [400, 500, 600]), mono: mono('IBM Plex Mono'), headingWeight: 600, personality: ['engineered', 'trustworthy', 'technical', 'neutral'], industries: ['enterprise', 'government', 'engineering', 'devtools'], overuse: 0.45, license: 'OFL', notes: 'Rational superfamily with a true mono for data and code.' },
  { id: 'lora-classic', name: 'Bookish Classic', display: serif('Lora', [500, 600, 700]), body: sans('Work Sans', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['classic', 'warm', 'trustworthy', 'literary'], industries: ['education', 'nonprofit', 'legal', 'publishing'], overuse: 0.45, license: 'OFL', notes: 'Calligraphic serif headings for credible, warm communication.' },
  { id: 'outfit-clean', name: 'Clean Geometric', display: sans('Outfit', [500, 600, 700]), body: sans('Inter', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['clean', 'modern', 'minimal', 'friendly'], industries: ['startup', 'saas', 'wellness', 'travel'], overuse: 0.5, license: 'OFL', notes: 'Geometric display that stays calm at large sizes.' },
  { id: 'unbounded-future', name: 'Wide Futurist', display: sans('Unbounded', [500, 600, 700]), body: sans('Manrope', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['futuristic', 'bold', 'web3', 'energetic', 'tech'], industries: ['web3', 'gaming', 'music', 'events'], overuse: 0.3, license: 'OFL', notes: 'Extended display face — use for short, confident headlines.' },
  { id: 'baskerville-trust', name: 'Institutional Serif', display: serif('Libre Baskerville', [400, 700]), body: sans('Source Sans 3', [400, 500, 600]), mono: mono(), headingWeight: 700, personality: ['institutional', 'trustworthy', 'classic', 'serious'], industries: ['legal', 'finance', 'university', 'government'], overuse: 0.4, license: 'OFL', notes: 'Transitional serif signalling heritage and authority.' },
  { id: 'newsreader-news', name: 'Newsroom', display: serif('Newsreader', [500, 600, 700]), body: serif('Newsreader', [400, 500]), mono: mono(), headingWeight: 600, personality: ['editorial', 'journalistic', 'serious', 'literary'], industries: ['news', 'publishing', 'newsletter', 'research'], overuse: 0.25, license: 'OFL', notes: 'Text-optimised serif family for long reading.' },
  { id: 'nunito-soft', name: 'Soft Rounded', display: sans('Nunito', [700, 800]), body: sans('Nunito Sans', [400, 600]), mono: mono(), headingWeight: 800, personality: ['soft', 'friendly', 'caring', 'playful'], industries: ['kids', 'health', 'education', 'pets'], overuse: 0.5, license: 'OFL', notes: 'Rounded terminals feel safe and approachable.' },
  { id: 'atkinson-accessible', name: 'Accessible First', display: sans('Atkinson Hyperlegible', [400, 700]), body: sans('Atkinson Hyperlegible', [400, 700]), mono: mono(), headingWeight: 700, personality: ['accessible', 'inclusive', 'civic', 'clear'], industries: ['government', 'health', 'nonprofit', 'education'], overuse: 0.2, license: 'OFL', notes: 'Designed by the Braille Institute for low-vision legibility.' },
  { id: 'dm-serif-modern', name: 'Modern Contrast', display: display('DM Serif Display', [400], 'serif'), body: sans('DM Sans', [400, 500, 700]), mono: mono('DM Mono'), headingWeight: 400, personality: ['elegant', 'modern', 'warm', 'confident'], industries: ['hospitality', 'food', 'boutique', 'real estate'], overuse: 0.45, license: 'OFL', notes: 'Contrasty serif display with a geometric sans companion.' },
  { id: 'schibsted-news', name: 'Digital Editorial', display: sans('Schibsted Grotesk', [600, 700, 800]), body: sans('Schibsted Grotesk', [400, 500]), mono: mono(), headingWeight: 700, personality: ['editorial', 'direct', 'modern', 'confident'], industries: ['media', 'newsletter', 'startup', 'agency'], overuse: 0.2, license: 'OFL', notes: 'Newsroom grotesk built for digital headlines.' },
  { id: 'hanken-calm', name: 'Calm Grotesk', display: sans('Hanken Grotesk', [500, 600, 700]), body: sans('Hanken Grotesk', [400, 500]), mono: mono(), headingWeight: 600, personality: ['calm', 'minimal', 'nordic', 'clean'], industries: ['wellness', 'architecture', 'interior', 'saas'], overuse: 0.25, license: 'OFL', notes: 'Understated grotesk for quiet, spacious layouts.' },
  { id: 'josefin-retro', name: 'Retro Geometric', display: sans('Josefin Sans', [600, 700]), body: sans('Karla', [400, 500, 700]), mono: mono(), headingWeight: 700, personality: ['retro', 'vintage', 'elegant', 'art-deco'], industries: ['cafe', 'barber', 'fashion', 'events'], overuse: 0.3, license: 'OFL', notes: 'Vintage geometric display with art-deco proportions.' },
  // Round 2 (2.7): pairings for the style hierarchy's newer styles (lib/styles in the Studio). Each was checked to load
  // from Google Fonts with exactly these weights. Low overuse: they are picked by a style, not as a default.
  { id: 'riso-zine', name: 'Riso Zine', display: display('Big Shoulders Display', [700, 800, 900]), body: { ...mono('Space Mono'), category: 'mono' }, mono: mono('Space Mono'), headingWeight: 800, displayCase: 'uppercase', personality: ['zine', 'risograph', 'diy', 'raw', 'loud'], industries: ['music', 'print', 'community', 'events'], overuse: 0.15, license: 'OFL', notes: 'Condensed poster grotesk over a typewriter mono: the photocopied, stapled look.' },
  { id: 'collage-mix', name: 'Type Collage', display: serif('Bodoni Moda', [500, 700, 900]), body: sans('Space Grotesk', [400, 500, 600]), mono: mono('Space Mono'), headingWeight: 700, personality: ['collage', 'editorial', 'experimental', 'fashion'], industries: ['fashion', 'magazine', 'gallery', 'music'], overuse: 0.15, license: 'OFL', notes: 'A high-contrast didone set against a quirky grotesk; mix sizes and weights on purpose.' },
  { id: 'deco-gala', name: 'Deco Gala', display: display('Limelight', [400]), body: sans('Josefin Sans', [400, 600, 700]), mono: mono(), headingWeight: 400, personality: ['art-deco', 'glamour', 'luxury', 'retro', 'elegant'], industries: ['gala', 'hotel', 'bar', 'theatre', 'wedding'], overuse: 0.1, license: 'OFL', notes: 'A 1920s display face with geometric Josefin: gold, black and symmetry.' },
  { id: 'retrowave-chrome', name: 'Retrowave Chrome', display: sans('Orbitron', [600, 700, 900]), body: sans('Chakra Petch', [400, 500, 600]), mono: mono('Space Mono'), headingWeight: 900, displayCase: 'uppercase', personality: ['retrowave', 'synthwave', 'neon', 'futuristic', 'eighties'], industries: ['music', 'gaming', 'nightlife', 'events'], overuse: 0.15, license: 'OFL', notes: 'Wide geometric caps for chrome headlines; keep body in the squared Chakra Petch.' },
  { id: 'y2k-acid', name: 'Y2K Acid', display: display('Krona One', [400]), body: sans('Figtree', [400, 500, 600]), mono: mono('Space Mono'), headingWeight: 400, personality: ['y2k', 'acid', 'chrome', 'playful', 'futuristic'], industries: ['fashion', 'music', 'resale', 'streetwear'], overuse: 0.1, license: 'OFL', notes: 'Extended, bubbly display for short words; everything else stays clean.' },
  { id: 'punk-cutup', name: 'Punk Cut-up', display: display('Anton', [400]), body: { ...mono('Courier Prime'), weights: [400, 700] }, mono: { ...mono('Courier Prime'), weights: [400, 700] }, headingWeight: 400, displayCase: 'uppercase', personality: ['punk', 'raw', 'loud', 'diy', 'rebellious'], industries: ['music', 'events', 'streetwear', 'zine'], overuse: 0.15, license: 'OFL', notes: 'Tall condensed caps over typewriter text, like a photocopied flyer.' },
  { id: 'medieval-modern', name: 'Future Medieval', display: display('Pirata One', [400]), body: sans('Space Grotesk', [400, 500, 600]), mono: mono('Space Mono'), headingWeight: 400, personality: ['medieval', 'gothic', 'blackletter', 'mystic', 'craft'], industries: ['brewery', 'mead', 'tattoo', 'music', 'fantasy'], overuse: 0.05, license: 'OFL', notes: 'Blackletter for the name only, with a modern grotesk doing all the reading.' },
  { id: 'anti-raw', name: 'Anti-design Raw', display: sans('Familjen Grotesk', [500, 600, 700]), body: { ...mono('Courier Prime'), weights: [400, 700] }, mono: { ...mono('Courier Prime'), weights: [400, 700] }, headingWeight: 700, personality: ['anti-design', 'raw', 'experimental', 'brutal', 'artsy'], industries: ['gallery', 'art', 'music', 'fashion'], overuse: 0.1, license: 'OFL', notes: 'A plain grotesk and a typewriter face, used without polish on purpose.' },
  { id: 'naive-hand', name: 'Naive Hand', display: sans('Shantell Sans', [500, 700, 800]), body: sans('Nunito', [400, 600]), mono: mono(), headingWeight: 700, personality: ['naive', 'handmade', 'friendly', 'warm', 'playful'], industries: ['bakery', 'kids', 'cafe', 'community', 'craft'], overuse: 0.1, license: 'OFL', notes: 'A legible marker-like face that reads hand-drawn without being a script.' },
  { id: 'clay-soft', name: 'Clay Soft', display: sans('Fredoka', [500, 600, 700]), body: sans('Nunito Sans', [400, 600]), mono: mono(), headingWeight: 600, personality: ['claymorphism', 'soft', 'playful', 'rounded', 'friendly'], industries: ['kids', 'fintech', 'education', 'games'], overuse: 0.15, license: 'OFL', notes: 'Rounded display that matches puffy 3D shapes; keep the body calm.' },
  { id: 'glass-geist', name: 'Liquid Glass', display: sans('Geist', [500, 600, 700]), body: sans('Geist', [400, 500]), mono: mono('Geist Mono'), headingWeight: 600, personality: ['glass', 'clean', 'futuristic', 'calm', 'premium'], industries: ['app', 'wellness', 'tech', 'hardware'], overuse: 0.2, license: 'OFL', notes: 'A precise neutral family that lets translucent layers carry the look.' },
  { id: 'aurora-sora', name: 'Aurora', display: sans('Sora', [500, 600, 700]), body: sans('Manrope', [400, 500, 600]), mono: mono(), headingWeight: 600, personality: ['aurora', 'futuristic', 'dreamy', 'soft', 'tech'], industries: ['music', 'ai', 'space', 'wellness'], overuse: 0.15, license: 'OFL', notes: 'Soft geometric display for glowing, gradient-lit retro-futurism.' },
  { id: 'bento-figtree', name: 'Bento', display: sans('Figtree', [600, 700, 800]), body: sans('Figtree', [400, 500]), mono: mono(), headingWeight: 700, personality: ['bento', 'modern', 'crisp', 'friendly', 'product'], industries: ['saas', 'productivity', 'app', 'startup'], overuse: 0.2, license: 'OFL', notes: 'One friendly geometric family that holds up in many small tiles.' },
  { id: 'm3-flex', name: 'Material Expressive', display: sans('Roboto Flex', [500, 600, 700, 800]), body: sans('Roboto', [400, 500]), mono: mono(), headingWeight: 700, personality: ['material', 'expressive', 'android', 'playful', 'bold'], industries: ['app', 'android', 'consumer', 'utility'], overuse: 0.2, license: 'OFL', notes: 'Variable Roboto Flex for big, springy headings over standard Roboto.' },
  { id: 'magazine-caslon', name: 'Magazine', display: display('Libre Caslon Display', [400], 'serif'), body: sans('Libre Franklin', [400, 500, 600]), mono: mono(), headingWeight: 400, personality: ['magazine', 'editorial', 'classic', 'literary', 'refined'], industries: ['magazine', 'publishing', 'culture', 'architecture'], overuse: 0.15, license: 'OFL', notes: 'A display Caslon for cover lines and a Franklin for decks and captions.' },
  { id: 'dopamine-rubik', name: 'Dopamine', display: sans('Rubik', [700, 800, 900]), body: sans('Rubik', [400, 500]), mono: mono(), headingWeight: 800, personality: ['dopamine', 'colourful', 'joyful', 'bold', 'playful'], industries: ['consumer', 'food', 'fitness', 'events'], overuse: 0.2, license: 'OFL', notes: 'Chunky rounded-corner grotesk for saturated colour-block layouts.' },
  { id: 'tech-mono', name: 'Technical Mono', display: { ...mono('JetBrains Mono'), weights: [500, 700, 800], category: 'mono' }, body: sans('IBM Plex Sans', [400, 500]), mono: mono('JetBrains Mono'), headingWeight: 700, personality: ['technical', 'terminal', 'developer', 'precise', 'minimal'], industries: ['devtools', 'infra', 'security', 'api'], overuse: 0.2, license: 'OFL', notes: 'Monospaced headlines for tools that want to look like the terminal they live in.' },
];

export function googleFontsUrl(p: FontPairing): string {
  const fam = (r: FontRole) => `family=${encodeURIComponent(r.family).replace(/%20/g, '+')}:wght@${[...new Set(r.weights)].sort((a, b) => a - b).join(';')}`;
  const roles = [p.display, p.body, p.mono];
  const seen = new Set<string>();
  const merged: FontRole[] = [];
  for (const r of roles) {
    const existing = merged.find((m) => m.family === r.family);
    if (existing) {
      existing.weights = [...new Set([...existing.weights, ...r.weights])];
    } else if (!seen.has(r.family)) {
      seen.add(r.family);
      merged.push({ ...r, weights: [...r.weights] });
    }
  }
  return `https://fonts.googleapis.com/css2?${merged.map(fam).join('&')}&display=swap`;
}

export function fontStack(r: FontRole): string {
  return `"${r.family}", ${r.fallback}`;
}

export function selectFontPairing(personality: string[], industry?: string, avoidIds: string[] = []): { pairing: FontPairing; score: number; ranked: Array<{ id: string; score: number }> } {
  const tags = personality.map((t) => t.toLowerCase());
  const ranked = FONT_PAIRINGS.filter((p) => !avoidIds.includes(p.id)).map((p) => {
    let score = 0;
    for (const t of tags) if (p.personality.includes(t)) score += 2;
    if (industry && p.industries.includes(industry)) score += 2.5;
    score -= p.overuse * 1.2;
    return { pairing: p, score };
  });
  ranked.sort((a, b) => b.score - a.score);
  return { pairing: ranked[0].pairing, score: ranked[0].score, ranked: ranked.map((r) => ({ id: r.pairing.id, score: Number(r.score.toFixed(2)) })) };
}

export function getFontPairing(id: string): FontPairing | undefined {
  return FONT_PAIRINGS.find((p) => p.id === id);
}

export type TypeContext = 'product-ui' | 'marketing' | 'editorial' | 'display' | 'document';

export interface TypeStep {
  name: string;
  minPx: number;
  maxPx: number;
  css: string; // clamp() or px
  lineHeight: number;
  letterSpacing: string;
  weight: number;
}

export interface TypeSystem {
  pairing: FontPairing;
  context: TypeContext;
  ratioMobile: number;
  ratioDesktop: number;
  basePx: { mobile: number; desktop: number };
  measure: string;
  steps: TypeStep[];
  fontsUrl: string;
  stacks: { display: string; body: string; mono: string };
}

const CONTEXT_RATIOS: Record<TypeContext, { base: [number, number]; ratio: [number, number] }> = {
  // 16px minimum on small screens: avoids iOS input zoom and keeps dense UIs legible on phones.
  'product-ui': { base: [16, 16], ratio: [1.16, 1.2] },
  marketing: { base: [16, 18], ratio: [1.2, 1.28] },
  editorial: { base: [17, 19], ratio: [1.22, 1.333] },
  display: { base: [16, 18], ratio: [1.25, 1.414] },
  document: { base: [15, 16], ratio: [1.2, 1.25] },
};

const STEP_NAMES: Array<[string, number]> = [
  ['xs', -2], ['sm', -1], ['base', 0], ['lg', 1], ['xl', 2], ['2xl', 3], ['3xl', 4], ['4xl', 5], ['5xl', 6], ['6xl', 7],
];

function trackingFor(px: number, uppercase: boolean): string {
  if (uppercase) return px >= 40 ? '0.01em' : '0.04em';
  if (px >= 56) return '-0.03em';
  if (px >= 40) return '-0.022em';
  if (px >= 28) return '-0.015em';
  if (px >= 20) return '-0.006em';
  if (px <= 13) return '0.01em';
  return '0';
}

function leadingFor(px: number): number {
  if (px >= 56) return 1.02;
  if (px >= 40) return 1.08;
  if (px >= 28) return 1.15;
  if (px >= 20) return 1.3;
  if (px >= 16) return 1.6;
  return 1.5;
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;

export function buildTypeSystem(opts: {
  pairing: FontPairing;
  context?: TypeContext;
  minViewport?: number;
  maxViewport?: number;
}): TypeSystem {
  const context = opts.context ?? 'marketing';
  const cfg = CONTEXT_RATIOS[context];
  const [baseMin, baseMax] = cfg.base;
  const [ratioMin, ratioMax] = cfg.ratio;
  const vMin = opts.minViewport ?? 360;
  const vMax = opts.maxViewport ?? 1280;
  const uppercase = opts.pairing.displayCase === 'uppercase';

  const steps: TypeStep[] = STEP_NAMES.map(([name, n]) => {
    const minPx = baseMin * Math.pow(ratioMin, n);
    const maxPx = baseMax * Math.pow(ratioMax, n);
    const slope = (maxPx - minPx) / (vMax - vMin);
    const intercept = minPx - slope * vMin;
    const css =
      Math.abs(maxPx - minPx) < 0.5
        ? `${r4(maxPx / 16)}rem`
        : `clamp(${r4(minPx / 16)}rem, ${r4(intercept / 16)}rem + ${r4(slope * 100)}vw, ${r4(maxPx / 16)}rem)`;
    const isDisplay = n >= 3;
    return {
      name,
      minPx: Math.round(minPx * 10) / 10,
      maxPx: Math.round(maxPx * 10) / 10,
      css,
      lineHeight: leadingFor(maxPx),
      letterSpacing: trackingFor(maxPx, uppercase && isDisplay),
      weight: isDisplay ? opts.pairing.headingWeight : n >= 1 ? Math.min(600, Math.max(500, opts.pairing.headingWeight)) : 400,
    };
  });

  return {
    pairing: opts.pairing,
    context,
    ratioMobile: ratioMin,
    ratioDesktop: ratioMax,
    basePx: { mobile: baseMin, desktop: baseMax },
    measure: context === 'editorial' ? '68ch' : context === 'product-ui' ? '80ch' : '62ch',
    steps,
    fontsUrl: googleFontsUrl(opts.pairing),
    stacks: { display: fontStack(opts.pairing.display), body: fontStack(opts.pairing.body), mono: fontStack(opts.pairing.mono) },
  };
}

export function typeStep(ts: TypeSystem, name: string): TypeStep {
  return ts.steps.find((s) => s.name === name) ?? ts.steps[2];
}
