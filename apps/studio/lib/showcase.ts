/** Real briefs and the real pages DI's free models made from them, in one try. */
export const SHOWCASE = [
  {
    id: 'kiln', name: 'Kiln', url: 'kiln.studio', secs: 18.9, model: 'Free pool · Kilo Gateway', direction: 'Editorial warmth', world: 'Grain', palette: ['#F7F4EF', '#9A523C', '#FFF4F1', '#211F1C'], type: 'Fraunces + Inter',
    brief: 'Kiln, a pottery studio in Lisbon. Beginner wheel classes, open studio evenings, glaze nights. Warm and hands-on.',
  },
  {
    id: 'tidewell', name: 'Tidewell', url: 'tidewell.club', secs: 23.5, model: 'Free pool · Kilo Gateway', direction: 'Bold kinetic', world: 'Flow', palette: ['#080C0D', '#00758D', '#01242D', '#F3F6F6'], type: 'Bebas Neue + Inter',
    brief: 'Tidewell, a cold-water swimming club in Brighton. Sunrise swims, coaching for beginners, sauna after. Brisk and bold.',
  },
  {
    id: 'orbit', name: 'Orbit', url: 'orbit.ai', secs: 29.9, model: 'Qwen 3.8 · OVHcloud (free)', direction: 'Dark tech luxe', world: 'Aurora', palette: ['#0C0D12', '#4E56D3', '#1A1E3E', '#F4F5F9'], type: 'Space Grotesk + Inter',
    brief: 'Orbit, an AI analytics copilot for product teams. Ask questions in plain English, get charts from your warehouse. Dark, precise.',
  },
  {
    id: 'noma', name: 'Noma Coffee', url: 'noma.coffee', secs: 23.6, model: 'Free pool · Kilo Gateway', direction: 'Editorial warmth', world: 'Grain', palette: ['#F7F4EF', '#A44B26', '#FFF4F0', '#211F1C'], type: 'Fraunces + Inter',
    brief: 'Noma Coffee Roasters, a specialty roaster in Copenhagen. Single-origin subscriptions, a tasting bar, brewing classes. Nordic, editorial.',
  },
  {
    id: 'ledger', name: 'Ledger Lane', url: 'ledgerlane.co', secs: 30.3, model: 'ERNIE 5.5 Flash · Kilo (free)', direction: 'Swiss precision', world: 'Mesh', palette: ['#F7FAFF', '#2569B8', '#F1F7FF', '#1D1F22'], type: 'Inter Tight + Inter',
    brief: 'Ledger Lane, bookkeeping for freelance designers. Auto-categorised expenses, quarterly tax estimates, invoices that chase themselves.',
  },
];

/** Every finished piece on the landing page's design wall: real DI output, untouched. */
export type WallItem = { src: string; name: string; kind: 'Website' | 'Mobile' | 'App' | 'Social post' | 'Story' | 'Poster' | 'Deck'; w: number; h: number; href?: string };

export const WALL: WallItem[] = [
  ...SHOWCASE.map((s) => ({ src: `/showcase/${s.id}.webp`, name: s.name, kind: 'Website' as const, w: 1200, h: 750, href: `/showcase/${s.id}.html` })),
  ...SHOWCASE.map((s) => ({ src: `/showcase/${s.id}-mobile.webp`, name: s.name, kind: 'Mobile' as const, w: 390, h: 844, href: `/showcase/${s.id}.html` })),
  { src: '/showcase/formats/post-ledgerly-light.webp', name: 'Ledgerly', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/post-brewlab-green.webp', name: 'Brewlab', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/post-harbour-teal.webp', name: 'Harbour Lights', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/post-brewlab-cream.webp', name: 'Brewlab', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/post-harbour-lineup.webp', name: 'Harbour Lights', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/post-harbour-dark.webp', name: 'Harbour Lights', kind: 'Social post', w: 640, h: 800 },
  { src: '/showcase/formats/deck-brewlab-title.webp', name: 'Brewlab', kind: 'Deck', w: 1120, h: 630 },
  { src: '/showcase/formats/deck-ledgerly-title.webp', name: 'Ledgerly', kind: 'Deck', w: 1120, h: 630 },
  { src: '/showcase/formats/deck-harbour-title.webp', name: 'Harbour Lights', kind: 'Deck', w: 1120, h: 630 },
  { src: '/showcase/formats/deck-brewlab-problem.webp', name: 'Brewlab', kind: 'Deck', w: 1120, h: 630 },
  { src: '/showcase/gallery/dash-quant.webp', name: 'Quant', kind: 'App', w: 1200, h: 750 },
  { src: '/showcase/gallery/dash-fleet.webp', name: 'Volt Logistics', kind: 'App', w: 1200, h: 750 },
  { src: '/showcase/gallery/app-pulse.webp', name: 'Pulse', kind: 'App', w: 1200, h: 750 },
  { src: '/showcase/gallery/web-nova.webp', name: 'Nova', kind: 'Website', w: 1200, h: 750 },
  { src: '/showcase/gallery/post-atelier.webp', name: 'Atelier Nord', kind: 'Social post', w: 960, h: 1200 },
  { src: '/showcase/gallery/post-synthwave.webp', name: 'Synthwave Fest', kind: 'Social post', w: 960, h: 1200 },
  { src: '/showcase/gallery/post-mono.webp', name: 'Mono Studio', kind: 'Social post', w: 960, h: 1200 },
  { src: '/showcase/gallery/post-vault.webp', name: 'Vault', kind: 'Social post', w: 960, h: 1200 },
  { src: '/showcase/gallery/story-halo.webp', name: 'Halo', kind: 'Story', w: 675, h: 1200 },
  { src: '/showcase/gallery/story-stride.webp', name: 'Stride', kind: 'Story', w: 675, h: 1200 },
  { src: '/showcase/gallery/story-kinetic.webp', name: 'Kinetic', kind: 'Story', w: 675, h: 1200 },
  { src: '/showcase/gallery/poster-velocity.webp', name: 'Velocity', kind: 'Poster', w: 848, h: 1200 },
];

/** The gallery ring and spotlight grid: real DI output across every format, picked from real runs, untouched. */
export type GalleryItem = {
  src: string;
  name: string;
  kind: string;
  brief: string;
  w: number;
  h: number;
  /** Tile shape in the spotlight grid. */
  shape?: 'tall' | 'wide';
};

const g = (src: string, name: string, kind: string, brief: string, w: number, h: number, shape?: GalleryItem['shape']): GalleryItem => ({ src: `/showcase/gallery/${src}.webp`, name, kind, brief, w, h, shape });

const quant = g('dash-quant', 'Quant', 'Dashboard', 'Trading dashboard for Quant, a crypto portfolio tracker: total balance, 24h change, holdings, allocation, price chart. Dark, precise, futuristic.', 1200, 750, 'wide');
const halo = g('story-halo', 'Halo', 'Story', 'Instagram story for Halo, a space tourism company opening bookings for orbital flights. Earth from orbit at night, white type, quiet luxury.', 675, 1200, 'tall');
const atelier = g('post-atelier', 'Atelier Nord', 'Social post', 'Instagram post for Atelier Nord, a Copenhagen furniture studio, launching an oak lounge chair. Calm, warm, editorial photography.', 960, 1200, 'tall');
const nova = g('web-nova', 'Nova', 'Website', 'Landing page for Nova, a privacy-first AI browser. Hero, features, how it works, security, pricing, FAQ. Dark, futuristic, precise.', 1200, 750, 'wide');
const stride = g('story-stride', 'Stride', 'Story', 'Instagram story for Stride, a running shoe brand launching a carbon-plate racer. Speed, motion, bold type.', 675, 1200, 'tall');
const synth = g('post-synthwave', 'Synthwave Fest', 'Social post', 'Instagram post for Synthwave Fest Lisbon, a two-night electronic music festival. Line-up drop. Neon, loud, energetic.', 960, 1200, 'tall');
const kinetic = g('story-kinetic', 'Kinetic', 'Story', 'Instagram story for Kinetic, a streetwear label, announcing a midnight sneaker drop. Loud type, acid colours, motion.', 675, 1200, 'tall');
const mono = g('post-mono', 'Mono Studio', 'Social post', 'Instagram post for Mono Studio, a Seoul skincare brand, introducing a fragrance-free barrier serum. Soft, clean, calm.', 960, 1200, 'tall');
const fleet = g('dash-fleet', 'Volt Logistics', 'Dashboard', 'Fleet operations dashboard for Volt Logistics, an electric delivery fleet: vehicles on route, battery health, on-time rate, live route map, alerts. Mission control.', 1200, 750, 'wide');
const pulse = g('app-pulse', 'Pulse', 'App screen', 'Web app screen for Pulse, a team health and focus tracker: weekly focus time, meeting load, people with status, insights.', 1200, 750, 'wide');
const vault = g('post-vault', 'Vault', 'Social post', 'Instagram post for Vault, a self-custody crypto wallet, announcing passkey login. Dark, glassy, futuristic, confident.', 960, 1200, 'tall');
const velocity = g('poster-velocity', 'Velocity', 'Poster', 'Poster for Velocity, an electric hypercar unveiling at the Dubai Design District, 9 November. Sleek, high-performance.', 848, 1200, 'tall');
const ember = g('logo-ember', 'Ember', 'Logo concepts', 'Logo concepts for Ember, a small-batch hot sauce maker in Austin. Warm, handmade, a bit fiery.', 1200, 900, 'wide');

const site = (id: string) => {
  const s = SHOWCASE.find((x) => x.id === id)!;
  return { src: `/showcase/${s.id}.webp`, name: s.name, kind: 'Website', brief: s.brief, w: 1200, h: 750 };
};

/** The ring: formats alternate so neighbours never match. */
export const GALLERY: GalleryItem[] = [quant, halo, atelier, nova, stride, synth, fleet, ember, kinetic, site('orbit'), mono, velocity, pulse, vault, site('kiln')];

/** The spotlight grid, three rows of one wide piece and two tall ones, the wide piece moving across. */
export const SPOTLIGHT: GalleryItem[] = [quant, halo, atelier, stride, nova, synth, kinetic, mono, fleet];
