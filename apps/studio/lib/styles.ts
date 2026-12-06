/**
 * DI's style hierarchy: 6 families, 30 styles. A style is a named visual language a person can ask for ("bento",
 * "y2k", "art deco") or pick in the Studio. Each one carries its tokens, three ranked type pairings, what it is
 * made of (reference cards, in words), and the anti-patterns that make it look fake.
 *
 * A style never replaces DI's engine: it steers it. The engine still builds a contrast-checked system; the style
 * picks the archetype it starts from, the type, the light/dark mode and the rules the designer follows.
 */

export type StyleFamily = 'structured' | 'editorial' | 'expressive' | 'soft' | 'luxe' | 'nostalgic';

export interface DesignStyle {
  id: string;
  name: string;
  family: StyleFamily;
  /** The engine archetype this style starts from. */
  base: string;
  mode?: 'light' | 'dark';
  /** Three ranked type pairings (ids in the engine's type system): concept 1 gets the first, and so on. */
  pairings: [string, string, string];
  /** Words in a brief that ask for this style. */
  cues: RegExp;
  look: string;
  tokens: { radius: 'sharp' | 'soft' | 'round'; density: 'airy' | 'balanced' | 'dense'; texture: string };
  /** What the style is made of, as short reference cards. */
  refs: string[];
  do: string[];
  avoid: string[];
}

export const FAMILIES: Array<{ id: StyleFamily; name: string; blurb: string }> = [
  { id: 'structured', name: 'Structured', blurb: 'Grids, systems and clarity' },
  { id: 'editorial', name: 'Editorial', blurb: 'Type-led, like a good magazine' },
  { id: 'expressive', name: 'Expressive', blurb: 'Loud, raw and rule-breaking' },
  { id: 'soft', name: 'Soft', blurb: 'Friendly, rounded and warm' },
  { id: 'luxe', name: 'Luxe', blurb: 'Premium, dark and refined' },
  { id: 'nostalgic', name: 'Nostalgic', blurb: 'Past eras, made new' },
];

export const STYLES: DesignStyle[] = [
  // Structured
  {
    id: 'swiss', name: 'Swiss grid', family: 'structured', base: 'swiss-precision', pairings: ['swiss-inter', 'hanken-calm', 'plex-enterprise'],
    cues: /\bswiss\b|international typographic|\bmodernist\b/i,
    look: 'A strict modular grid, flush-left type, one strong accent and lots of disciplined white space.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'none, flat colour fields' },
    refs: ['1960s Swiss concert posters', 'transit wayfinding', 'museum catalogues'],
    do: ['Align every element to a visible column grid', 'Use one type family in two or three weights', 'Let a single red or blue accent carry the emphasis'],
    avoid: ['Centred everything', 'Drop shadows and gradients', 'More than one accent colour'],
  },
  {
    id: 'bento', name: 'Bento', family: 'structured', base: 'swiss-precision', pairings: ['bento-figtree', 'jakarta-product', 'outfit-clean'],
    cues: /\bbento\b|\btiles?\b.*\bgrid\b|\bfeature grid\b/i,
    look: 'Features packed into a tidy grid of rounded tiles of different sizes, each tile one idea with one visual.',
    tokens: { radius: 'round', density: 'balanced', texture: 'subtle tile fills and soft borders' },
    refs: ['Product launch keynote slides', 'Lunchbox compartments', 'Widget home screens'],
    do: ['Mix 1x1, 2x1 and 2x2 tiles in one grid', 'Give the biggest tile the main message', 'Keep gaps equal everywhere'],
    avoid: ['Every tile the same size', 'Tiles with only text and no visual', 'Uneven gutters'],
  },
  {
    id: 'data-dense', name: 'Data dense', family: 'structured', base: 'data-dense-pro', pairings: ['plex-enterprise', 'swiss-inter', 'tech-mono'],
    cues: /\bdata[- ]dense\b|\bmission control\b/i,
    look: 'Compact panels, tabular numbers and clear hierarchy so a lot of information reads at a glance.',
    tokens: { radius: 'sharp', density: 'dense', texture: 'hairline dividers' },
    refs: ['Trading desks', 'Air traffic control', 'Lab instruments'],
    do: ['Use tabular figures for every number', 'Group with hairlines, not boxes in boxes', 'Colour only for status'],
    avoid: ['Decorative illustration', 'Huge padding that hides data', 'Rainbow charts'],
  },
  {
    id: 'technical-mono', name: 'Technical mono', family: 'structured', base: 'dark-tech-luxe', mode: 'dark', pairings: ['tech-mono', 'grotesk-tech', 'plex-enterprise'],
    cues: /\bmono(space|spaced)?\b|\bterminal\b|\bcli\b|\bhacker\b/i,
    look: 'Monospaced headlines, code-like labels and a dark terminal canvas, precise and quiet.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'fine dot grid or scanlines' },
    refs: ['Terminal sessions', 'Engineering spec sheets', 'Circuit diagrams'],
    do: ['Set headings in a mono face', 'Use real-looking command snippets as visuals', 'Keep one bright accent like terminal green or amber'],
    avoid: ['Fake code that is gibberish', 'Neon everywhere', 'Rounded bubbly shapes'],
  },
  {
    id: 'civic-clear', name: 'Civic clear', family: 'structured', base: 'civic-accessible', mode: 'light', pairings: ['atkinson-accessible', 'plex-enterprise', 'hanken-calm'],
    cues: /\bgovernment\b|\bcivic\b|\bpublic service\b|\bcouncil\b/i,
    look: 'Plain, high-contrast and easy to scan, built for everyone including people with low vision.',
    tokens: { radius: 'soft', density: 'airy', texture: 'none' },
    refs: ['Public service websites', 'Road signs', 'Medicine leaflets'],
    do: ['Body text 18px or more', 'One action per screen, clearly labelled', 'AAA contrast for text'],
    avoid: ['Thin light-grey text', 'Text over busy images', 'Icon-only buttons'],
  },
  // Editorial
  {
    id: 'editorial', name: 'Warm editorial', family: 'editorial', base: 'editorial-warmth', pairings: ['fraunces-editorial', 'instrument-editorial', 'newsreader-news'],
    cues: /\beditorial\b|\bliterary\b/i,
    look: 'A big expressive serif, generous margins and warm paper tones, like a well-designed independent magazine.',
    tokens: { radius: 'soft', density: 'airy', texture: 'paper grain' },
    refs: ['Independent food magazines', 'Book jackets', 'Gallery wall labels'],
    do: ['Pair a display serif with a calm sans', 'Use pull quotes and captions', 'Let photography breathe'],
    avoid: ['Generic SaaS gradients', 'All-caps body text', 'Cramped margins'],
  },
  {
    id: 'magazine', name: 'Magazine grid', family: 'editorial', base: 'editorial-warmth', pairings: ['magazine-caslon', 'dm-serif-modern', 'newsreader-news'],
    cues: /\bmagazine\b|\bcover lines?\b|\bmasthead\b|\bpublication\b/i,
    look: 'A masthead, cover lines, a strong lead image and a multi-column text grid with clear decks and bylines.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'rules and column lines' },
    refs: ['Newsstand covers', 'Weekend supplements', 'Culture quarterlies'],
    do: ['Give the masthead real presence', 'Use numbered features and decks', 'Vary column widths for rhythm'],
    avoid: ['A single centred hero with a button', 'Stock icons', 'Equal-weight headlines'],
  },
  {
    id: 'gallery', name: 'Gallery avant-garde', family: 'editorial', base: 'gallery-avant', pairings: ['syne-art', 'instrument-editorial', 'schibsted-news'],
    cues: /\bgallery\b|\bavant[- ]garde\b|\bexhibition\b|\bart (fair|space)\b|\bcurat/i,
    look: 'Asymmetric layouts, oversized type and the artwork as the hero, with lots of considered empty space.',
    tokens: { radius: 'sharp', density: 'airy', texture: 'none, the work is the texture' },
    refs: ['Exhibition posters', 'Art book spreads', 'White cube rooms'],
    do: ['Break the grid on purpose, once', 'Use type as image', 'Keep UI chrome minimal'],
    avoid: ['Busy backgrounds', 'Many colours', 'Feature cards'],
  },
  {
    id: 'type-collage', name: 'Type collage', family: 'editorial', base: 'gallery-avant', pairings: ['collage-mix', 'syne-art', 'dm-serif-modern'],
    cues: /\bcollage\b|\bcut[- ]and[- ]paste\b|\bmixed type\b|\bscrapbook\b/i,
    look: 'Serifs and grotesks mixed at clashing sizes, layered with cut-out images and paper scraps.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'torn paper, tape, halftone' },
    refs: ['Fashion magazine collages', 'Mood boards', 'Exhibition flyers'],
    do: ['Mix two type families at very different sizes', 'Overlap image and type layers', 'Keep the copy short'],
    avoid: ['More than three fonts', 'Collage with no focal point', 'Illegible body text'],
  },
  {
    id: 'nordic', name: 'Nordic calm', family: 'editorial', base: 'nordic-calm', mode: 'light', pairings: ['hanken-calm', 'outfit-clean', 'manrope-modern'],
    cues: /\bnordic\b|\bscandi(navian)?\b|\bjapandi\b/i,
    look: 'Pale neutrals, soft daylight photography and quiet type with plenty of space.',
    tokens: { radius: 'soft', density: 'airy', texture: 'linen, light wood' },
    refs: ['Scandinavian furniture catalogues', 'Ceramics studios', 'Morning light'],
    do: ['Muted palette with one natural accent', 'Short sentences', 'Large calm images'],
    avoid: ['Saturated colours', 'Heavy shadows', 'Crowded sections'],
  },
  // Expressive
  {
    id: 'brutalist', name: 'Neo-brutalist', family: 'expressive', base: 'neo-brutalist', pairings: ['archivo-bold', 'grotesk-tech', 'anti-raw'],
    cues: /\bbrutalis[mt]\b|\bneo[- ]?brutal/i,
    look: 'Thick black borders, hard offset shadows, flat bright fills and chunky type.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'none, flat fills' },
    refs: ['Early web pages', 'Sticker sheets', 'Concrete architecture'],
    do: ['2-3px black outlines on cards and buttons', 'Hard shadows with no blur', 'Two or three loud flat colours'],
    avoid: ['Soft blurred shadows', 'Gradients', 'Thin delicate type'],
  },
  {
    id: 'kinetic', name: 'Bold kinetic', family: 'expressive', base: 'bold-sport', pairings: ['bebas-impact', 'archivo-bold', 'unbounded-future'],
    cues: /\bkinetic\b|\bhigh[- ]energy\b/i,
    look: 'Huge condensed type, diagonal motion, tight crops and one electric accent.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'motion blur, speed lines' },
    refs: ['Sports campaign billboards', 'Race day posters', 'Sneaker drops'],
    do: ['Make the headline fill the width', 'Crop people in motion tightly', 'Use one diagonal'],
    avoid: ['Small timid headlines', 'Static centred photos', 'Pastel palettes'],
  },
  {
    id: 'dopamine', name: 'Dopamine colour', family: 'expressive', base: 'playful-pop', mode: 'light', pairings: ['dopamine-rubik', 'bricolage-playful', 'unbounded-future'],
    cues: /\bdopamine\b|\bcolou?r[- ]block/i,
    look: 'Saturated colour blocks, chunky rounded type and big simple shapes that feel joyful.',
    tokens: { radius: 'round', density: 'balanced', texture: 'flat colour blocks' },
    refs: ['Candy packaging', 'Kids museum signage', 'Summer festival merch'],
    do: ['Three or four saturated colours that each own a block', 'Big rounded shapes', 'Short punchy copy'],
    avoid: ['Text on clashing colours with low contrast', 'Muddy mid-tones', 'Thin type'],
  },
  {
    id: 'punk', name: 'Punk', family: 'expressive', base: 'neo-brutalist', pairings: ['punk-cutup', 'riso-zine', 'archivo-bold'],
    cues: /\bpunk\b|\bhardcore\b|\bdiy\b|\bphotocop/i,
    look: 'Photocopied black and white, ransom-note type, tape, safety pins and one shock colour.',
    tokens: { radius: 'sharp', density: 'dense', texture: 'photocopy noise, tape' },
    refs: ['Gig flyers stapled to poles', 'Cassette inlays', 'Hand-stencilled jackets'],
    do: ['High-contrast black and white with one shock colour', 'Tilted, overlapping type', 'Rough edges'],
    avoid: ['Clean SaaS layouts', 'Soft pastels', 'Perfect alignment everywhere'],
  },
  {
    id: 'anti-design', name: 'Anti-design', family: 'expressive', base: 'neo-brutalist', pairings: ['anti-raw', 'punk-cutup', 'syne-art'],
    cues: /\banti[- ]design\b|\bugly on purpose\b/i,
    look: 'Deliberately unpolished: default-looking links, clashing elements and raw HTML energy, but still readable.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'system UI, raw borders' },
    refs: ['Net art', 'Personal websites of the 1990s', 'Artist portfolios'],
    do: ['Break one convention clearly', 'Keep the reading order obvious', 'Use system-like UI as decoration'],
    avoid: ['Unreadable text', 'Random noise with no idea', 'Polished SaaS chrome'],
  },
  {
    id: 'zine', name: 'Zine and riso', family: 'expressive', base: 'neo-brutalist', mode: 'light', pairings: ['riso-zine', 'punk-cutup', 'bebas-impact'],
    cues: /\bzine\b|\briso(graph)?\b|\bprinted\b.*\bspot colou?r|\bfanzine\b/i,
    look: 'Two spot inks overprinting on off-white paper, grainy halftones and condensed poster type.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'riso grain, misregistration, halftone' },
    refs: ['Risograph prints', 'Small press zines', 'Community event posters'],
    do: ['Limit to two inks like fluorescent pink and blue', 'Multiply-blend overlapping shapes', 'Off-white paper canvas'],
    avoid: ['Full-colour photos', 'Glossy gradients', 'Pure white backgrounds'],
  },
  // Soft
  {
    id: 'organic', name: 'Soft organic', family: 'soft', base: 'soft-organic', mode: 'light', pairings: ['fraunces-editorial', 'nunito-soft', 'manrope-modern'],
    cues: /\borganic\b|\bbotanical\b/i,
    look: 'Earthy tones, blob shapes, soft light and natural textures.',
    tokens: { radius: 'round', density: 'airy', texture: 'paper, plaster, leaves' },
    refs: ['Plant shops', 'Ceramics', 'Spa brochures'],
    do: ['Warm muted palette', 'Organic curved shapes', 'Natural photography'],
    avoid: ['Neon', 'Hard black borders', 'Tech iconography'],
  },
  {
    id: 'naive', name: 'Naive handmade', family: 'soft', base: 'soft-organic', mode: 'light', pairings: ['naive-hand', 'nunito-soft', 'bricolage-playful'],
    cues: /\bhand[- ]?drawn\b|\bnaive\b|\bdoodle|\bcrayon\b|\bsketch(y|ed)\b/i,
    look: 'Hand-drawn doodles, wobbly lines and friendly marker type, warm and human.',
    tokens: { radius: 'round', density: 'balanced', texture: 'pencil and marker strokes' },
    refs: ['Bakery chalkboards', 'Kids book illustration', 'Notebook margins'],
    do: ['Draw icons as simple SVG doodles', 'Use a marker-like display face for headings only', 'Warm paper canvas'],
    avoid: ['Script fonts for body text', 'Perfect geometric icons', 'Corporate stock photos'],
  },
  {
    id: 'clay', name: 'Claymorphism', family: 'soft', base: 'playful-pop', mode: 'light', pairings: ['clay-soft', 'nunito-soft', 'bricolage-playful'],
    cues: /\bclay(morphism)?\b|\bpuffy\b|\b3d (icons?|shapes?)\b|\binflated\b/i,
    look: 'Puffy, soft 3D shapes with inner highlights and gentle shadows on pastel backgrounds.',
    tokens: { radius: 'round', density: 'airy', texture: 'soft inner shadow and highlight' },
    refs: ['Toy packaging', 'Plasticine models', 'Friendly fintech apps'],
    do: ['Big radii and double shadows (inner light, outer soft)', 'Pastel canvas with one stronger accent', 'Rounded display type'],
    avoid: ['Hard edges', 'Dark heavy palettes', 'Thin hairline icons'],
  },
  {
    id: 'material', name: 'Material expressive', family: 'soft', base: 'playful-pop', pairings: ['m3-flex', 'jakarta-product', 'outfit-clean'],
    cues: /\bmaterial (you|3|design|expressive)\b|\bandroid\b/i,
    look: 'Tonal colour surfaces, shape-morphing containers, springy motion and big confident headings.',
    tokens: { radius: 'round', density: 'balanced', texture: 'tonal surfaces' },
    refs: ['Modern phone system UI', 'Wallpaper-based colour themes', 'Widgets'],
    do: ['Build colour from one seed in tonal steps', 'Mix pill, circle and squircle shapes', 'Large type with tight tracking'],
    avoid: ['Flat grey surfaces', 'Tiny type', 'Sharp corners'],
  },
  {
    id: 'playful', name: 'Playful pop', family: 'soft', base: 'playful-pop', pairings: ['bricolage-playful', 'unbounded-future', 'nunito-soft'],
    cues: /\bplayful pop\b|\bquirky\b|\bsticker\b/i,
    look: 'Bright friendly colours, bouncy shapes and type with personality.',
    tokens: { radius: 'round', density: 'balanced', texture: 'stickers, confetti shapes' },
    refs: ['Toy stores', 'Games', 'Snack brands'],
    do: ['Characterful display type', 'Playful shapes behind content', 'Short warm copy'],
    avoid: ['Corporate stiffness', 'Grey palettes', 'Dense text walls'],
  },
  // Luxe
  {
    id: 'quiet-luxury', name: 'Quiet luxury', family: 'luxe', base: 'quiet-luxury', pairings: ['cormorant-couture', 'playfair-luxury', 'instrument-editorial'],
    cues: /\bluxury\b|\bluxe\b|\bcouture\b/i,
    look: 'Fine serifs, restrained neutrals, wide letter-spacing and slow, generous space.',
    tokens: { radius: 'sharp', density: 'airy', texture: 'subtle grain' },
    refs: ['Fashion house lookbooks', 'Hotel stationery', 'Perfume ads'],
    do: ['Small caps labels with wide tracking', 'One hero image, large', 'Very few words'],
    avoid: ['Discount badges', 'Bright saturated accents', 'Busy grids'],
  },
  {
    id: 'dark-tech', name: 'Dark tech', family: 'luxe', base: 'dark-tech-luxe', mode: 'dark', pairings: ['grotesk-tech', 'swiss-inter', 'unbounded-future'],
    cues: /\bdark (mode|theme|tech)\b/i,
    look: 'Near-black canvas, crisp grotesk type, subtle glow and precise product visuals.',
    tokens: { radius: 'soft', density: 'balanced', texture: 'faint grid, light beams' },
    refs: ['Developer platform launches', 'Hardware product pages', 'Night city light'],
    do: ['One luminous accent', 'Real product UI as the hero', 'Thin borders on dark surfaces'],
    avoid: ['Purple-to-blue gradient blobs everywhere', 'Low-contrast grey text', 'Stock robots'],
  },
  {
    id: 'liquid-glass', name: 'Liquid glass', family: 'luxe', base: 'dark-tech-luxe', pairings: ['glass-geist', 'outfit-clean', 'swiss-inter'],
    cues: /\bglass(morphism)?\b|\bliquid glass\b|\btranslucen|\bfrosted\b/i,
    look: 'Translucent layered panels with blur, refraction-like highlights and vivid content behind them.',
    tokens: { radius: 'round', density: 'airy', texture: 'backdrop blur, specular edge' },
    refs: ['Modern OS control centres', 'Frosted shop windows', 'Water droplets'],
    do: ['Put colourful imagery behind the glass so the blur shows', 'Thin bright edge highlight on panels', 'Keep text on glass high-contrast'],
    avoid: ['Glass on a flat white background', 'Text with weak contrast over blur', 'Too many stacked layers'],
  },
  {
    id: 'aurora', name: 'Aurora', family: 'luxe', base: 'dark-tech-luxe', mode: 'dark', pairings: ['aurora-sora', 'grotesk-tech', 'manrope-modern'],
    cues: /\baurora\b|\bnorthern lights\b|\bgradient glow\b|\bdreamy\b|\bethereal\b/i,
    look: 'Soft glowing colour fields drifting across a dark sky, with clean geometric type floating above.',
    tokens: { radius: 'round', density: 'airy', texture: 'blurred colour glow, fine noise' },
    refs: ['Northern lights photography', 'Planetarium shows', 'Ambient album covers'],
    do: ['Two or three hues blended into a slow glow', 'Fine noise over gradients to stop banding', 'Keep type white and calm'],
    avoid: ['Hard-edged gradient stripes', 'Glow behind every element', 'Busy layouts'],
  },
  {
    id: 'art-deco', name: 'Art deco', family: 'luxe', base: 'quiet-luxury', mode: 'dark', pairings: ['deco-gala', 'playfair-luxury', 'josefin-retro'],
    cues: /\bart deco\b|\bdeco\b|\bgatsby\b|\b1920s\b|\broaring twenties\b/i,
    look: 'Gold on black, symmetric fan and sunburst motifs, stepped frames and tall geometric type.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'gold line ornament, sunbursts' },
    refs: ['1920s hotel lobbies', 'Cinema facades', 'Cocktail menus'],
    do: ['Strict symmetry', 'Thin gold rules and stepped frames', 'Geometric display caps'],
    avoid: ['Gold gradients that look plastic', 'Asymmetric casual layouts', 'Rounded bubbly type'],
  },
  // Nostalgic
  {
    id: 'retro', name: 'Retro modern', family: 'nostalgic', base: 'retro-modern', pairings: ['josefin-retro', 'dm-serif-modern', 'archivo-bold'],
    cues: /\bretro\b|\bvintage\b|\bmid[- ]century\b|\b70s\b|\b1970s\b|\bseventies\b/i,
    look: 'Warm faded colours, geometric type and simple shapes from mid-century print.',
    tokens: { radius: 'soft', density: 'balanced', texture: 'faded print, grain' },
    refs: ['Mid-century travel posters', 'Record sleeves', 'Old packaging'],
    do: ['A limited warm palette', 'Geometric shapes and stripes', 'Grain over flat colour'],
    avoid: ['Modern glossy UI', 'Neon', 'Sans-serif defaults'],
  },
  {
    id: 'retrowave', name: 'Retrowave', family: 'nostalgic', base: 'dark-tech-luxe', mode: 'dark', pairings: ['retrowave-chrome', 'unbounded-future', 'bebas-impact'],
    cues: /\bretrowave\b|\bsynth ?wave\b|\boutrun\b|\b80s\b|\b1980s\b|\bvaporwave\b|\bneon\b/i,
    look: 'Neon pink and cyan on deep purple, a sunset with scanlines, a perspective grid and chrome type.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'scanlines, glow, perspective grid' },
    refs: ['1980s arcade cabinets', 'VHS covers', 'Night drives'],
    do: ['Horizon grid and striped sun', 'Glow on the accent only', 'Wide uppercase display type'],
    avoid: ['Glow on body text', 'Pastel palettes', 'Flat corporate layouts'],
  },
  {
    id: 'y2k', name: 'Y2K acid', family: 'nostalgic', base: 'playful-pop', pairings: ['y2k-acid', 'unbounded-future', 'retrowave-chrome'],
    cues: /\by2k\b|\bacid\b|\bchrome\b|\b2000s\b|\bcyber\b/i,
    look: 'Chrome blobs, acid green and hot pink, bubbly extended type and early-2000s web sparkle.',
    tokens: { radius: 'round', density: 'balanced', texture: 'chrome, iridescence, sparkles' },
    refs: ['Early 2000s music videos', 'Flip phones', 'Club flyers'],
    do: ['One chrome or iridescent hero object', 'Acid accent against black or silver', 'Extended display type for short words'],
    avoid: ['Muted earthy palettes', 'Serious corporate grids', 'Long text in the display face'],
  },
  {
    id: 'future-medieval', name: 'Future medieval', family: 'nostalgic', base: 'gallery-avant', mode: 'dark', pairings: ['medieval-modern', 'cormorant-couture', 'syne-art'],
    cues: /\bmedieval\b|\bgothic\b|\bblackletter\b|\bfantasy\b|\bmead\b|\bknight/i,
    look: 'Blackletter names, heraldic marks and manuscript ornament set inside a clean modern layout.',
    tokens: { radius: 'sharp', density: 'balanced', texture: 'parchment, engraved lines' },
    refs: ['Illuminated manuscripts', 'Heraldry', 'Tattoo flash sheets'],
    do: ['Blackletter for the name only', 'Modern sans for everything people read', 'Ornament as thin line art'],
    avoid: ['Blackletter body text', 'Fake old paper everywhere', 'Clip-art swords'],
  },
];

const BY_ID = new Map(STYLES.map((s) => [s.id, s]));
export const styleById = (id?: string | null): DesignStyle | null => (id ? BY_ID.get(id) ?? null : null);

/** The style a brief asks for by name, if any. The style named most often wins; on a tie, the one named last
 *  (briefs tend to end with the look: "... Y2K, chrome, acid colours."). Generic mood words never route. */
export function pickStyle(brief: string): DesignStyle | null {
  let best: { s: DesignStyle; hits: number; at: number } | null = null;
  for (const s of STYLES) {
    const all = [...brief.matchAll(new RegExp(s.cues.source, 'gi'))];
    if (!all.length) continue;
    const hits = all.length;
    const at = all[all.length - 1].index ?? 0;
    if (!best || hits > best.hits || (hits === best.hits && at > best.at)) best = { s, hits, at };
  }
  return best?.s ?? null;
}

/** The STYLE block the designer follows, in the system prompt. */
export function styleBlock(s: DesignStyle): string {
  return [
    `STYLE: ${s.name} (${FAMILIES.find((f) => f.id === s.family)?.name}). ${s.look}`,
    `- Corners ${s.tokens.radius}, density ${s.tokens.density}, texture: ${s.tokens.texture}.`,
    `- Feels like: ${s.refs.join('; ')}.`,
    `- Do: ${s.do.join('; ')}.`,
    `- Avoid: ${s.avoid.join('; ')}.`,
    '- The style shapes the look; the brief still decides every word and fact.',
  ].join('\n');
}

/** For the Studio's picker. */
export const STYLE_CHOICES = FAMILIES.map((f) => ({ ...f, styles: STYLES.filter((s) => s.family === f.id).map(({ id, name, look }) => ({ id, name, look })) }));
