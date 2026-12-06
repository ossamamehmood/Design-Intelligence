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

/** Every finished piece in the landing page's featured work: real DI output, untouched. */
export type WallItem = {
  src: string;
  name: string;
  kind: 'Website' | 'Mobile' | 'App' | 'Social post' | 'Story' | 'Poster' | 'Deck' | 'Brand';
  w: number;
  h: number;
  /** A site that opens live. */
  href?: string;
  /** The brief it was made from, shown with the full-size view. */
  brief?: string;
};

const g = (src: string, name: string, kind: WallItem['kind'], w: number, h: number, brief: string): WallItem => ({ src: `/showcase/gallery/${src}.webp`, name, kind, w, h, brief });
const f = (src: string, name: string, kind: WallItem['kind'], w: number, h: number): WallItem => ({ src: `/showcase/formats/${src}.webp`, name, kind, w, h });

export const WALL: WallItem[] = [
  ...SHOWCASE.map((s) => ({ src: `/showcase/${s.id}.webp`, name: s.name, kind: 'Website' as const, w: 1200, h: 750, href: `/showcase/${s.id}.html`, brief: s.brief })),
  ...SHOWCASE.map((s) => ({ src: `/showcase/${s.id}-mobile.webp`, name: s.name, kind: 'Mobile' as const, w: 390, h: 844, href: `/showcase/${s.id}.html`, brief: s.brief })),
  f('post-ledgerly-light', 'Ledgerly', 'Social post', 640, 800),
  f('post-brewlab-green', 'Brewlab', 'Social post', 640, 800),
  f('post-harbour-teal', 'Harbour Lights', 'Social post', 640, 800),
  f('post-brewlab-cream', 'Brewlab', 'Social post', 640, 800),
  f('post-harbour-lineup', 'Harbour Lights', 'Social post', 640, 800),
  f('post-harbour-dark', 'Harbour Lights', 'Social post', 640, 800),
  f('deck-brewlab-title', 'Brewlab', 'Deck', 1120, 630),
  f('deck-ledgerly-title', 'Ledgerly', 'Deck', 1120, 630),
  f('deck-harbour-title', 'Harbour Lights', 'Deck', 1120, 630),
  f('deck-brewlab-problem', 'Brewlab', 'Deck', 1120, 630),
  g('dash-quant', 'Quant', 'App', 1200, 750, 'Trading dashboard for Quant, a crypto portfolio tracker: total balance, 24h change, holdings, allocation, price chart. Dark, precise, futuristic.'),
  g('dash-fleet', 'Volt Logistics', 'App', 1200, 750, 'Fleet operations dashboard for Volt Logistics, an electric delivery fleet: vehicles on route, battery health, on-time rate, live route map, alerts. Mission control.'),
  g('app-pulse', 'Pulse', 'App', 1200, 750, 'Web app screen for Pulse, a team health and focus tracker: weekly focus time, meeting load, people with status, insights.'),
  g('web-nova', 'Nova', 'Website', 1200, 750, 'Landing page for Nova, a privacy-first AI browser. Hero, features, how it works, security, pricing, FAQ. Dark, futuristic, precise.'),
  g('post-atelier', 'Atelier Nord', 'Social post', 960, 1200, 'Instagram post for Atelier Nord, a Copenhagen furniture studio, launching an oak lounge chair. Calm, warm, editorial photography.'),
  g('post-synthwave', 'Synthwave Fest', 'Social post', 960, 1200, 'Instagram post for Synthwave Fest Lisbon, a two-night electronic music festival. Line-up drop. Neon, loud, energetic.'),
  g('post-mono', 'Mono Studio', 'Social post', 960, 1200, 'Instagram post for Mono Studio, a Seoul skincare brand, introducing a fragrance-free barrier serum. Soft, clean, calm.'),
  g('post-vault', 'Vault', 'Social post', 960, 1200, 'Instagram post for Vault, a self-custody crypto wallet, announcing passkey login. Dark, glassy, futuristic, confident.'),
  g('story-halo', 'Halo', 'Story', 675, 1200, 'Instagram story for Halo, a space tourism company opening bookings for orbital flights. Earth from orbit at night, white type, quiet luxury.'),
  g('story-stride', 'Stride', 'Story', 675, 1200, 'Instagram story for Stride, a running shoe brand launching a carbon-plate racer. Speed, motion, bold type.'),
  g('story-kinetic', 'Kinetic', 'Story', 675, 1200, 'Instagram story for Kinetic, a streetwear label, announcing a midnight sneaker drop. Loud type, acid colours, motion.'),
  g('poster-velocity', 'Velocity', 'Poster', 848, 1200, 'Poster for Velocity, an electric hypercar unveiling at the Dubai Design District, 9 November. Sleek, high-performance.'),
  g('logo-ember', 'Ember', 'Brand', 1200, 900, 'Logo concepts for Ember, a small-batch hot sauce maker in Austin. Warm, handmade, a bit fiery.'),
];
