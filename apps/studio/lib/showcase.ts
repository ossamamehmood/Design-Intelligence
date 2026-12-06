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

/** Every finished piece on the landing page's design wall: real DI output, one try each, untouched. */
export type WallItem = { src: string; name: string; kind: 'Website' | 'Mobile' | 'Social post' | 'Deck'; w: number; h: number; href?: string };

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
];
