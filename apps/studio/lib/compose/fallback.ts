/**
 * DI Composer, part 2: complete content from the plan alone. Used as the instant first paint, as the default for
 * anything a model leaves out, and as the whole design when no free model answers. It is deliberately plain,
 * specific to the kind of business, and free of slop. Seven kinds of business each get their own words.
 */
import type { StudioPlan } from '../engine/engine.mjs';
import type { GraphicContent, LandingContent, SlidesContent, Visual } from './content';

export type Group = 'product' | 'software' | 'service' | 'event' | 'place' | 'cause' | 'learning';

// Read from the engine's industry and the brief itself (the industry list misses "neobank", "CI tool" and so on).
const GROUPS: Array<[Group, RegExp]> = [
  ['cause', /nonprofit|non-profit|charity|foundation|ngo\b|donat|volunteer|campaign for|relief/],
  ['service', /wedding|bridal|elopement/], // the engine files wedding planners under events; they sell a service, not tickets
  ['event', /(festival|conference|summit|concert|expo\b|meetup|hackathon|gala|tour dates|tickets?\b|events?\b|music festival)/],
  ['learning', /education|school|course|classes|academy|bootcamp|tutor|lessons|learn(ing)?\b|university|workshop/],
  ['software', /\b(ai|saas|app|software|platform|api|sdk|cli|ci\b|deploy|devtools?|developer tool|dashboard|analytics|fintech|neobank|bank(ing)?|payments?|crypto|web3|cyber|security tool|crm|erp|tool for (developers|teams))\b|fintech|saas/],
  ['place', /\b(gym|fitness|yoga|pilates|studio class|restaurant|bistro|bar\b|cafe|café|coffee shop|bakery shop|hotel|hostel|resort|spa\b|salon|barber|clinic|dentist|venue|climbing|museum|gallery space|coworking)/],
  ['service', /legal|law firm|lawyer|consult|agency|accountan|architect|interior|real.?estate|wedding|photograph|design studio|marketing|recruit|insurance|clinic|therapy|coach|planner|advis/],
  ['product', /food|coffee|roaster|tea\b|bakery|fashion|apparel|label|beauty|skincare|cosmetic|jewel|furniture|ecommerce|e-commerce|shop|store|brand|wine|beer|spirits|candle|ceramic|pets?\b|toys?|kids wear|streetwear|consumer/],
];

export function groupOf(industry: string, brief = ''): Group {
  const text = `${industry} ${brief}`.toLowerCase();
  for (const [g, re] of GROUPS) if (re.test(text)) return g;
  return 'service';
}

const PHOTO_SERVICE = /architect|interior|real.?estate|wedding|photograph|hotel|travel|hospitality/;

export function visualFor(industry: string, brief = ''): Visual {
  const g = groupOf(industry, brief);
  if (g === 'software') return 'ui';
  if (g === 'service') return PHOTO_SERVICE.test(`${industry} ${brief}`.toLowerCase()) ? 'photo' : 'type';
  return 'photo';
}

type Plan3 = { name: string; price: string; period: string; desc: string; features: string[]; cta: string; featured?: boolean };
interface Bank {
  nav: string[];
  navCta: string;
  eyebrow: string;
  headline: (b: string) => string;
  sub: string;
  cta: string;
  cta2: string;
  stats: Array<[string, string]>;
  features: Array<[string, string, string]>;
  featuresTitle: string;
  showcase: { title: string; body: string; bullets: string[]; shot: string };
  steps: Array<[string, string]>;
  stepsTitle: string;
  proofLabel: string;
  proof: string[];
  quotes: Array<[string, string, string]>; // quote, name, role
  pricing?: { title: string; intro: string; plans: Plan3[] };
  ctaTitle: (b: string) => string;
  ctaNote: string;
  footerCol: string;
  tagline: string;
  social: { eyebrow: string; headline: string; cta: string };
}

const BANK: Record<Group, Bank> = {
  product: {
    nav: ['Shop', 'Collections', 'Our story', 'Journal'],
    navCta: 'Shop now',
    eyebrow: 'Made with care',
    headline: () => 'Made in small batches, for people who notice',
    sub: 'Honest materials, careful hands and details you notice the first time and keep noticing after that.',
    cta: 'Shop the range',
    cta2: 'Our story',
    stats: [['4.9/5', 'from 2,300 reviews'], ['48h', 'dispatch'], ['30 days', 'easy returns']],
    features: [
      ['leaf', 'Sourced with intent', 'We buy directly from the people who grow and make our materials, and pay above market for the best of each season.'],
      ['spark', 'Finished by hand', 'Every piece is checked twice before it leaves the studio, so what arrives is exactly what you chose.'],
      ['truck', 'Fast, careful delivery', 'Orders placed before 2pm ship the same day in plastic-free packaging.'],
    ],
    featuresTitle: 'The details are the difference',
    showcase: { title: 'Made in small batches, on purpose', body: 'We could make more, faster. We would rather make it right, so every batch is planned, made and checked by the same small team.', bullets: ['Small, numbered batches', 'Checked twice before dispatch', 'Care notes in every parcel'], shot: 'close-up of hands at work' },
    steps: [['Choose', 'Browse the range or take the two-minute quiz.'], ['We make it', 'Prepared to order in small batches.'], ['Enjoy', 'Delivered within days, with care notes inside.']],
    stepsTitle: 'From our hands to yours',
    proofLabel: 'Stocked by',
    proof: ['Northwind Kitchen', 'Atelier Rowe', 'Harbor & Pine', 'Little Fern', 'Common Table'],
    quotes: [['The quality is consistent every single time, which is all I ever wanted.', 'Amira Khan', 'Customer since 2023'], ['You can tell it was made by people who care. Ordering again this week.', 'Daniel Ortiz', 'Verified buyer'], ['Arrived in two days, beautifully packed, and better than the photos.', 'Sara Lindqvist', 'Verified buyer']],
    pricing: { title: 'Choose how you want it', intro: 'No hidden fees. Change or cancel any time.', plans: [{ name: 'One-off', price: '$28', period: '', desc: 'Try it once, no commitment.', features: ['Single order', 'Standard delivery', 'Care notes'], cta: 'Buy once' }, { name: 'Subscription', price: '$24', period: '/month', desc: 'Our most loved way to buy.', features: ['Save 15%', 'Free delivery', 'Skip or pause any time', 'Members-only releases'], cta: 'Subscribe', featured: true }, { name: 'Gift', price: '$72', period: '/3 months', desc: 'A present that keeps arriving.', features: ['Gift message', 'Choose the start date', 'No auto-renew'], cta: 'Give a gift' }] },
    ctaTitle: () => 'Your first order ships today',
    ctaNote: 'Free returns within 30 days.',
    footerCol: 'Shop',
    tagline: 'Small batches, made with care.',
    social: { eyebrow: 'New in', headline: 'Fresh this week, gone by Sunday', cta: 'Shop the drop' },
  },
  software: {
    nav: ['Product', 'Solutions', 'Pricing', 'Docs'],
    navCta: 'Start free',
    eyebrow: 'Built for teams that ship',
    headline: (b) => `${b} turns busywork into decisions`,
    sub: 'One place to see what matters, act on it and keep everyone aligned, without another dashboard nobody opens.',
    cta: 'Start free',
    cta2: 'Book a demo',
    stats: [['12 min', 'average setup'], ['38%', 'less manual work'], ['99.98%', 'uptime']],
    features: [
      ['bolt', 'Live in minutes', 'Connect your tools and import history in one guided step. No engineers or migration project needed.'],
      ['chart', 'Answers, not charts', 'Plain-language summaries tell you what changed this week and why it matters.'],
      ['shield', 'Secure by default', 'SSO, audit logs and regional data residency come standard on every plan.'],
      ['users', 'Made for the whole team', 'Roles, comments and handoffs keep work moving without status meetings.'],
      ['layers', 'Fits your stack', '40+ integrations and an open API, so nothing gets stranded.'],
      ['clock', 'Hours back every week', 'Recurring reports and reminders run themselves.'],
    ],
    featuresTitle: 'Everything you need, nothing you will not use',
    showcase: { title: 'See the whole picture at a glance', body: 'Every number links back to the work behind it, so you can go from a question to the answer to the fix without switching tools.', bullets: ['Real-time sync across your tools', 'Alerts when something drifts', 'Exports for every report'], shot: 'product detail' },
    steps: [['Connect', 'Link your existing tools in a few clicks.'], ['Configure', 'Pick the goals and alerts that matter to you.'], ['Decide', 'Get a weekly brief and act on it in one place.']],
    stepsTitle: 'Up and running before lunch',
    proofLabel: 'Trusted by teams at',
    proof: ['Fieldline', 'Quantra', 'Halcyon Labs', 'Northstack', 'Brightwave'],
    quotes: [['We replaced three tools and a weekly status meeting in the first month.', 'Amira Khan', 'Head of operations, Fieldline'], ['Setup took twelve minutes. The first useful insight took fifteen.', 'Daniel Ortiz', 'Founder, Northstack'], ['It is the one tab the whole team keeps open.', 'Sara Lindqvist', 'Product lead, Quantra']],
    pricing: { title: 'Simple plans that grow with you', intro: 'Start free. Upgrade when the team does.', plans: [{ name: 'Starter', price: '$0', period: '/month', desc: 'For individuals trying it out.', features: ['Up to 3 projects', 'Weekly summary', 'Community support'], cta: 'Start free' }, { name: 'Team', price: '$24', period: '/seat/month', desc: 'For teams that run on it.', features: ['Unlimited projects', 'Live alerts', 'Integrations', 'Priority support'], cta: 'Start trial', featured: true }, { name: 'Scale', price: 'Custom', period: '', desc: 'For larger organisations.', features: ['SSO and audit logs', 'Data residency', 'Dedicated manager'], cta: 'Talk to sales' }] },
    ctaTitle: (b) => `Try ${b} free for 14 days`,
    ctaNote: 'No card needed. Cancel any time.',
    footerCol: 'Product',
    tagline: 'Software that gets out of the way.',
    social: { eyebrow: 'Announcing', headline: 'Less busywork. More decisions.', cta: 'Try it free' },
  },
  service: {
    nav: ['Services', 'Work', 'About', 'Contact'],
    navCta: 'Get in touch',
    eyebrow: 'Independent and senior-led',
    headline: () => 'Clear advice and careful work, start to finish',
    sub: 'A small, senior team that listens first, plans carefully and stays with you until the results show.',
    cta: 'Book a call',
    cta2: 'See our work',
    stats: [['15 yrs', 'of practice'], ['120+', 'clients served'], ['94%', 'come back']],
    features: [
      ['compass', 'Clear advice', 'We tell you what we would do in your position, with the trade-offs spelled out.'],
      ['users', 'One senior team', 'The people you meet are the people who do the work, start to finish.'],
      ['check', 'Measured outcomes', 'Every engagement starts with the numbers we will be judged on.'],
    ],
    featuresTitle: 'How we are different',
    showcase: { title: 'How we work with you', body: 'No hand-offs to juniors and no surprises on the invoice. You get a plan, a fixed price and a team that answers the phone.', bullets: ['A written plan before we start', 'Fixed, agreed fees', 'One point of contact throughout'], shot: 'team at work in a bright studio' },
    steps: [['Talk', 'A 30-minute call to understand where you are.'], ['Plan', 'A written proposal with scope, timeline and fixed price.'], ['Deliver', 'Weekly check-ins until the work is done and measured.']],
    stepsTitle: 'Three steps, no surprises',
    proofLabel: 'Trusted by',
    proof: ['Meridian Trust', 'Oakline Group', 'Civic Partners', 'Westmoor', 'Lumen Fund'],
    quotes: [['They told us what we needed to hear, not what we wanted to, and they were right.', 'Amira Khan', 'Director, Oakline Group'], ['Thoughtful, quick to respond and genuinely good at what they do.', 'Daniel Ortiz', 'Founder, Westmoor'], ['Fixed price, on time, and better than the brief.', 'Sara Lindqvist', 'Managing partner, Lumen Fund']],
    ctaTitle: () => 'Tell us where you are stuck',
    ctaNote: 'Replies within one working day.',
    footerCol: 'Services',
    tagline: 'Senior advice, honest work.',
    social: { eyebrow: 'Insight', headline: 'Do fewer things, and do them properly', cta: 'Read more' },
  },
  event: {
    nav: ['Lineup', 'Tickets', 'Venue', 'FAQ'],
    navCta: 'Get tickets',
    eyebrow: 'Tickets on sale now',
    headline: (b) => `${b} 2026: be in the room`,
    sub: 'Three days of the best people in the field, under one roof. Early-bird tickets are limited.',
    cta: 'Get tickets',
    cta2: 'See the lineup',
    stats: [['3 days', 'of programme'], ['40+', 'artists and speakers'], ['12k', 'people last year']],
    features: [
      ['music', 'A lineup worth the trip', 'Headliners you know and new names you will be talking about next year.'],
      ['map', 'Easy to get to', 'Ten minutes from the station, with shuttles every half hour and secure bike parking.'],
      ['cup', 'Food and drink done well', 'Local kitchens, proper coffee and water refill points across the site.'],
      ['heart', 'Safe and welcoming', 'Trained welfare teams, quiet spaces and step-free routes everywhere.'],
    ],
    featuresTitle: 'Everything you need for a great weekend',
    showcase: { title: 'The venue', body: 'Indoor stages, open-air spaces and room to breathe between them, all within a ten-minute walk.', bullets: ['Four stages', 'Step-free throughout', 'Cloakroom and lockers'], shot: 'crowd at an evening stage, warm lights' },
    steps: [['Pick a ticket', 'Day pass, weekend or VIP.'], ['Plan your trip', 'Travel and stay tips land in your inbox.'], ['Show up', 'Scan your ticket at the gate and go.']],
    stepsTitle: 'Getting there is the easy part',
    proofLabel: 'With support from',
    proof: ['Harbour Radio', 'Northline Rail', 'Common Ground', 'Kiln Records', 'City Arts Fund'],
    quotes: [['The best weekend of my year, every year. Book early.', 'Amira Khan', 'Came in 2025'], ['Brilliantly run. No queues, great sound, friendly staff.', 'Daniel Ortiz', 'Weekend ticket holder'], ['I came for the headliner and left with five new favourites.', 'Sara Lindqvist', 'First-timer']],
    pricing: { title: 'Choose your ticket', intro: 'Early-bird prices for a limited time.', plans: [{ name: 'Day pass', price: '$59', period: '', desc: 'One day, every stage.', features: ['Entry on one day', 'All stages', 'Free water refills'], cta: 'Buy day pass' }, { name: 'Weekend', price: '$129', period: '', desc: 'All three days. Best value.', features: ['Entry on all days', 'All stages', 'Re-entry', 'Free shuttle'], cta: 'Buy weekend', featured: true }, { name: 'VIP', price: '$249', period: '', desc: 'The best seat in the house.', features: ['Fast-track entry', 'VIP bar and viewing deck', 'Lockers included'], cta: 'Go VIP' }] },
    ctaTitle: () => 'Early-bird tickets are going fast',
    ctaNote: 'Early-bird prices end soon.',
    footerCol: 'Festival',
    tagline: 'See you there.',
    social: { eyebrow: 'Tickets on sale', headline: 'The lineup is here', cta: 'Get tickets' },
  },
  place: {
    nav: ['About', 'What we offer', 'Visit', 'Contact'],
    navCta: 'Book a visit',
    eyebrow: 'Open seven days',
    headline: () => 'Come in once. You will be back',
    sub: 'A friendly team, a space that feels good to be in, and the kind of care that makes a regular out of a first-timer.',
    cta: 'Book a visit',
    cta2: 'See what we offer',
    stats: [['4.9/5', 'from 1,200 reviews'], ['7 days', 'a week'], ['2 min', 'from the station']],
    features: [
      ['users', 'A team that knows your name', 'Experienced, friendly people who take the time to get it right for you.'],
      ['clock', 'Open early, open late', 'From 6am to 10pm every day, so it fits around your life.'],
      ['gift', 'Your first visit is on us', 'Come and see for yourself, with no sign-up and no pressure.'],
    ],
    featuresTitle: 'Why people keep coming back',
    showcase: { title: 'A space worth the visit', body: 'Light, calm and looked after every hour of the day. Everything is where you need it, and nothing is in the way.', bullets: ['Spotless, every day', 'Easy to book, easy to change', 'Step-free access'], shot: 'interior, morning light, inviting' },
    steps: [['Book', 'Pick a time online in under a minute.'], ['Visit', 'We will show you around and get you started.'], ['Come back', 'Join when you are ready, not before.']],
    stepsTitle: 'Your first visit, made easy',
    proofLabel: 'As featured in',
    proof: ['City Weekly', 'The Local Guide', 'Open House', 'Good Spaces', 'Northside Post'],
    quotes: [['The team made me feel at home from the first visit.', 'Amira Khan', 'Regular since 2024'], ['Spotless, friendly and always on time. Worth every penny.', 'Daniel Ortiz', 'Member'], ['My favourite part of the week, honestly.', 'Sara Lindqvist', 'Member']],
    pricing: { title: 'Simple, fair prices', intro: 'No joining fee. Pause or cancel any time.', plans: [{ name: 'Drop-in', price: '$18', period: '/visit', desc: 'Come when it suits you.', features: ['Single visit', 'No commitment', 'Book online'], cta: 'Book a visit' }, { name: 'Monthly', price: '$89', period: '/month', desc: 'Our most popular way to join.', features: ['Unlimited visits', 'Priority booking', 'Bring a friend free', 'Pause any time'], cta: 'Join monthly', featured: true }, { name: 'Annual', price: '$890', period: '/year', desc: 'Two months free.', features: ['Everything in Monthly', 'Two months free', 'Members events'], cta: 'Join for a year' }] },
    ctaTitle: () => 'Your first visit is on us',
    ctaNote: 'No sign-up needed for your first visit.',
    footerCol: 'Visit',
    tagline: 'Open seven days a week.',
    social: { eyebrow: 'Now open', headline: 'Your new favourite place', cta: 'Book a visit' },
  },
  cause: {
    nav: ['Our work', 'Impact', 'Stories', 'Get involved'],
    navCta: 'Donate',
    eyebrow: 'Registered charity',
    headline: () => 'Practical help, measured and reported',
    sub: 'We work with local partners on projects that last, and we show you exactly where every gift goes.',
    cta: 'Donate now',
    cta2: 'See our impact',
    stats: [['86%', 'of every gift goes to projects'], ['120k', 'people reached'], ['14 yrs', 'of work']],
    features: [
      ['globe', 'Led by local partners', 'People who live there decide what is needed. We fund, train and support them.'],
      ['chart', 'Every gift, accounted for', 'Quarterly reports show what was spent, where, and what changed because of it.'],
      ['heart', 'Built to last', 'We stay until projects are run and maintained by the communities they serve.'],
    ],
    featuresTitle: 'How your support works',
    showcase: { title: 'What a year of work looks like', body: 'Projects planned with the people they serve, finished on time, and checked again a year later to make sure they still work.', bullets: ['Independent audits', 'Projects checked a year later', 'Public annual report'], shot: 'community project, people working together, daylight' },
    steps: [['Give', 'Once or monthly, in under a minute.'], ['We act', 'Funds reach local partners within weeks.'], ['See the result', 'Updates and photos from the project you support.']],
    stepsTitle: 'From your gift to real change',
    proofLabel: 'Supported by',
    proof: ['Hollis Foundation', 'Greenway Trust', 'Common Fund', 'Northbridge', 'Rivermark'],
    quotes: [['I can see exactly where my money goes. That is why I give monthly.', 'Amira Khan', 'Monthly donor'], ['They listen to the people on the ground. It shows in the results.', 'Daniel Ortiz', 'Partner organisation'], ['Honest reporting and real progress, year after year.', 'Sara Lindqvist', 'Volunteer']],
    pricing: { title: 'Choose how you give', intro: 'Every gift is receipted and reported.', plans: [{ name: 'One-off', price: '$25', period: '', desc: 'A single gift, any amount.', features: ['Instant receipt', 'Project updates by email'], cta: 'Give once' }, { name: 'Monthly', price: '$10', period: '/month', desc: 'Steady support we can plan with.', features: ['Quarterly impact report', 'Change or stop any time', 'Supporter events'], cta: 'Give monthly', featured: true }, { name: 'Fundraise', price: 'Free', period: '', desc: 'Run, bake or climb for us.', features: ['Your own page', 'Fundraising pack', 'Support from our team'], cta: 'Start fundraising' }] },
    ctaTitle: () => 'Help us reach the next village',
    ctaNote: 'Registered charity. Every gift receipted.',
    footerCol: 'Our work',
    tagline: 'Practical help that lasts.',
    social: { eyebrow: 'Your gift at work', headline: 'Clean water, one village at a time', cta: 'Donate now' },
  },
  learning: {
    nav: ['Courses', 'How it works', 'Pricing', 'FAQ'],
    navCta: 'Book a free class',
    eyebrow: 'Enrolling now',
    headline: () => 'Learn by doing, one real project at a time',
    sub: 'Small groups, patient teachers and projects worth showing off. Your first class is free.',
    cta: 'Book a free class',
    cta2: 'See courses',
    stats: [['1:8', 'teacher to students'], ['92%', 'finish the course'], ['4.9/5', 'rating']],
    features: [
      ['users', 'Small groups', 'Never more than eight to a class, so everyone gets real attention.'],
      ['code', 'Real projects', 'Every course ends with something finished, shared and celebrated.'],
      ['star', 'Teachers who love it', 'Experienced, checked and trained to make hard things feel fun.'],
    ],
    featuresTitle: 'Why students love it here',
    showcase: { title: 'What a class looks like', body: 'A short demo, plenty of hands-on time and a teacher who walks the room. Students leave with something they made.', bullets: ['Hands-on from minute one', 'Progress shared every week', 'All equipment provided'], shot: 'students working together in a bright classroom' },
    steps: [['Try a class', 'Book a free taster in a minute.'], ['Join a group', 'Pick a time and a level that fits.'], ['Build and share', 'Finish real projects every term.']],
    stepsTitle: 'Starting is simple',
    proofLabel: 'Partner schools',
    proof: ['Hillside Primary', 'Northgate Academy', 'Riverside School', 'The Learning Co-op', 'Elm Park'],
    quotes: [['My son counts down the days to class. He shows us everything he builds.', 'Amira Khan', 'Parent'], ['Small groups and brilliant teachers. Worth every minute.', 'Daniel Ortiz', 'Parent'], ['I finally understand it, and I made something I am proud of.', 'Sara Lindqvist', 'Student']],
    pricing: { title: 'Simple termly pricing', intro: 'First class free. Sibling discounts available.', plans: [{ name: 'Taster', price: 'Free', period: '', desc: 'One class, no commitment.', features: ['One full class', 'Meet the teacher', 'Take your project home'], cta: 'Book a taster' }, { name: 'Term', price: '$180', period: '/term', desc: 'Ten weekly classes.', features: ['10 classes', 'Small groups', 'End-of-term showcase', 'Progress reports'], cta: 'Enrol for a term', featured: true }, { name: 'Year', price: '$480', period: '/year', desc: 'Three terms, best value.', features: ['30 classes', 'Holiday workshops', 'Certificate'], cta: 'Enrol for a year' }] },
    ctaTitle: () => 'Book a free class this week',
    ctaNote: 'First class free, no commitment.',
    footerCol: 'Courses',
    tagline: 'Learn by doing.',
    social: { eyebrow: 'Enrolling now', headline: 'Your first class is on us', cta: 'Book a free class' },
  },
};

const firstSentence = (brief: string) => brief.trim().split(/(?<=[.!?])\s|\n/)[0].replace(/^(make|design|create|build)( me)?( an?| the)?\s+/i, '').replace(/^(an?\s+)?(landing page|website|site|homepage|home page|web page|page|instagram post|social post|post|story|poster|flyer|carousel|deck|pitch deck|presentation)\s+(for|about)\s+/i, '').slice(0, 140);

/** "Brewlab, a specialty coffee roaster in Lahore" -> "A specialty coffee roaster in Lahore." (or ''). */
export function describe(brief: string, brand: string): string {
  const m = new RegExp(`${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:,|:|is|-)\\s*((?:an?|the)\\s+[^.;,!?\\n]{6,90})`, 'i').exec(brief);
  if (!m) return '';
  const d = m[1].trim();
  return d[0].toUpperCase() + d.slice(1) + '.';
}

const slug = (b: string) => b.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'brand';
const handleOf = (b: string) => '@' + slug(b);
const siteOf = (b: string) => slug(b) + '.com';

function photoPrompt(plan: StudioPlan, brief: string, detail = '') {
  return `${firstSentence(brief)}${detail ? `, ${detail}` : ''}. Editorial photograph for ${plan.brandName}, ${plan.industry}, natural light, considered composition, shallow depth of field, no text`;
}

export function fallbackLanding(plan: StudioPlan, brief: string): LandingContent {
  const g = groupOf(plan.industry, brief);
  const c = BANK[g];
  const b = plan.brandName;
  const about = describe(brief, b);
  return {
    brand: b,
    visual: visualFor(plan.industry, brief),
    nav: c.nav,
    navCta: c.navCta,
    hero: { eyebrow: c.eyebrow, headline: c.headline(b), sub: about ? `${about} ${c.sub.split('. ')[0].replace(/\.$/, '')}.` : c.sub, cta: c.cta, cta2: c.cta2, stats: c.stats.map(([value, label]) => ({ value, label })), imagePrompt: photoPrompt(plan, brief) },
    ui: { title: 'Overview', metric: { label: 'Active this week', value: '18,240', delta: '+12.4%' }, series: [22, 26, 24, 31, 29, 35, 38, 36, 42, 47, 45, 53], rows: [{ name: 'Onboarding flow', value: '92%', status: 'Healthy' }, { name: 'Weekly report', value: '1,204', status: 'Sent' }, { name: 'Renewals', value: '$84.1k', status: 'On track' }, { name: 'Support queue', value: '7', status: 'Low' }] },
    proof: { label: c.proofLabel, names: c.proof },
    features: { eyebrow: 'Why ' + b, title: c.featuresTitle, intro: `What you get when you choose ${b}.`, items: c.features.map(([icon, title, body]) => ({ icon, title, body })) },
    statement: c.showcase.body,
    showcase: { eyebrow: 'Inside ' + b, title: c.showcase.title, body: c.showcase.body, bullets: c.showcase.bullets, imagePrompt: photoPrompt(plan, brief, c.showcase.shot) },
    gallery: { eyebrow: 'In pictures', title: `A closer look at ${b}`, items: [c.showcase.shot, ...c.features.map(([, title]) => title)].slice(0, 4).map((t, i) => ({ caption: i === 0 ? c.showcase.title : t, imagePrompt: photoPrompt(plan, brief, i === 0 ? t : `${t.toLowerCase()}, detail`) })) },
    steps: { eyebrow: 'How it works', title: c.stepsTitle, items: c.steps.map(([title, body]) => ({ title, body })) },
    stats: { title: `${b} in numbers`, items: [...c.stats, ['4', 'cities']].slice(0, 4).map(([value, label]) => ({ value, label })) },
    testimonials: { title: 'What people say', items: c.quotes.map(([quote, name, role]) => ({ quote, name, role })) },
    pricing: c.pricing ? { eyebrow: 'Pricing', ...c.pricing } : undefined,
    faq: {
      title: 'Questions, answered',
      items: [
        { q: `How does ${b} work?`, a: 'Tell us what you need, and we take it from there. Most people are up and running the same day.' },
        { q: 'How much does it cost?', a: c.pricing ? 'Prices are listed above with no hidden fees. You can change or cancel at any time.' : 'Every piece of work has a fixed, written price before we start.' },
        { q: 'What if it is not right for me?', a: 'Get in touch within 30 days and we will make it right or refund you in full.' },
        { q: 'How do I get help?', a: 'Our team answers by email and chat within one working day, usually much faster.' },
      ],
    },
    cta: { title: c.ctaTitle(b), body: `Join the people who already rely on ${b}.`, cta: c.cta, note: c.ctaNote },
    footer: { tagline: about || c.tagline, columns: [{ title: 'Company', links: ['About', 'Careers', 'Press'] }, { title: c.footerCol, links: c.nav.slice(0, 3) }, { title: 'Help', links: ['Contact', 'FAQ', 'Privacy'] }], legal: `© 2026 ${b}. All rights reserved.` },
  };
}

export function fallbackGraphic(plan: StudioPlan, brief: string, kind: string): GraphicContent {
  const g = groupOf(plan.industry, brief);
  const c = BANK[g];
  const b = plan.brandName;
  const s = firstSentence(brief);
  return {
    brand: b,
    handle: kind === 'poster' ? siteOf(b) : handleOf(b),
    visual: visualFor(plan.industry, brief) === 'photo' ? 'photo' : 'type',
    eyebrow: kind === 'poster' ? 'Save the date' : c.social.eyebrow,
    headline: kind === 'poster' ? b : c.social.headline,
    sub: describe(brief, b) || (s.length > 20 && s.length < 110 && !s.toLowerCase().startsWith(b.toLowerCase()) ? s : `From ${b}. Details at the link in bio.`),
    cta: kind === 'poster' ? (g === 'event' ? 'Get tickets' : 'Book your place') : g === 'product' || g === 'software' || g === 'event' ? c.social.cta : 'Link in bio',
    imagePrompt: photoPrompt(plan, brief),
    // Only what DI knows to be true: a made-up date or venue on a poster would read as fact.
    details: kind === 'poster' ? [siteOf(b)] : [],
  };
}

export function fallbackSlides(plan: StudioPlan, brief: string, kind: 'carousel' | 'deck'): SlidesContent {
  const b = plan.brandName;
  if (kind === 'carousel')
    return {
      brand: b,
      handle: handleOf(b),
      visual: visualFor(plan.industry, brief) === 'photo' ? 'photo' : 'type',
      imagePrompt: photoPrompt(plan, brief),
      slides: [
        { kicker: 'Swipe', title: `Five things we learned building ${b}`, body: 'A short guide, from the people who do this every day.' },
        { kicker: '01', title: 'Start with the problem, not the product', body: 'The best ideas come from watching what people actually struggle with.' },
        { kicker: '02', title: 'Small batches beat big launches', body: 'Ship a little, listen a lot, then do more of what works.' },
        { kicker: '03', title: 'Quality is a habit, not a phase', body: 'Check the details every time, especially when nobody is asking.' },
        { kicker: 'Next', title: `Follow ${handleOf(b)} for more`, body: 'New guides every week. Save this post for later.' },
      ],
    };
  return {
    brand: b,
    handle: siteOf(b),
    visual: visualFor(plan.industry, brief),
    imagePrompt: photoPrompt(plan, brief),
    slides: [
      { kicker: 'Seed round', title: `${b}: ${(describe(brief, b).replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase()) || 'a better way to work').slice(0, 70)}`, body: 'Investor presentation' },
      { kicker: 'The problem', title: 'Teams lose a day a week to work about work', body: 'Status updates, chasing approvals and copying data between tools eat time that should go to customers.', stat: { value: '8.2h', label: 'lost per person, per week' } },
      { kicker: 'The insight', title: 'The data already exists; nobody connects it', body: 'Every tool holds part of the answer. The missing piece is one place that joins it up and explains it.' },
      { kicker: 'The solution', title: `${b} turns scattered signals into one clear plan`, body: 'It connects to the tools teams already use and writes the weekly brief for them.', bullets: ['Connects in minutes', 'Explains what changed and why', 'Suggests the next action'] },
      { kicker: 'Product', title: 'One screen replaces four meetings', body: 'Live status, risks and decisions in a single view the whole team trusts.' },
      { kicker: 'Traction', title: 'Revenue grew 4x in the last twelve months', body: 'Driven by word of mouth, with net revenue retention above 130%.', data: [12, 18, 23, 31, 39, 52], labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'], stat: { value: '4.1x', label: 'year-on-year growth' } },
      { kicker: 'Business model', title: 'Per-seat pricing with strong expansion', body: 'Teams start small and spread across the company within two quarters.', bullets: ['$24 per seat per month', '82% gross margin', '6-month payback'] },
      { kicker: 'The ask', title: 'Raising $3M to reach $5M ARR in 18 months', body: 'Funds go to product (50%), go-to-market (35%) and operations (15%).', stat: { value: '$3M', label: 'seed round' } },
    ],
  };
}
