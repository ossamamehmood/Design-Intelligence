/**
 * Brief Understanding: turns free-form client language into a structured DesignSpec.
 * Deterministic and offline. When an LLM is configured, ai/creative.ts refines this spec,
 * but the pipeline never depends on one.
 */

export type DeliverableKind =
  | 'brand-identity'
  | 'landing-page'
  | 'portfolio'
  | 'ecommerce'
  | 'dashboard'
  | 'mobile-app'
  | 'design-system'
  | 'social-campaign'
  | 'poster'
  | 'business-card'
  | 'presentation'
  | 'email'
  | 'motion'
  | 'generative-art';

export const ALL_DELIVERABLES: DeliverableKind[] = [
  'brand-identity', 'landing-page', 'portfolio', 'ecommerce', 'dashboard', 'mobile-app', 'design-system',
  'social-campaign', 'poster', 'business-card', 'presentation', 'email', 'motion', 'generative-art',
];

export interface DesignSpec {
  raw: string;
  brandName: string;
  nameGenerated: boolean;
  summary: string;
  industry: string;
  audience: string;
  tone: string[];
  deliverables: DeliverableKind[];
  platform: 'web' | 'mobile' | 'print' | 'social' | 'multi';
  colorHints: { hexes: string[]; words: string[] };
  fontHints: string[];
  mode?: 'light' | 'dark';
  contrastLevel: 'AA' | 'AAA';
  constraints: string[];
  keywords: string[];
  direction: 'ltr' | 'rtl';
  offering: string;
}

const DELIVERABLE_PATTERNS: Array<{ kind: DeliverableKind; re: RegExp }> = [
  { kind: 'brand-identity', re: /\b(logo|logos|brand(ing)?|identity|brand ?book|guidelines|wordmark|visual identity|rebrand)\b/ },
  { kind: 'portfolio', re: /\bportfolio\b/ },
  { kind: 'ecommerce', re: /\b(e-?commerce|online (shop|store)|shopify|product page|storefront|checkout)\b/ },
  { kind: 'dashboard', re: /\b(dashboard|admin|analytics|back-?office|console|crm|internal tool|control panel)\b/ },
  { kind: 'mobile-app', re: /\b(mobile app|ios app|android app|app screens?|iphone|smartphone app|app ui)\b/ },
  { kind: 'design-system', re: /\b(design system|component library|ui kit|design tokens|style ?guide)\b/ },
  { kind: 'social-campaign', re: /\b(social|instagram|linkedin|tiktok|facebook|twitter|x posts?|carousel|campaign|posts)\b/ },
  { kind: 'poster', re: /\b(poster|flyer|print ad|billboard|leaflet)\b/ },
  { kind: 'business-card', re: /\b(business cards?|stationery|letterhead)\b/ },
  { kind: 'presentation', re: /\b(deck|presentation|slides?|pitch|keynote)\b/ },
  { kind: 'email', re: /\b(email|e-mail|newsletter template|edm)\b/ },
  { kind: 'motion', re: /\b(motion|animation|animated|lottie|micro-?interactions?|kinetic)\b/ },
  { kind: 'generative-art', re: /\b(generative|illustration|artwork|art piece|pattern|wallpaper)\b/ },
  { kind: 'landing-page', re: /\b(landing page|homepage|home page|website|web ?site|web page|site|microsite)\b/ },
];

const DEFAULT_TONE: Record<string, string[]> = {
  fintech: ['trustworthy', 'precise'], ai: ['technical', 'futuristic'], devtools: ['technical', 'developer'], logistics: ['efficient', 'professional'],
  saas: ['clean', 'precise'], health: ['calm', 'caring'], wellness: ['calm', 'natural'], education: ['friendly', 'clear'],
  ecommerce: ['friendly', 'creative'], fashion: ['elegant', 'refined'], beauty: ['elegant', 'natural'], food: ['warm', 'crafted'],
  hospitality: ['warm', 'elegant'], travel: ['calm', 'warm'], 'real-estate': ['refined', 'trustworthy'], architecture: ['minimal', 'editorial'],
  legal: ['trustworthy', 'professional'], nonprofit: ['warm', 'caring'], government: ['accessible', 'clear'], gaming: ['bold', 'energetic'],
  sport: ['bold', 'energetic'], music: ['bold', 'experimental'], media: ['editorial', 'bold'], agency: ['creative', 'bold'],
  automotive: ['bold', 'premium'], kids: ['playful', 'friendly'], events: ['bold', 'energetic'], sustainability: ['natural', 'warm'],
  craft: ['warm', 'crafted'],
};

const SPORT_RE = /\b(sport|sports|athlet\w*|football|soccer|basketball|running|gym|fitness|marathon|swim\w*|surf\w*|climb\w*|boulder\w*|cycl(ing|ists?)|bik(e|es|ing)|tennis|padel|golf|rowing|paddle\w*|kayak\w*|ski(ing)?|snowboard\w*|boxing|martial arts|jiu[- ]?jitsu|crossfit|triathlon|cold[- ]water|dive|diving|sailing)\b/;

const INDUSTRY_PATTERNS: Array<{ key: string; re: RegExp }> = [
  { key: 'fintech', re: /\b(fintech|neo-?bank|bank|banking|payments?|finance|financial|invest\w*|insurance|accounting|bookkeep\w*|tax(es)?|invoic\w*|payroll|expenses?|budget\w*|wealth|lending)\b/ },
  { key: 'ai', re: /\b(ai|artificial intelligence|machine learning|ml|llm|copilot|agentic)\b/ },
  { key: 'devtools', re: /\b(developers?|devtools?|api|sdk|cli|ci\/cd|ci|deploy\w*|open source|infrastructure|devops)\b/ },
  { key: 'logistics', re: /\b(logistics|dispatch|fleet|shipping|freight|supply chain|warehousing|warehouse (?:management|operations|software|robotics|inventory|staff)|delivery operations|courier)\b/ },
  { key: 'saas', re: /\b(saas|software|platform|b2b|workspace|productivity|startup|crm|(?:notes?|note-taking|meeting|scheduling|project management|task|team|time[- ]tracking|invoicing|hiring|analytics) (?:app|tool)|for (?:sales|product|support|marketing|remote|engineering) teams)\b/ },
  { key: 'health', re: /\b(health|medical|clinic|hospital|patient|doctor|dental|pharma|therapy|telehealth)\b/ },
  { key: 'wellness', re: /\b(wellness|yoga|meditation|mindful\w*|spa|retreat|sleep|fitness coach)\b/ },
  { key: 'education', re: /\b(education|school|university|course|learning|academy|students?|tutor\w*)\b/ },
  { key: 'ecommerce', re: /\b(shop|store|e-?commerce|retail|marketplace|dtc|d2c)\b/ },
  { key: 'fashion', re: /\b(fashion|apparel|clothing|streetwear|couture|garment)\b/ },
  { key: 'beauty', re: /\b(beauty|cosmetic\w*|skincare|makeup|salon|fragrance|perfume|nails?|manicure|pedicure|lash(es)?|brows?|barber\w*|hair ?(?:dresser|stylist|studio|care)|hairdress\w*)\b/ },
  { key: 'food', re: /\b(food|restaurant|cafe|coffee|bakery|bistro|kitchen|chef|recipe|bar|brewery|catering)\b/ },
  { key: 'hospitality', re: /\b(hotel|resort|hospitality|bnb|guesthouse|villa)\b/ },
  { key: 'travel', re: /\b(travel|tourism|airline|trip|voyage|tour|booking)\b/ },
  { key: 'real-estate', re: /\b(real estate|property|properties|realtor|apartments?|homes for sale|housing)\b/ },
  { key: 'architecture', re: /\b(architecture|architect|interior design|interiors|studio for spaces)\b/ },
  { key: 'legal', re: /\b(law firm|legal|lawyer|attorney|solicitor)\b/ },
  { key: 'nonprofit', re: /\b(nonprofit|non-profit|charity|ngo|foundation|donat\w*|volunteer)\b/ },
  { key: 'government', re: /\b(government|council|municipal|public service|civic|ministry)\b/ },
  { key: 'gaming', re: /\b(game|gaming|esports|studio games?|indie game)\b/ },
  { key: 'sport', re: SPORT_RE },
  { key: 'music', re: /\b(music|band|album|concert|festival|label|dj|podcast|jazz|blues|live music|night ?club|music venue|gig venue|techno|house music|drum (?:and|&|n) bass|rave|club night|dj set|record label|vinyl)\b/ },
  { key: 'media', re: /\b(media|news|magazine|journal|publication|publishing|newsletter)\b/ },
  { key: 'craft', re: /\b(pottery|potter|ceramic\w*|clay|kiln|woodwork\w*|carpent\w*|leather ?work\w*|weav\w*|knit\w*|textile\w*|crafts?|handmade|artisan\w*)\b/ },
  { key: 'agency', re: /\b(agency|studio|consultancy|creative studio|design studio)\b/ },
  { key: 'web3', re: /\b(crypto|web3|blockchain|defi|nft|token)\b/ },
  { key: 'automotive', re: /\b(automotive|car|cars|ev|electric vehicle|mobility)\b/ },
  { key: 'kids', re: /\b(kids?|children|toddler|toy\w*|parenting)\b/ },
  { key: 'events', re: /\b(events?|conference|summit|meetup|wedding|expo|party|parties|gala|night market|launch night|exhibition|fair)\b/ },
  { key: 'sustainability', re: /\b(sustainab\w*|climate|eco|green energy|solar|recycl\w*|carbon)\b/ },
];

const TONE_LEXICON: Array<{ tags: string[]; re: RegExp }> = [
  { tags: ['minimal', 'clean'], re: /\b(minimal\w*|clean(?!\s+(?:water|energy|air|power|beauty|eating|label|tech|fuel|cooking))|simple|uncluttered|stripped[- ]back)\b/ },
  { tags: ['bold'], re: /\b(bold|loud|striking|punchy|daring|statement)\b/ },
  { tags: ['playful', 'fun'], re: /\b(playful|fun|whimsical|quirky|cheerful|silly)\b/ },
  { tags: ['luxury', 'premium'], re: /\b(luxury|luxurious|premium|high-end|upscale|exclusive)\b/ },
  { tags: ['elegant', 'refined'], re: /\b(elegant|refined|sophisticated|graceful|polished)\b/ },
  { tags: ['warm'], re: /\b(warm|cozy|cosy|inviting|homely)\b/ },
  { tags: ['friendly', 'approachable'], re: /\b(friendly|approachable|welcoming|human|personable)\b/ },
  { tags: ['technical', 'precise'], re: /\b(technical|engineering|engineered|precise|precision|rigorous)\b/ },
  { tags: ['futuristic'], re: /\b(futuristic|sci-?fi|cutting[- ]edge|next[- ]gen|cyber)\b/ },
  { tags: ['trustworthy'], re: /\b(trust\w*|reliable|credible|secure|safe|dependable|professional|corporate)\b/ },
  { tags: ['calm', 'serene'], re: /\b(calm|serene|peaceful|soothing|tranquil|quiet)\b/ },
  { tags: ['energetic', 'dynamic'], re: /\b(energetic|dynamic|vibrant|lively|high[- ]energy|kinetic)\b/ },
  { tags: ['editorial', 'storytelling'], re: /\b(editorial|magazine|literary|storytelling|narrative)\b/ },
  { tags: ['retro', 'vintage'], re: /\b(retro|vintage|nostalgic|classic diner|70s|80s|90s)\b/ },
  { tags: ['brutalist', 'experimental'], re: /\b(brutalis[tm]|raw|experimental|edgy|anti-design|unconventional)\b/ },
  { tags: ['organic', 'crafted'], re: /\b(organic|natural|earthy|handmade|hand-?crafted|artisan\w*|tactile)\b/ },
  { tags: ['artsy', 'avant-garde'], re: /\b(arts?y|artistic|avant[- ]garde|gallery|conceptual)\b/ },
  { tags: ['accessible', 'inclusive'], re: /\b(accessib\w*|inclusive|wcag|a11y|low vision|elderly|seniors)\b/ },
  { tags: ['data'], re: /\b(data[- ]dense|data|metrics|kpis?|analytics|charts?)\b/ },
];

const GENERATED_NAMES: Record<string, string[]> = {
  fintech: ['Meridian', 'Ledgerline', 'Northvale'], ai: ['Vectorial', 'Synapse Lab', 'Quanta'], devtools: ['Forgepoint', 'Stackwise'],
  saas: ['Orbitly', 'Clearpath', 'Tandem'], health: ['Haven Health', 'Clarity Care'], wellness: ['Stillwater', 'Kindred'],
  education: ['Brightpath', 'Lumen Academy'], ecommerce: ['Common Goods', 'Parcel & Co'], fashion: ['Maison Vire', 'Atelier Nord'],
  beauty: ['Lumière', 'Petal & Pine'], food: ['Ember & Oak', 'Saltgrain'], hospitality: ['Casa Alba', 'The Linden'],
  travel: ['Wayfare', 'Northbound'], 'real-estate': ['Keystone Living', 'Arbor Estates'], architecture: ['Studio Plinth', 'Form & Field'],
  legal: ['Harrow & Vale'], nonprofit: ['Open Hands'], government: ['CivicOne'], gaming: ['Pixel Forge'], sport: ['Kinetic Club', 'Stride'],
  music: ['Low Tide Records'], media: ['The Margin'], agency: ['Studio Halcyon'], web3: ['Chainlight'], automotive: ['Voltway'],
  kids: ['Little Orbit'], events: ['Convene'], sustainability: ['Greenfold'], general: ['Northwind Studio', 'Halcyon'],
};

function titleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

function extractBrandName(text: string): string | undefined {
  const quoted = text.match(/["“”'‘’]([^"“”'‘’]{2,40})["“”'‘’]/);
  if (quoted) return quoted[1].trim();
  // A name is capitalised words, which may be joined by "&", "and", "of" and the like ("Loom & Thread", "House of Kin").
  const word = "[A-Z][\\w&'-]*(?:\\.\\w+)*"; // dots only inside a name ("Ledger.io"), never the sentence's full stop
  const join = `(?:\\s+(?:&|and|of|de|du|la|le|the|von|van)\\s+${word}|\\s+${word})`;
  const called = text.match(new RegExp(`\\b(?:called|named|brand(?:ed)? as|for)\\s+(${word}${join}{0,3})`));
  if (called) return called[1].trim();
  const leading = text.match(new RegExp(`^(${word}${join}{0,3})\\s*(?:[:—–-]|is\\b|,)`));
  if (leading) return leading[1].trim();
  // Scripts without capitals (Arabic, Chinese, Hindi...): a short opening name before a comma or colon.
  const uncased = text.match(/^([^\s,:،—–-][^,:،—–\n]{0,28}?)\s*[,:،—–]/u);
  if (uncased && !/[A-Za-z]/.test(uncased[1]) && uncased[1].trim().split(/\s+/).length <= 3) return uncased[1].trim();
  return undefined;
}

const PEOPLE = /\b(people|teams?|founders?|freelancers?|customers?|clients?|users?|famil(y|ies)|students?|developers?|designers?|engineers?|parents?|kids|children|women|men|professionals?|businesses|companies|owners?|travell?ers?|guests?|patients?|members?|fans?|creators?|artists?|shoppers?|buyers?|sellers?|agencies|startups?|enterprises?|clinicians?|doctors?|nurses?|teachers?|learners?|readers?|visitors?|diners?|locals|residents?|citizens?|seniors?|gamers?|athletes?|runners?|marketers?|managers?|operators?|dispatchers?|drivers?|investors?|researchers?|musicians?|photographers?|shops?|restaurants?|retailers?|brands?|nonprofits?|smbs?|sales|hr|finance teams?)\b/i;

function extractAudience(text: string): string {
  // Only accept a "for …" phrase when it names people/organisations ("for freelancers"), not objects ("art for the walls").
  for (const m of text.matchAll(/\b(?:for|targeting|aimed at|built for|designed for|audience(?: is| of)?:?)\s+([a-z][^.;,]{3,80})/gi)) {
    const phrase = m[1].trim().replace(/\s+(who|that|which)\b.*$/i, (x) => x);
    if (PEOPLE.test(phrase)) return phrase.split(/\s+(?:and|with|in|on|at)\s+(?:a|an|the)\b/i)[0].trim();
  }
  return 'general audience';
}

export function analyzeBrief(raw: string, overrides: Partial<DesignSpec> = {}): DesignSpec {
  const text = raw.trim();
  const lower = text.toLowerCase();

  const deliverables: DeliverableKind[] = [];
  for (const p of DELIVERABLE_PATTERNS) if (p.re.test(lower) && !deliverables.includes(p.kind)) deliverables.push(p.kind);
  // "landing page" also matches inside "portfolio site"/"store website"; keep the specific one only.
  if (deliverables.includes('landing-page') && (deliverables.includes('portfolio') || deliverables.includes('ecommerce'))) {
    deliverables.splice(deliverables.indexOf('landing-page'), 1);
  }
  if (deliverables.length === 0) {
    if (/\bapp\b/.test(lower)) deliverables.push('mobile-app');
    else if (/\b(company|brand|startup|business|shop|studio|restaurant|cafe)\b/.test(lower)) deliverables.push('brand-identity', 'landing-page');
    else deliverables.push('landing-page');
  }

  let industry = 'general';
  for (const p of INDUSTRY_PATTERNS) {
    if (p.re.test(lower)) {
      industry = p.key;
      break;
    }
  }
  // What the business IS beats what it is ABOUT: "a magazine about food" is media, not a restaurant. Look at the
  // head of the description ("Fieldnote — a slow-living magazine about…" / "Fieldnote is a quarterly journal…").
  const head = (lower.match(/(?:—|–|-|:|\bis)\s+(?:an?|the|our)\s+([^.,;]{0,60})/)?.[1] ?? lower.slice(0, 80)).split(/\b(?:about|for|on|covering|that|which|with)\b/)[0];
  if (/\b(magazine|journal|publication|newsletter|podcast|zine|blog|newspaper|publisher)\b/.test(head)) industry = 'media';
  // "A surf school" or "a swimming club" is sport first: the activity says more than the word school or club.
  if ((industry === 'education' || industry === 'general' || industry === 'music') && SPORT_RE.test(lower)) industry = 'sport';
  // A wedding photographer's "studio" is not an agency.
  if ((industry === 'agency' || industry === 'general') && /\b(wedding|bridal|elopement)/.test(lower)) industry = 'events';

  const tone: string[] = [];
  for (const t of TONE_LEXICON) if (t.re.test(lower)) for (const tag of t.tags) if (!tone.includes(tag)) tone.push(tag);

  const hexes = [...new Set((text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? []).map((h) => h.toUpperCase()))];
  const colorWords = (lower.match(/\b(navy|teal|emerald|lime|green|yellow|gold(?:en)?|orange|terracotta|red|crimson|pink|rose|magenta|purple|plum|violet|indigo|cyan|blue|brown|black|white|monochrome|beige|cream|sage|mint|coral)\b/g) ?? []).filter(
    (v, i, a) => a.indexOf(v) === i
  );
  const fontHints = [...(text.matchAll(/\b(?:font|typeface|typography)\s*(?:like|:|is|=)?\s*["“]?([A-Z][\w ]{2,30}?)["”]?(?=[,.;]|$)/g))].map((m) => m[1].trim());

  let mode: DesignSpec['mode'];
  if (/\b(dark mode|dark theme|dark ui|night mode|dark background|dark-first|all black)\b/.test(lower)) mode = 'dark';
  else if (/\b(light mode|light theme|bright|airy|white background)\b/.test(lower)) mode = 'light';

  const constraints: string[] = [];
  const aaa = /\b(wcag ?2\.?[12]? ?aaa|aaa contrast|aaa)\b/.test(lower) || /\b(low vision|elderly|seniors)\b/.test(lower);
  if (aaa) constraints.push('WCAG AAA contrast');
  else constraints.push('WCAG 2.2 AA');
  // Right-to-left only when the brief is written in an RTL script or asks for RTL copy. "A Persian restaurant" or
  // "Arabic coffee" written in English is still an English, left-to-right page.
  const rtlLang = '(?:arabic|hebrew|urdu|persian|farsi)';
  const rtlAsked =
    /\b(rtl|right[- ]to[- ]left)\b/.test(lower) ||
    new RegExp(`\\b(?:in|into|written in|copy in|language:?)\\s+${rtlLang}\\b`).test(lower) ||
    new RegExp(`\\b${rtlLang}[- ](?:language|copy|text|version|script|only)\\b`).test(lower);
  const rtlChars = (text.match(/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g) ?? []).length;
  const rtlScript = rtlChars > 0 && rtlChars >= 0.4 * (text.match(/\p{L}/gu) ?? []).length;
  if (rtlAsked || rtlScript) constraints.push('Right-to-left layout');
  if (/\b(print|cmyk|press)\b/.test(lower)) constraints.push('Print production (bleed, CMYK review)');
  if (/\b(fast|performance|lightweight|low bandwidth)\b/.test(lower)) constraints.push('Performance budget');

  let platform: DesignSpec['platform'] = 'web';
  const kinds = new Set(deliverables);
  if (kinds.size > 1) platform = 'multi';
  else if (kinds.has('mobile-app')) platform = 'mobile';
  else if (kinds.has('poster') || kinds.has('business-card')) platform = 'print';
  else if (kinds.has('social-campaign')) platform = 'social';

  const extracted = extractBrandName(text);
  const pool = GENERATED_NAMES[industry] ?? GENERATED_NAMES.general;
  const brandName = overrides.brandName ?? extracted ?? pool[Math.abs(hash(text)) % pool.length];

  const keywords = [...new Set(lower.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)))].slice(0, 24);
  const offering = (text.match(/\b(?:is an?|are an?|builds?|makes?|offers?|sells?|provides?)\s+([^.;]{6,90})/i)?.[1] ?? text.split(/[.!?]/)[0]).trim();

  const spec: DesignSpec = {
    raw: text,
    brandName: titleCase(brandName).replace(/(?<=\s)(And|Of|The|De|Du|La|Le|Von|Van)(?=\s)/g, (w) => w.toLowerCase()),
    nameGenerated: !overrides.brandName && !extracted,
    summary: text.length > 220 ? `${text.slice(0, 217)}…` : text,
    industry,
    audience: extractAudience(text),
    // No tone words in the brief: take the industry's usual register, so a gym does not default to a bank's look.
    tone: tone.length > 0 ? tone : /\b(wedding|bridal|elopement)/.test(lower) ? ['romantic', 'elegant'] : DEFAULT_TONE[industry] ?? ['clean', 'friendly'],
    deliverables,
    platform,
    colorHints: { hexes, words: colorWords },
    fontHints,
    mode,
    contrastLevel: aaa ? 'AAA' : 'AA',
    constraints,
    keywords,
    direction: constraints.includes('Right-to-left layout') ? 'rtl' : 'ltr',
    offering,
  };
  return { ...spec, ...overrides };
}

const STOP = new Set(['with', 'that', 'this', 'from', 'have', 'they', 'their', 'want', 'need', 'make', 'into', 'about', 'should', 'would', 'could', 'which', 'there', 'some', 'more', 'very', 'also', 'like', 'design', 'create', 'build']);

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}
