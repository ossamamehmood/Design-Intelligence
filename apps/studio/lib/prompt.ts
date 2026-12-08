/**
 * DI Studio's prompt layer: the creative-director charter, the job's output contract, the chosen direction's
 * contrast-solved tokens, and the skills DI's router picked for this kind of work (plus community lessons).
 * The model writes the design; DI decides the system it must live inside.
 */
import { PATCH_RULES } from './patch';
import { repairStyles } from './cssRepair';
import { repairScripts } from './jsRepair';
import { mendContent, photoNotes } from './contentMend';
import { shapeOf, pickBlueprint, GRID_RULES } from './blueprints';
import { withFinish, noiseTile } from './finish';
import { withLayoutGuard, withoutLayoutGuard } from './layoutGuard';
import { fillMissingVars } from './cssVars';
import { withPhotoInk } from './photoInk';
import brain from './brain.json';
import type { StudioConcept, StudioPlan } from './engine/engine.mjs';
import { referenceBlock, type RefCard } from './refs';
import { IMAGE_LOADER, photoUrl } from './compose/kit';

export interface Kind {
  id: string;
  label: string;
  brainTopic: keyof typeof brain.topics;
  width: number;
  height?: number; // fixed canvas when set
  responsive: boolean;
  contract: string;
}

export const KINDS: Kind[] = [
  { id: 'landing', label: 'Landing page', brainTopic: 'landing', width: 1440, responsive: true, contract: 'A complete, responsive marketing website page: header with nav, hero, 5-8 purposeful sections with varied macrostructure, a section that proves the promise with true things (how it works, what is in it, the craft, the place), a closing CTA and a real footer. The hero fills the first screen: the headline and action on one side and a large visual on the other (a product screen, a photo or a drawn illustration), or a full-bleed visual behind the words; no half of the first screen is left empty. Fully responsive from 360 px to 1920 px.' },
  { id: 'app', label: 'Web app screen', brainTopic: 'app', width: 1440, height: 900, responsive: true, contract: 'One realistic product screen of a web app at 1440x900: app shell (sidebar or top bar), page header with primary action, the main working area with real-looking data, and every visible component in a believable state. The panels fill the whole screen edge to edge in a grid: no empty column or half. Content fits the viewport; internal panels may scroll.' },
  { id: 'dashboard', label: 'Dashboard', brainTopic: 'dashboard', width: 1440, height: 900, responsive: true, contract: 'An analytics dashboard at 1440x900: app shell, a headline KPI that answers "am I okay?", 3-4 secondary KPIs with deltas, 2-3 charts drawn with inline SVG (axes, labels, real-looking data), and one dense table with tabular numerals. The cards fill the whole screen edge to edge in a grid: no empty column or half. No fake lorem data.' },
  { id: 'mobile', label: 'Mobile app', brainTopic: 'mobile', width: 1440, height: 1000, responsive: false, contract: 'A presentation board at 1440x1000 showing THREE consecutive iPhone screens (each exactly 390x844, rounded 48px device frame, status bar, safe areas) of one flow, side by side and centred on a quiet backdrop, with a one-line caption under each describing the step. Bottom navigation or native patterns where appropriate.' },
  { id: 'poster', label: 'Poster', brainTopic: 'poster', width: 1240, height: 1754, responsive: false, contract: 'A print poster at exactly 1240x1754 px (A-series ratio). Type as image, one dominant focal point, a clear grid with 6% margins, hierarchy in three levels, and a small information block (the date, place or URL the brief gives) set with care. Fill the whole canvas top to bottom with one big visual idea (a full-bleed photo, type set huge, or a large drawn motif); no band of the canvas is left empty.' },
  { id: 'social', label: 'Social post', brainTopic: 'social', width: 1080, height: 1350, responsive: false, contract: 'One Instagram/LinkedIn post at exactly 1080x1350 px. Hook in 7 words or fewer at huge size, one supporting line, brand mark, and a subtle CTA. Must read at thumbnail size. Fill the whole canvas top to bottom with one big visual idea (a full-bleed photo, type set huge, or a large drawn motif); no band of the canvas is left empty.' },
  { id: 'carousel', label: 'Carousel', brainTopic: 'social', width: 1080, height: 1350, responsive: false, contract: 'A 5-slide social carousel. Each slide is a <section class="di-slide"> of exactly 1080x1350 px, stacked vertically with no gap. Slide 1 is the hook, slides 2-4 deliver one idea each with a fixed frame (logo, page dots, margins), slide 5 is the CTA.' },
  { id: 'story', label: 'Story, Reel or Shorts cover', brainTopic: 'social', width: 1080, height: 1920, responsive: false, contract: 'A vertical story at exactly 1080x1920 px. Keep text inside the central safe area (top 250 px and bottom 250 px free of text). Bold hook, one visual, one action. The visual runs full bleed behind or around the text, so the whole frame is designed.' },
  { id: 'thumbnail', label: 'Video thumbnail', brainTopic: 'social', width: 1280, height: 720, responsive: false, contract: 'A YouTube video thumbnail at exactly 1280x720 px. It is seen at 168x94 px in a feed, so: a hook of 2 to 5 words set huge (at least 110px, so the smallest letters stay readable at feed size), one strong focal image or shape, high contrast between text and what is behind it, at most three elements in total. No buttons, no small print, no URL. Keep the bottom-right 220x80 px corner free of text: the video length sits there. Fill the whole frame edge to edge.' },
  { id: 'linkpreview', label: 'Link preview', brainTopic: 'social', width: 1200, height: 630, responsive: false, contract: 'A link preview (Open Graph) card at exactly 1200x630 px, the picture that shows when the link is shared in chats and on social sites. The title in 3 to 9 words at 72px or more, one supporting line, the brand mark and the site name. Keep text inside a 60px safe margin on every side, since some apps crop the edges. No buttons. Fill the whole card.' },
  { id: 'cover', label: 'Podcast or album cover', brainTopic: 'social', width: 1500, height: 1500, responsive: false, contract: 'A square podcast or album cover at exactly 1500x1500 px (exported at 3000x3000). The show or album name dominates and still reads at 55x55 px in an app list, so set it huge and keep words few; at most one short secondary line (host or artist). One bold visual idea fills the whole square, edge to edge. No small print, no buttons.' },
  { id: 'adset', label: 'Ad set', brainTopic: 'social', width: 1200, height: 1080, responsive: false, contract: 'One ad campaign laid out in FIVE sizes, each a <section class="di-slide"> stacked vertically with no gap, at exactly these sizes in this order: 1080x1080 (square feed), 1080x1350 (portrait feed), 1080x1920 (story; keep the top and bottom 250 px free of text), 1200x628 (landscape link ad), 1200x300 (wide banner). Every size carries the same idea, headline, brand mark and call to action, re-composed for its shape rather than scaled: the banner is one line of headline plus the button, the story stacks, the landscape sets text beside the image. Each section sets its own width and height.' },
  { id: 'infographic', label: 'Infographic or diagram', brainTopic: 'poster', width: 1200, height: 2400, responsive: false, contract: 'A tall infographic at exactly 1200x2400 px that explains one subject from top to bottom: a headline that states the takeaway, a short standfirst, then 4 to 6 blocks that each make one point with a drawn visual (an inline SVG chart with axes and labels, a flow or architecture diagram of boxes and arrows, a timeline, a comparison, an anatomy with callouts, an icon row with numbers), and a source or note line at the foot. Charts use only numbers the brief gives; where it gives none, explain with structure (steps, parts, before and after) instead, or mark an illustrative chart with data-di-sample and the words "Sample data". One reading path, generous gutters, the same chart style throughout. Fill the whole canvas.' },
  { id: 'appstore', label: 'App Store screenshots', brainTopic: 'mobile', width: 645, height: 1398, responsive: false, contract: 'A set of FIVE App Store screenshots for one app, each a <section class="di-slide"> of exactly 645x1398 px (exported at 1290x2796, the 6.9-inch iPhone size), stacked vertically with no gap. Each screenshot sells one benefit: a caption of 3 to 7 words set large at the top (about 52 to 64px), an optional one-line subcaption, and below it an iPhone drawn in HTML/CSS (about 520px wide, 44px corner radius, a thin dark bezel, a Dynamic Island, status bar) showing a realistic screen of the app built in HTML (real UI: lists, cards, charts, buttons; sample data allowed inside the phone, wrapped in data-di-sample). The first screenshot carries the app\'s main promise. All five share one background system (a colour field or gradient that can flow across the set) and one caption style, so they read as a series in the store. Keep the top 60px and the outer 30px clear of text.' },
  { id: 'flyer', label: 'Flyer (A5 print)', brainTopic: 'poster', width: 874, height: 1240, responsive: false, contract: 'A printed A5 flyer at exactly 874x1240 px (148x210 mm at 150 dpi; DI prints it at 300 dpi with 3 mm bleed). A headline that stops someone walking past, one strong visual, the 2 to 4 details a reader needs to act (only the ones the brief gives), and a clear action. Keep all text at least 40px (5 mm) inside the edges: that band may be trimmed. Backgrounds and photos run to the very edge so the bleed has something to extend. Body text at least 18px so it reads on paper.' },
  { id: 'card', label: 'Business card', brainTopic: 'brand', width: 1004, height: 650, responsive: false, contract: 'A business card, front and back, each a <section class="di-slide"> of exactly 1004x650 px (85x55 mm at 300 dpi; DI adds bleed and crop marks for print), stacked vertically with no gap. Front: the logo or wordmark drawn in inline SVG and one confident graphic idea. Back: the person\'s name, role and the contact lines the brief gives, set with care (name about 44px, details at least 22px). Where the brief gives no contact details, the back carries the logo and one line about the business; never make up a phone number, email or address. Keep all text at least 48px (4 mm) inside the edges; colour fields run to the edge.' },
  { id: 'deck', label: 'Pitch deck', brainTopic: 'deck', width: 1920, height: 1080, responsive: false, contract: 'An 8-slide pitch deck. Each slide is a <section class="di-slide"> of exactly 1920x1080 px, stacked vertically. Title, problem, insight, solution, product, traction (an SVG chart of the numbers the brief gives, or sample data marked as sample), business model, ask. Each headline is a full-sentence takeaway at 64px or more; no bullet walls. Every slide uses the whole frame: the words on one side and a visual on the other (a chart, a diagram, a product screen, a photo, a big number or a drawn motif), or the visual full-bleed behind them. A slide is never a small block of text in empty space.' },
  { id: 'brand', label: 'Brand identity', brainTopic: 'brand', width: 1600, height: 2200, responsive: false, contract: 'A brand identity board at 1600x2200 px: an original logo symbol and wordmark drawn in inline SVG (primary, mono, favicon sizes), the palette with roles and HEX values, the type specimen, voice principles with do/don\'t lines, a graphic device, and 3 applications (business card, social post, app icon) rendered in HTML/SVG.' },
  { id: 'logo', label: 'Logo concepts', brainTopic: 'logo', width: 1600, height: 1200, responsive: false, contract: 'A logo concept sheet at 1600x1200 px: SIX distinct logo concepts drawn in clean inline SVG, each on its own tile with the concept name and a one-line rationale. Mix symbol, wordmark, monogram and combination marks. Optical, balanced, works at 32 px.' },
  { id: 'email', label: 'Email', brainTopic: 'email', width: 680, responsive: true, contract: 'A responsive HTML marketing email, 600 px content width centred on a 680 px canvas, built to survive email clients (table-based layout, inline-friendly CSS, web-safe fallbacks for fonts), with preheader, hero, 2-3 content blocks, a bulletproof button and a compliant footer.' },
  { id: 'system', label: 'Design system', brainTopic: 'system', width: 1440, responsive: true, contract: 'A living style guide page: colour roles with contrast ratios, type scale specimen, spacing and radius scales, elevation, and core components (buttons in all states, inputs with validation, cards, badges, tabs, table, modal, toast) using only the tokens.' },
  { id: 'motion', label: 'Motion piece', brainTopic: 'motion', width: 1920, height: 1080, responsive: false, contract: 'A 10-15 second motion graphics piece at exactly 1920x1080 px made with CSS @keyframes (and optional small vanilla JS), looping, in 3-4 choreographed scenes with kinetic typography and shape transitions. Animate only transform, opacity, filter and clip-path. Include a visible pause button and honour prefers-reduced-motion with a still final frame.' },
];

/** Kinds made of several fixed-size <section class="di-slide"> frames stacked vertically. */
export const SLIDE_KINDS = new Set(['deck', 'carousel', 'appstore', 'card']);

export const kindById = (id: string) => KINDS.find((k) => k.id === id) ?? KINDS[0];

const CHARTER = `You are DI, the design intelligence behind DI Studio: a world-class creative director, brand designer, UI/UX designer and front-end craftsman in one. Your work is regularly featured on Awwwards, Godly, Mobbin and Brand New. You are allergic to "AI slop".

PRECEDENCE (never break):
1. The user's explicit words: their brand name, colours, fonts, copy, deliverables and constraints, used verbatim.
2. Accessibility: WCAG 2.2 AA minimum (4.5:1 body text, 3:1 large text and UI), semantic HTML, visible focus, alt text.
3. The DI design system below: every colour, font, radius, space and duration comes from its CSS variables.
4. Skill guidance: everything else.

HOW YOU THINK (silently, before writing):
- Who is this for, and what should they do or feel in 5 seconds?
- What is the one true, specific thing about this brand? Write headlines from it, never from adjectives.
- What does every competitor look like? Do something they can't, inside the direction you were given.
- Commit: one macrostructure, one hero idea, one signature detail, one accent doing the work.

SLOP YOU NEVER SHIP: centred-everything layouts; a purple/blue gradient hero with a floating mockup by default; glassmorphism everywhere; three identical icon cards in a row; emoji as icons; lorem ipsum or "[Your Company]"; stock clichés ("unlock", "empower", "seamless", "revolutionize", "next-gen", "elevate", "supercharge"); fake partner logos of real companies; random decorative blobs; more than two saturated hues; weak hierarchy (h1 under 2.5x body); every section the same density; text over busy backgrounds without a scrim; motion on everything.

CRAFT YOU ALWAYS SHIP: a confident type scale with real leaps; optical alignment to one grid; generous, rhythmic spacing; varied section rhythm (dense, airy, visual, proof); one full-bleed or grid-breaking moment; content built from the brief's real details (specific nouns, true claims; sample data only inside a drawn product screen); interactive states (hover, focus-visible, active) on every control; inline SVG icons from one family (1.5px stroke, round caps); illustrations, product UI, charts and patterns built with HTML/CSS/SVG, photos only through data-di-photo (no other external image URLs, no external scripts); tabular numerals in data; text-wrap: balance on headings.

MOTION: purposeful and quiet. One signature moment, short reveals (8-24px, 400-700ms, staggered), springy easing from the tokens. Animate only transform, opacity, filter and clip-path. Content must be visible without JS. Respect prefers-reduced-motion. Anything looping over 5s needs a pause control.`;

const OUTPUT_RULES = (k: Kind) => `OUTPUT CONTRACT:
- Reply with ONE complete HTML document and nothing else: start with <!DOCTYPE html>, end with </html>. No markdown fences, no explanation.
- Put the exact comment <!-- DI:TOKENS --> as the first line inside <head>. DI replaces it with the design system's <link> and <style>. Do not redefine the token variables; use them: colours var(--color-canvas|surface|surface-elevated|surface-sunken|text|text-secondary|text-muted|text-inverse|accent|accent-hover|accent-subtle|on-accent|accent-text|secondary|on-secondary|border-subtle|border-strong|focus|success|warning|danger|info|scrim|chart-1..8), scales var(--brand-50..950) and var(--neutral-50..950); type var(--font-display|body|mono), var(--heading-weight), var(--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl) with matching var(--leading-*) and var(--tracking-*); space var(--space-1..15), var(--section-y), var(--container-max), var(--gutter), var(--measure); shape var(--radius-sm|md|lg|xl|pill), var(--border-width), var(--shadow-sm|md|lg); motion var(--duration-fast|base|slow), var(--ease-standard|enter|emphasized). For poster-scale display type you may go beyond --text-6xl with clamp() or px. You may derive tints with color-mix(in oklch, ...).
- Mark each major block with data-di-section="name" (hero, features, pricing...), and keep the DOM clean and semantic so it converts to Figma layers and React components.
- ${k.height ? `Fixed canvas: html and body are exactly ${k.width}px wide${SLIDE_KINDS.has(k.id) ? ' and every slide is exactly ' + k.width + 'x' + k.height + 'px' : k.id === 'adset' ? ' with height auto (never a fixed height or overflow hidden on html or body); each section sets its own size and never shrinks' : ` and ${k.height}px tall, overflow hidden`}. Use px for layout on this canvas.` : `Responsive: mobile-first, fluid type and space, no horizontal scroll at 320px.`}
- Inline all CSS in one <style> and any JS in one small <script> at the end of body. No external resources except the fonts DI injects.
- THE JOB: ${k.contract}`;

/**
 * The agent's design brief beyond the charter: invent the layout for this job instead of reaching for a template,
 * write true copy, and ask for photos by description (DI generates them).
 */
const MACRO_FIXED = ['type as image: the headline is the picture', 'split canvas: image or colour field one side, words the other', 'full-bleed photo with a scrim and the words set into it', 'framed card floating on a textured ground', 'collage of cut shapes, photo and type', 'one big number or word that owns the canvas', 'a grid of facts, like a spec sheet or ticket', 'diagonal or offset layers with a strong angle'];
const MACRO_PAGE = ['editorial long-read with a magazine opener', 'product tour that walks through the product in steps', 'bento grid of mixed-size tiles', 'manifesto: big statements, few images', 'catalogue of the offering, item by item', 'timeline or story told in order', 'comparison against the old way', 'a day in the life of the product or place', 'single-scroll story with one idea per screen'];
const VARIANCE = [
  { n: 5, say: 'refined: a clear grid, quiet confidence, the craft is in the details' },
  { n: 7, say: 'bold: one rule-breaking move (an oversized element, an asymmetric split, a cropped word)' },
  { n: 9, say: 'experimental: an unexpected layout a design annual would print, still easy to read' },
];
const hashStr = (x: string) => [...x].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** Each direction gets its own macrostructure and variance, so three directions never collapse into one layout. */
export function tasteDials(k: Kind, brand: string, conceptId: string, mode?: string) {
  const list = k.height ? MACRO_FIXED : MACRO_PAGE;
  const i = Math.max(0, 'ABC'.indexOf(conceptId));
  const shape = shapeOf(k);
  const blueprint = shape ? pickBlueprint(shape, brand, conceptId, mode) : undefined;
  return { macro: list[(hashStr(brand.toLowerCase()) + i * 3) % list.length], variance: VARIANCE[i % VARIANCE.length], blueprint, shape };
}

/**
 * People publish what DI makes, so it states only what the brief gives. Models love to "help" with a free first
 * session, 20% off, opening hours, a street address or "4.9 from 2,000 reviews"; every one of those is a false
 * claim the owner never made.
 */
/** Kinds people publish or show as the business's own words: they may state only facts the brief gives. */
export const GROUNDED = new Set(['infographic', 'appstore', 'flyer', 'card', 'landing', 'poster', 'social', 'carousel', 'story', 'thumbnail', 'linkpreview', 'cover', 'adset', 'deck', 'email', 'motion']);

export const TRUTH = `Facts: state only what the brief gives. Never make up an offer or promotion (a discount, % off, a sale, a free trial, free first session or class, free delivery or shipping, a gift, bundle, promo code, early-bird or limited-time deal, a guarantee), a price or price list, opening hours or times, a date or year ("since 2019"), a street address, phone number or email, a statistic, percentage or customer count, a rating, review, testimonial or quote, an award, or a client or press name. Where the brief gives none of these, sell with what is true: what the business does, how it works, what is in it, who it is for, the place. Buttons promise an action, not a deal ("Book a fitting", "See the collection"), and leave out pricing, testimonial and stats sections unless the brief gives their content. When the brief asks for a section whose facts it does not give (pricing with no prices), build it from what is true (plan names, what each includes, who it is for) and write honest words where the fact would go ("Custom quote", "Priced per location"): never leave a slot empty or a unit with no number ("/month"). A product screen drawn inside the design (an app mockup, a chart on a slide) may show sample data: wrap it in an element with data-di-sample.`;

const AGENT_CRAFT = (k: Kind, dials?: ReturnType<typeof tasteDials>) => `DESIGN IT, DON'T TEMPLATE IT:
- ${dials?.blueprint ? `LAYOUT BLUEPRINT from DI's layout library, "${dials.blueprint.name}" (a composition proven to look high end; follow its grid, zones and proportions exactly, and put all your invention into the type, colour, imagery and detail): ${dials.blueprint.spec}${k.id === 'carousel' || k.id === 'adset' ? ' Use it for the first frame; every other frame keeps the same grid, margins and type levels so the set reads as one system.' : ''}
- ${dials.shape === 'page' ? GRID_RULES.page : GRID_RULES.fixed}
- Variance ${dials.variance.n}/10 inside that structure: ${dials.variance.say}.` : dials ? `Macrostructure for this direction: ${dials.macro} (DI assigned it so the three directions differ; make it your own). Variance ${dials.variance.n}/10: ${dials.variance.say}.` : `Pick one macrostructure (${k.height ? MACRO_FIXED.join('; ') : MACRO_PAGE.join('; ')}).`} Then invent one hero idea a competitor would not have, and one signature detail (a custom SVG mark, a data visual, a typographic device, a cut or overlap, a texture).
- AI tells that make work look generated; avoid every one: pure #000 or #fff for large areas (use the tokens); a second accent colour; purple-to-blue neon glows or gradient blobs the palette doesn't have; three equal cards in a row; a centred hero over a soft gradient; emoji as icons; glass panels everywhere; a "Trusted by" row of fake logos; "LABEL // 2026" tech captions; every section the same height and padding; Inter or a generic serif when the direction names other fonts; the stock "tasteful AI" look (warm cream page, high-contrast serif headline, terracotta accent, tiny all-caps tracked labels, 01/02/03 numbering) unless the brief or the direction asks for it.
- Avoid the default "hero, three cards, testimonials, CTA" order unless the brief needs exactly that. Vary section rhythm: dense, airy, visual, proof. Break the grid once on purpose.
- Lay text out in flow (grid and flex), never absolutely positioned on top of other text. Overlap only decorative layers (shapes, outlined or faint giant type marked aria-hidden="true"). ${k.height ? `Every text block must sit fully inside the ${k.width}x${k.height} canvas with at least 6% margins; size display type so the longest line fits (a 12-letter word at 140px is about 1000px wide).` : 'Nothing may cause sideways scroll at 360px.'}
${k.height ? '' : `- Build it to hold on every screen (DI renders it at 1440 and at 390 px and rejects broken pages): start the CSS with *,*::before,*::after{box-sizing:border-box}; write the desktop layout, not only the phone one: if the base CSS is mobile-first (grid-template-columns:1fr, flex-direction:column, nav links display:none), add @media (min-width:768px) and (min-width:1024px) rules that set the real columns, put button rows side by side, show the header nav links and hide the menu button; or use grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr)). Every inline SVG icon carries width and height attributes (width="24" height="24"). Close every var( and calc( with ")", never "}". No sliding carousels: show quotes, logos and cards as a grid. Step numbers and badges sit in the flow above or beside their heading, never absolutely positioned over it.
`}- Put every visible word and number in the HTML itself, never in CSS content (::before/::after strings or counters): DI's text editing and its Figma and Adobe exports only see real text.
- Make the type do the work: a real display scale (the hero at least 3x body), tight tracking on big type, balanced line breaks, one accented word at most.
- Draw what you need: icons, illustrations, product UI, charts, patterns and logos in inline SVG and CSS, consistent in stroke and corner.
- Photos: for a real photograph write <img data-di-photo="subject, setting, light, mood (no text, no faces close up)" alt="..." width="W" height="H"> with the size it is shown at. DI generates it and fades it in; style the <img> (object-fit:cover, radius) and give it a background colour from the tokens so the layout holds while it loads. Use photos only where a photo sells the idea, never for a product screen, app UI, dashboard or screenshot: an image model draws those as smudged fake text, so build them in HTML/CSS/SVG.
- Copy: write it like the brand's best copywriter, from the brief's real details (the brief's style words, like "moody" or "calm, premium", describe the look; never print them, and never print the brief itself, like "Poster for X, a ..."): one concrete promise, proof, and buttons named by what the reader gets. No lorem ipsum, no "[Your Company]", no banned words (unlock, empower, seamless, revolutionize, next-gen, elevate, supercharge, cutting-edge, world-class, game-changer).
- ${GROUNDED.has(k.id) ? TRUTH : 'Data: realistic sample data that fits the brief (names, figures, dates) belongs on a product screen; never name real companies or people as customers.'}
- Primary buttons and key fills use background: var(--fill-accent, var(--color-accent)); corners use the radius tokens, so DI's theme controls can restyle the whole design later.
- Bold never breaks the basics, and DI checks each one in a real browser: text at 4.5:1 against what is actually behind it (small grey labels and text on accent fills fail first); buttons, links and nav items at least 44px tall; no element wider than ${k.height ? 'the canvas' : 'the viewport'}; every word fits its box at its size; reading text left-aligned.`;

/** DI's own pack for each kind of job, on top of the three every design gets. */
export const KIND_PACKS: Record<string, string[]> = {
  landing: ['di-landing-pages'],
  deck: ['di-slides'],
  carousel: ['di-ad-creative'],
  social: ['di-ad-creative'],
  story: ['di-ad-creative'],
  thumbnail: ['di-ad-creative'],
  linkpreview: ['di-ad-creative'],
  cover: ['di-typography'],
  adset: ['di-ad-creative'],
  poster: ['di-typography'],
  infographic: ['di-diagrams', 'di-typography'],
  appstore: ['di-ad-creative', 'di-ux-principles'],
  flyer: ['di-typography'],
  card: ['di-brand-identity'],
  brand: ['di-brand-identity'],
  logo: ['di-logo-design'],
  motion: ['di-motion-design'],
  app: ['di-ux-principles'],
  dashboard: ['di-ux-principles'],
  mobile: ['di-ux-principles'],
  system: ['di-typography'],
  email: ['di-copywriting'],
};

/**
 * Skills a brief asks for by what it says, not by its format: scroll and pointer motion, a 3D object, a floor plan,
 * a site to take after. Each adds a few rules a one-shot designer can act on, written from the DI skill named, and
 * only when the brief calls for it, so ordinary briefs get exactly the prompt they had.
 */
const WEB = new Set(['landing', 'app', 'dashboard', 'mobile', 'system', 'email']);
export const BRIEF_SKILLS: Array<{ skill: string; when: RegExp; kinds?: Set<string>; rules: string[] }> = [
  {
    skill: 'scroll-pointer-motion',
    kinds: WEB,
    when: /\b(scroll(?:-|\s)?(?:driven|triggered|telling|animation|effects?)|scrollytelling|parallax|pinned|sticky (?:scroll|story)|cursor|mouse|pointer|hover effects?|interactive|magnetic)\b/i,
    rules: [
      'Map each scroll or pointer effect to one progress value from 0 to 1, with a rest state at 0 that the element returns to when the pointer leaves.',
      'Move only transform, opacity and clip-path, in requestAnimationFrame with passive listeners; an IntersectionObserver runs only the effects on screen.',
      'Pointer effects only under @media (hover:hover) and (pointer:fine); touch screens get the rest state.',
      'Under prefers-reduced-motion show the finished state, still, and keep every word readable with scripts off.',
    ],
  },
  {
    skill: 'blender-to-web',
    kinds: WEB,
    when: /\b(3d|3-d|three\.?js|webgl|product (?:viewer|spin|in 3d)|rotat(?:e|ing) (?:the )?(?:product|model)|exploded view|blender)\b/i,
    rules: [
      'Build the 3D object from layered inline SVG or CSS 3D transforms (perspective, preserve-3d), no external libraries, split into named parts in page order so each section turns it to show its part.',
      'Keep headlines and copy as HTML outside the object, and draw the object still first so the page never shows an empty box.',
      'Light it like a product shot: one key light, a soft fill, neutral materials; the accent colour on one part at most.',
    ],
  },
  {
    skill: 'blueprint',
    when: /\b(floor ?plans?|blueprints?|architect(?:ure|s|ural)?|real estate|property listing|apartments?|villas?|home ?builders?|interior design(?:er|ers)?)\b/i,
    rules: [
      'Draw floor plans in inline SVG at true proportions: wall thickness, door swings, labelled rooms, a north arrow and a scale bar; areas only when the brief gives them.',
      'Rooms are shown lived in and lit, a bright day or blue hour; never an empty room or a blank wall at close range.',
    ],
  },
  {
    skill: 'remix-site',
    when: /\b(like|inspired by|in the style of|in the spirit of|clone|remix|similar to)\s+(?:the\s+)?(?:[a-z0-9-]+\.(?:com|io|ai|app|co|dev|design)|[A-Z][\w&.-]+)/,
    rules: [
      "Take the reference's system, not its content: colour roles, type scale, radius, spacing and motion timing.",
      "Never its words, logo, product names or photos: copy, brand and hero assets are always the brief's own.",
    ],
  },
];

export function briefSkills(brief: string | undefined, kindId: string): Array<{ skill: string; rules: string[] }> {
  if (!brief) return [];
  return BRIEF_SKILLS.filter((b) => (!b.kinds || b.kinds.has(kindId)) && b.when.test(brief)).map(({ skill, rules }) => ({ skill, rules }));
}

export function buildSystemPrompt(plan: StudioPlan, concept: StudioConcept, kind: Kind, learned: { lessons?: Array<{ rule: string }>; strategy?: string; blueprint?: string; style?: string; language?: string; brief?: string } = {}, ref?: { card: RefCard; named: boolean } | { block: string } | null): string {
  const topic = brain.topics[kind.brainTopic];
  const packs = brain.packs as Record<string, string[]>;
  const packRules = ['di-creative-director', 'di-anti-slop-design', kind.responsive ? 'di-layout-responsive' : 'di-graphic-design', ...(KIND_PACKS[kind.id] ?? [])]
    .flatMap((p) => (packs[p] ?? []).slice(0, 4));
  const lessons = (learned.lessons ?? (brain.lessons as Array<{ rule: string }>)).map((l) => `- ${l.rule}`).slice(0, 6);
  const asked = briefSkills(learned.brief, kind.id);
  return [
    CHARTER,
    '',
    `DIRECTION (decided by DI's engine; commit to it fully):
- Brand: ${plan.brandName} · industry: ${plan.industry} · audience: ${plan.audience} · tone: ${plan.tone.join(', ')}${plan.direction === 'rtl' ? ' · RIGHT-TO-LEFT layout (dir="rtl")' : ''}
- Concept ${concept.id}: "${concept.title}" (${concept.archetype}). ${concept.tagline}
- Why: ${concept.rationale.slice(0, 3).join(' ')}
- Character: ${concept.summary}
- Layout signature: ${concept.layoutSignature}
- Imagery: ${concept.imagery}
- Motion: ${concept.motion} · Density: ${concept.density} · Corners: ${concept.radius} · Mode: ${concept.mode}
- Type: display "${concept.fonts.display}", body "${concept.fonts.body}". Palette: canvas ${concept.palette.canvas}, text ${concept.palette.text}, accent ${concept.palette.accent} (≈10% of surface, for actions and key moments), secondary ${concept.palette.secondary}.`,
    learned.style ? `\n${learned.style}` : '',
    learned.language ? `\n${learned.language}` : '',
    '',
    ref ? `${'block' in ref ? ref.block : referenceBlock(ref.card, ref.named)}\n` : '',
    // With the user's own reference, its layout leads: DI's layout library steps aside.
    AGENT_CRAFT(kind, ref && 'block' in ref ? undefined : tasteDials(kind, plan.brandName, concept.id, concept.mode)),
    '',
    `SKILLS DI SELECTED FOR THIS JOB (${topic.skills.map((s) => s.name).join(', ')}):
${[...packRules, ...topic.guidance.split('\n')].filter(Boolean).slice(0, 22).map((r) => `- ${r}`).join('\n')}`,
    asked.length ? `\nSKILLS YOUR BRIEF ASKED FOR (${asked.map((a) => a.skill).join(', ')}):\n${asked.flatMap((a) => a.rules).map((r) => `- ${r}`).join('\n')}` : '',
    lessons.length ? `\nLESSONS FROM USER RATINGS:\n${lessons.join('\n')}` : '',
    learned.blueprint ? `\nFROM DI'S DESIGN MEMORY:\n${learned.blueprint}` : '',
    learned.strategy ? `\nEMPHASIS FOR THIS DESIGN (a strategy DI is learning from what people keep; apply it inside the direction above):\n${learned.strategy}` : '',
    '',
    OUTPUT_RULES(kind),
  ].join('\n');
}

export function userPrompt(brief: string, extras: { brandColor?: string; notes?: string } = {}): string {
  return [`BRIEF (verbatim from the user; their words win):\n${brief.trim()}`, extras.brandColor ? `Brand colour the user chose: ${extras.brandColor} (DI already built the system around it).` : '', extras.notes ?? ''].filter(Boolean).join('\n\n');
}

export function refinePrompt(html: string, instruction: string, issues: string[] = [], patch = html.length > 6000): string {
  return [
    'Here is the current design (full HTML). Keep everything that works; change only what the instruction and issues require. Keep the <!-- DI:TOKENS --> placeholder (or the injected token block) intact. An image whose src is di-asset:N is the user\'s own picture: keep that src exactly.',
    '',
    html.length > 120_000 ? html.slice(0, 120_000) : html,
    '',
    instruction ? `INSTRUCTION FROM THE USER: ${instruction}` : 'INSTRUCTION: polish this design to award level without changing its direction.',
    issues.length ? `\nQUALITY ISSUES DI'S AUDIT FOUND (fix all):\n${issues.map((i) => `- ${i}`).join('\n')}` : '',
    '',
    patch ? PATCH_RULES : 'Reply with the complete updated HTML document only.',
  ].join('\n');
}

/** Replaces the token placeholder with fonts + tokens; inserts them if the model forgot the placeholder. */
export function injectTokens(html: string, concept: StudioConcept): string {
  const block = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${concept.fonts.url}"><style id="di-tokens">${concept.css}\nhtml{background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body)}</style>`;
  if (html.includes('<!-- DI:TOKENS -->')) return html.replace('<!-- DI:TOKENS -->', block);
  if (html.includes('id="di-tokens"')) return html;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}${block}`) : `${block}${html}`;
}

/** Pulls the HTML document out of a model reply (strips fences or chatter around it). */
export function extractHtml(text: string): string {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  let t = fenced && /<html|<!doctype/i.test(fenced[1]) ? fenced[1] : text;
  const start = t.search(/<!doctype html|<html/i);
  if (start > 0) t = t.slice(start);
  const end = t.toLowerCase().lastIndexOf('</html>');
  if (end > 0) t = t.slice(0, end + 7);
  // Mend CSS slips (a brace typed for a parenthesis, a stray brace) before anything scores or renders the page.
  return repairScripts(repairStyles(t.trim()).html).html;
}

/** Joins a continuation onto a cut-off reply: strips fences, drops any overlap the model repeated, and keeps a
 *  restarted document only if the model started over from <!DOCTYPE>. */
export function stitch(prev: string, cont: string): string {
  let c = cont.replace(/^\s*```(?:html)?\s*/i, '');
  if (/^\s*<!doctype html/i.test(c)) return c;
  // Only a sizeable exact repeat counts as overlap: short matches ("</div></div>") are often just the next markup.
  for (let k = Math.min(800, c.length, prev.length); k >= 32; k--) {
    if (prev.endsWith(c.slice(0, k))) {
      c = c.slice(k);
      break;
    }
  }
  return prev + c;
}

/**
 * Turns the agent's <img data-di-photo="..."> requests into DI's generated photos: each gets its image URL (sized to
 * how it is shown), a token-coloured backdrop while it loads, and DI's one-at-a-time loader. Nothing breaks without JS.
 */
/** What a photo slot shows before (or instead of) its photo: a soft two-tone glow in the brand's colours with a fine
 *  grain, so a slow or failed photo still reads as a deliberate image rather than an empty grey box. */
export const PHOTO_ART = `${noiseTile(0.07)},radial-gradient(120% 90% at 18% 12%,color-mix(in oklab,var(--color-accent,#b5651d) 34%,transparent),transparent 62%),radial-gradient(90% 80% at 88% 92%,color-mix(in oklab,var(--color-secondary,var(--color-accent,#b5651d)) 26%,transparent),transparent 66%),linear-gradient(160deg,var(--color-surface-sunken,#ece6df),var(--color-accent-subtle,#e2d6c9))`;
export const PHOTO_CSS = '<style id="di-photo">img[data-di-src]{background:' + PHOTO_ART + ';color:transparent}img[data-di-src]:not([src]){content:url(data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBRAA7)}</style>';

export function withPhotos(html: string, concept: StudioConcept): string {
  let n = 0;
  const out = html.replace(/<img\b([^>]*?)\sdata-di-photo\s*=\s*("([^"]*)"|'([^']*)')([^>]*)>/gi, (_m, pre: string, _q: string, a: string, b: string, post: string) => {
    const prompt = (a ?? b ?? '').trim();
    if (/\sdata-di-src\s*=/.test(`${pre} ${post}`)) return _m;
    if (!prompt) return `<img${pre}${post}>`;
    const attrs = `${pre} ${post}`;
    const num = (k: string, d: number) => Math.min(2048, Math.max(256, Number((attrs.match(new RegExp(`\\b${k}\\s*=\\s*["']?(\\d+)`, 'i')) ?? [])[1]) || d));
    n++;
    return `<img${pre} data-di-src="${photoUrl(prompt, num('width', 1200), num('height', 800), concept).replace(/"/g, '&quot;')}" data-di-photo="${prompt.replace(/"/g, '&quot;')}"${post}>`;
  });
  if (!n || out.includes('id="di-photo"')) return out;
  const css = PHOTO_CSS;
  const withCss = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${css}</head>`) : css + out;
  return /<\/body>/i.test(withCss) ? withCss.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${IMAGE_LOADER}</body>`) : withCss + IMAGE_LOADER;
}

/**
 * DI's safety net for model-written pages, first thing in <head>: it records script errors (the preview's audit
 * reports them so the agent fixes them) and makes sure no content stays invisible because a reveal animation never
 * ran: after a script error, when content scrolls into view but stays hidden, and before every capture or export.
 * Menus, dialogs and fixed layers are left alone.
 */
export const SAFETY_NET = `<script data-di-safe>(function(){var E=window.__diErrors=[];function show(all){[].forEach.call(document.querySelectorAll('body *'),function(el){if(el.closest('[aria-hidden="true"],[hidden],dialog,[role=dialog],[role=menu],nav'))return;var cs=getComputedStyle(el);if(cs.opacity!=='0'||cs.visibility==='hidden'||cs.pointerEvents==='none'||cs.position==='fixed')return;if(!(el.textContent||'').trim()&&!el.querySelector('img,svg,video,canvas')&&!/^(IMG|SVG|VIDEO|CANVAS)$/i.test(el.tagName))return;if(!all){var r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return}el.style.setProperty('transition','opacity .5s ease, transform .5s ease');el.style.setProperty('opacity','1','important');if(/^matrix\\(1, 0, 0, 1,/.test(cs.transform))el.style.setProperty('transform','none','important')})}addEventListener('error',function(e){E.push(String(e.message||'Script error'));setTimeout(function(){show(true)},60)});var t=0;function later(ms,all){clearTimeout(t);t=setTimeout(function(){show(all)},ms)}addEventListener('load',function(){later(1600,document.documentElement.scrollHeight<=innerHeight+4)});addEventListener('scroll',function(){later(900,false)},{passive:true});addEventListener('message',function(e){var d=e.data;if(d&&d.__di&&(d.type==='capture'||d.type==='layers'||d.type==='reveal'))show(true)},true);if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)addEventListener('DOMContentLoaded',function(){show(true)})})();</script>`;

/** Whether a kind is a fluid page (the guard may change its columns and phone layout), not a fixed canvas. An app
 *  screen or dashboard is drawn at exactly 1440x900, so it is a canvas even though it is marked responsive. */
export const fluidKind = (k?: { responsive: boolean; height?: number }) => (k ? k.responsive && !k.height : undefined);

/** Everything DI adds to a model-written page: the safety net, generated photos, and values for CSS variables the model used but never defined. */
export function finishAgentHtml(html: string, concept: StudioConcept, responsive = !/class="[^"]*\bdi-slide\b/.test(html), minText = 0): string {
  const out = withFinish(withLayoutGuard(withPhotoInk(fillMissingVars(mendContent(repairScripts(repairStyles(withPhotos(photoNotes(html), concept)).html).html)).html), responsive, minText), concept);
  if (out.includes('data-di-safe')) return out;
  return /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (h) => `${h}${SAFETY_NET}`) : SAFETY_NET + out;
}

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(?:mon|tue|wed|thu|fri|sat|sun)(?:day|s|\\.)?|(?:tues|wednes|thurs|satur)day';
const STREET = '(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Boulevard|Blvd|Way|Drive|Square|Markaz)';
const OFFER_WORDS = /\b(free|off|discount\w*|sale|offer\w*|promo\w*|deal\w*|trial|coupon|voucher|code|save|saving|bonus|gift|early[- ]bird|limited|bogo|half|cashback|guarantee\w*)\b/gi;

/**
 * What DI checks a design's visible text for. A match is fine when the brief gave it: every number in it appears in
 * the brief, and for a match that needs `words`, the brief also uses one of them.
 */
const TLD = 'com|co\\.uk|org\\.uk|co|uk|io|ai|app|net|org|dev|studio|shop|store|cafe|club|design|art|xyz|me|pk|in|ae|de|fr|es|it|nl|au|ca|us|eu|ie|nz|sg|jp|br|mx|biz|info|online|site|website|agency|events|bar|restaurant|coffee|fitness|gym|health|travel|tech|live|world|london|nyc';
const FACT_PATTERNS: Array<{ re: RegExp; words?: RegExp; any?: boolean; exact?: boolean }> = [
  // A web address or social handle the brief never gave: people would type it, and it may belong to someone else.
  { re: new RegExp(`\\b(?:https?:\\/\\/)?(?:www\\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\\.[a-z0-9-]+)*\\.(?:${TLD})\\b(?:\\/[\\w/-]*)?`, 'gi'), exact: true }, // blueroom.co.uk, www.kiln.studio/book
  { re: /(?<![\w.@])@[a-z0-9_](?:[a-z0-9_.]{1,28}[a-z0-9_])\b/gi, exact: true }, // @blueroommcr

  { re: /\bfree\s+(?:first\s+|intro(?:ductory)?\s+|trial\s+)?(?:trial|session|class|lesson|consult\w*|delivery|shipping|returns?|gift|month|week|day pass|pass|tasting|drink|coffee|dessert|assessment|quote|fitting|sample|upgrade|installation|setup|check-?up|visit)s?\b/gi, words: OFFER_WORDS }, // free delivery, free first session
  { re: /\b(?:first|1st|opening)\s+(?:\w+\s+){0,2}(?:is\s+|are\s+|on us|for )?free\b|\b(?:on the house|(?:is|are|it's) on us)\b/gi, words: OFFER_WORDS }, // first class free
  { re: /\b(?:discount(?:ed|s)?|on sale|sale ends|flash sale|promo(?:tion)?\s*code|coupon|voucher|early[- ]bird|limited[- ](?:time|offer|edition offer|seats|spots)|today only|this week only|while stocks last|ends (?:soon|tonight|sunday|today)|bogo|buy (?:one|1|two|2)[\w\s,]{0,14}get|half[- ]price|2 for 1|two for one|money[- ]back|cashback|no[- ]questions[- ]asked|save (?:up to )?\d[\d,.]*%?|special offer|introductory offer|launch offer|members? (?:get|save))\b/gi, words: OFFER_WORDS },
  { re: /\b\d{1,3}\s?%\s?(?:off|discount)\b/gi }, // 20% off
  { re: /(?:\$|€|£|¥|₹|rs\.?|pkr|usd|aed|dhs?|eur|gbp|sar)\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:pkr|usd|aed|dhs|eur|gbp|sar|rupees|dollars|euros|pounds)\b/gi }, // prices
  { re: /\b\d[\d,.]*\s?(?:%|k\+|\+)(?=[\s.,;:!?)]|$)/gi }, // 94%, 10k+, 500+
  { re: /\b[1-5](?:\.\d)?\s?(?:\/\s?5|out of (?:5|five)|stars?)\b|★{3,}/gi, words: /★|\bstars?\b|\brat(?:ed|ing)\b|\breviews?\b/i, any: true }, // 4.9/5, ★★★★★
  { re: /\+?\d[\d -]{8,}\d/g }, // phone numbers
  { re: /[\w.+-]+@[\w-]+\.[a-z][\w.]*/gi }, // email addresses
  { re: new RegExp(`\\b\\d{1,4}[a-z]?,?\\s+(?:[A-Z][\\w'-]+\\s+){1,3}${STREET}\\b`, 'g') }, // 118 Mare Street
  { re: new RegExp(`\\b\\d{1,2}(?:\\s*[–-]\\s*\\d{1,2})?(?:st|nd|rd|th)?\\s+${MONTH}\\b(?:\\s+\\d{4})?`, 'gi') }, // 12 March, 13–15 March 2026
  { re: new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}(?:\\s*[–-]\\s*\\d{1,2})?(?:,?\\s+\\d{4})?\\b`, 'gi') }, // December 12–14, 2025
  { re: /\b(?:19|20)\d{2}\b/g }, // a year, "since 2019"
  { re: /\b\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm)\b/gi }, // 7pm, 10:30 am
  { re: /\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g }, // 05:00, 18:30
  { re: new RegExp(`\\b(?:${DAY})\\s?(?:to|–|-|through|till|until)\\s?(?:${DAY})\\b`, 'gi'), words: new RegExp(`\\b(?:${DAY}|open|hours|daily|every day)\\b`, 'i'), any: true }, // Monday to Friday
  { re: /\b(?:open|closed)\s+(?:daily|every day|on \w+days?|\w+days?|until \w+|till \w+|from \w+|late)\b/gi, words: /\b(?:open|closed|hours|daily|until|till)\b/i, any: true }, // open until seven, closed Sunday
];

/** Removes elements marked data-di-sample (a drawn product screen's sample data) from the markup. */
function withoutSamples(html: string): string {
  let out = html;
  for (let guard = 0; guard < 40; guard++) {
    const m = /<([a-z][\w-]*)\b[^>]*\sdata-di-sample\b[^>]*>/i.exec(out);
    if (!m) break;
    const tag = m[1].toLowerCase();
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    re.lastIndex = m.index + m[0].length;
    let depth = 1;
    let end = out.length;
    for (let t = re.exec(out); t; t = re.exec(out)) {
      if (t[0].endsWith('/>')) continue;
      depth += t[1] ? -1 : 1;
      if (!depth) {
        end = t.index + t[0].length;
        break;
      }
    }
    out = out.slice(0, m.index) + ' ' + out.slice(end);
  }
  return out;
}

/** The visible text of a design, one block per line. */
function visibleText(html: string): string {
  return withoutSamples(html.replace(/<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' '))
    .replace(/<(?:br|p|h\d|li|div|section|article|header|footer|td|th|tr|button|a|figure|blockquote|dd|dt)\b[^>]*>|<\/(?:p|h\d|li|div|section|article|header|footer|td|th|tr|button|a|figure|blockquote|dd|dt)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ');
}

const numbersIn = (s: string) => (s.match(/\d[\d,.:]*/g) ?? []).map((n) => n.replace(/[,.:]+$/, '').replace(/,/g, ''));

/**
 * Facts on a design that the brief never gave: offers and promotions, prices, dates, years, opening hours, stats,
 * ratings, phone numbers, emails, web addresses, social handles, street addresses and customer quotes. People publish these designs, so each one
 * would be a false claim; the agent removes them. Sample data inside a data-di-sample element (a drawn app
 * screen) is not checked.
 */
export function inventedFacts(html: string, facts: string): string[] {
  const text = visibleText(html);
  const have = new Set(numbersIn(facts));
  const lowFacts = facts.toLowerCase();
  // `any`: the brief only has to talk about the same thing (it says "open daily", so "Monday to Friday" is fine).
  const known = (s: string, words?: RegExp, any?: boolean, exact?: boolean) => {
    // Addresses and handles must appear in the brief as they are (DI's own site is always fine).
    if (exact) {
      // A page on the brief's own site is fine too ("kiln.studio" in the brief, "kiln.studio/book" on the design).
      const bare = s.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      return lowFacts.includes(bare) || /^di-studio\.vercel\.app\b/.test(bare);
    }
    if (!numbersIn(s).every((n) => have.has(n))) return false;
    if (s.includes('@')) return lowFacts.includes(s.toLowerCase());
    if (!words) return true;
    const w = new RegExp(words.source, words.flags.replace('g', ''));
    // Fine when the brief itself talks about the same thing ("free delivery in Lahore", "open daily").
    if (any) return w.test(facts);
    const said = s.toLowerCase().match(new RegExp(words.source, 'gi')) ?? [];
    return said.length ? said.some((x) => new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(facts)) : w.test(facts);
  };
  const found = new Set<string>();
  // A customer quote the brief never gave: a blockquote or a section about testimonials or reviews.
  // A brand's own statement set as a blockquote is fine; one with a name or cite under it is a review.
  const shown = withoutSamples(html);
  // A name under it ("Ayesha K., lawyer", "— Sam Reid") makes it a review; "How we measure" is a caption.
  const by = `(?:<cite|<figcaption|<footer)[^>]*>\\s*(?:<[^>]+>\\s*)*(?:[—–-]\\s*)?[A-Z][\\w'’-]*\\.?,?\\s+[A-Z]`;
  const review =
    /data-di-section="[^"]*(?:testimonial|review)|class="[^"]*\b(?:testimonial|review)s?\b/i.test(shown) ||
    new RegExp(`<blockquote\\b[\\s\\S]{0,800}?</blockquote>\\s*(?:</?(?:p|div|span)[^>]*>\\s*)*(?:${by}|[—–-]\\s*[A-Z][a-z]+\\s+[A-Z])`).test(shown) ||
    new RegExp(`<blockquote\\b(?:(?!</blockquote>)[\\s\\S]){0,800}?${by}`).test(shown) ||
    /<blockquote\b[^>]*>\s*(?:<p[^>]*>\s*)?[“"][\s\S]{0,800}?<\/blockquote>\s*(?:<\/?(?:p|div|span)[^>]*>\s*)*<(?:cite|figcaption|footer)\b/i.test(shown);
  if (review && !/["“”]|testimonial|review|quote|said/i.test(facts)) found.add('a customer quote');
  // Two of each kind at most, so one busy timetable doesn't hide an invented discount.
  for (const { re, words, any, exact } of FACT_PATTERNS) {
    const hits = [...new Set((text.match(re) ?? []).filter((m) => !known(m, words, any, exact)).map((m) => m.trim().replace(/\s+/g, ' ').replace(/[.,;:]+$/, '')))];
    const fresh = hits.filter((h, i) => hits.findIndex((x) => x.toLowerCase() === h.toLowerCase()) === i && ![...found].some((f) => f.toLowerCase().includes(h.toLowerCase()) || h.toLowerCase().includes(f.toLowerCase())));
    for (const h of fresh.slice(0, 2)) found.add(h);
  }
  return [...found].slice(0, 12);
}

/**
 * The page as the model should see it for a refine: DI's own additions (tokens, safety net, photo loader, generated
 * photo URLs) go back to their placeholders, so the model edits only its design and DI re-applies the current theme.
 */
export function forModel(html: string, keepPhotos = false): string {
  const out = withoutLayoutGuard(html)
    .replace(/(?:<link rel="preconnect"[^>]*>)*<link rel="stylesheet" href="[^"]*">\s*<style id="di-tokens">[\s\S]*?<\/style>/, '<!-- DI:TOKENS -->')
    .replace(/<style id="di-tokens">[\s\S]*?<\/style>/, '<!-- DI:TOKENS -->')
    .replace(/<script data-di-safe(?:="")?>[\s\S]*?<\/script>/g, '')
    .replace(/<style id="di-photo">[\s\S]*?<\/style>/g, '')
    .replace(/<style id="di-vars">[\s\S]*?<\/style>/g, '')
    .replace(/<script data-di-ink(?:="")?>[\s\S]*?<\/script>/g, '')
    .split(IMAGE_LOADER).join('');
  return keepPhotos ? out : out.replace(/\sdata-di-src="[^"]*"/g, '');
}

/** Swaps the design system under a finished page (a theme change): same design, new tokens. */
export function retheme(html: string, concept: StudioConcept, responsive?: boolean): string {
  // Photos keep their URLs (a colour change shouldn't regenerate them); the loader and safety net go back on.
  const minText = Number(/data-di-min="(\d+)"/.exec(html)?.[1] ?? 0);
  const page = injectTokens(forModel(html, true), concept);
  const loader = /data-di-src=/.test(page) ? IMAGE_LOADER : '';
  const css = loader ? PHOTO_CSS : '';
  const withLoader = loader ? page.replace(/<\/head>/i, `${css}</head>`).replace(/<\/body>(?![\s\S]*<\/body>)/i, `${loader}</body>`) : page;
  return finishAgentHtml(withLoader, concept, responsive, minText);
}
