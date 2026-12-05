/**
 * DI Composer, part 2: complete content from the plan alone. Used as the instant first paint, as the default for
 * anything a model leaves out, and as the whole design when no free model answers. It is never shown as "AI copy":
 * it is deliberately plain, specific to the industry, and free of slop.
 */
import type { StudioPlan } from '../engine/engine.mjs';
import type { GraphicContent, LandingContent, SlidesContent, Visual } from './content';

const PHOTO = /architecture|automotive|barber|beauty|boutique|cafe|fashion|fitness|food|hospitality|hotel|interior|jewelry|pets|real.?estate|spa|sport|streetwear|travel|wedding|wellness|wine|events|music|kids|ecommerce|consumer/;
const UI = /ai|analytics|cyber|dashboard|devtools|enterprise|finance|fintech|saas|web3|logistics|utilities|engineering|startup/;

export function visualFor(industry: string): Visual {
  return PHOTO.test(industry) ? 'photo' : UI.test(industry) ? 'ui' : 'type';
}

type Group = 'product' | 'software' | 'service';
const groupOf = (industry: string): Group => (PHOTO.test(industry) ? 'product' : UI.test(industry) ? 'software' : 'service');

const COPY: Record<Group, { nav: string[]; navCta: string; eyebrow: string; headline: (b: string) => string; sub: string; cta: string; cta2: string; stats: Array<[string, string]>; features: Array<[string, string, string]>; steps: Array<[string, string]>; proof: string[] }> = {
  product: {
    nav: ['Shop', 'Collections', 'Our story', 'Journal'],
    navCta: 'Shop now',
    eyebrow: 'Made with care',
    headline: (b) => `${b}, made the slow way`,
    sub: 'Small batches, honest materials and details you notice the first time and keep noticing after that.',
    cta: 'Shop the range',
    cta2: 'Our story',
    stats: [['4.9/5', 'from 2,300 reviews'], ['48h', 'dispatch'], ['30 days', 'easy returns']],
    features: [
      ['leaf', 'Sourced with intent', 'We work directly with the people who make our materials and pay above market for the best of each season.'],
      ['spark', 'Finished by hand', 'Every piece is checked twice before it leaves the studio, so what arrives is exactly what you chose.'],
      ['truck', 'Fast, careful delivery', 'Orders placed before 2pm ship the same day in plastic-free packaging.'],
    ],
    steps: [['Choose', 'Browse the range or take the two-minute quiz.'], ['We make it', 'Prepared to order in small batches.'], ['Enjoy', 'Delivered within days, with care notes inside.']],
    proof: ['Northwind Kitchen', 'Atelier Rowe', 'Harbor & Pine', 'Little Fern', 'Common Table'],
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
    steps: [['Connect', 'Link your existing tools in a few clicks.'], ['Configure', 'Pick the goals and alerts that matter to you.'], ['Decide', 'Get a weekly brief and act on it in one place.']],
    proof: ['Fieldline', 'Quantra', 'Halcyon Labs', 'Northstack', 'Brightwave'],
  },
  service: {
    nav: ['Services', 'Work', 'About', 'Contact'],
    navCta: 'Get in touch',
    eyebrow: 'Independent and senior-led',
    headline: (b) => `${b} does the work that moves the needle`,
    sub: 'A small, senior team that listens first, plans carefully and stays with you until the results show.',
    cta: 'Book a call',
    cta2: 'See our work',
    stats: [['15 yrs', 'of practice'], ['120+', 'clients served'], ['94%', 'come back']],
    features: [
      ['compass', 'Clear advice', 'We tell you what we would do in your position, with the trade-offs spelled out.'],
      ['users', 'One senior team', 'The people you meet are the people who do the work, start to finish.'],
      ['check', 'Measured outcomes', 'Every engagement starts with the numbers we will be judged on.'],
    ],
    steps: [['Talk', 'A 30-minute call to understand where you are.'], ['Plan', 'A written proposal with scope, timeline and fixed price.'], ['Deliver', 'Weekly check-ins until the work is done and measured.']],
    proof: ['Meridian Trust', 'Oakline Group', 'Civic Partners', 'Westmoor', 'Lumen Fund'],
  },
};

const TAGLINE: Record<Group, string> = { product: 'Small batches, made with care.', software: 'Software that gets out of the way.', service: 'Senior advice, honest work.' };

const firstSentence = (brief: string) => brief.trim().split(/(?<=[.!?])\s|\n/)[0].replace(/^(make|design|create|build)( me)?( an?| the)?\s+/i, '').replace(/^(an?\s+)?(landing page|website|site|homepage|home page|web page|page|instagram post|social post|post|story|poster|flyer|carousel|deck|pitch deck|presentation)\s+(for|about)\s+/i, '').slice(0, 140);
/** "Brewlab, a specialty coffee roaster in Lahore" -> "A specialty coffee roaster in Lahore." (or ''). */
export function describe(brief: string, brand: string): string {
  const m = new RegExp(`${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:,|:|is|-)\\s*((?:an?|the)\\s+[^.;,!?\\n]{6,90})`, 'i').exec(brief);
  if (!m) return '';
  const d = m[1].trim();
  return d[0].toUpperCase() + d.slice(1) + '.';
}
const handleOf = (b: string) => '@' + b.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20);
const siteOf = (b: string) => b.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.com';

function photoPrompt(plan: StudioPlan, brief: string) {
  return `${firstSentence(brief)}. Editorial photograph for ${plan.brandName}, ${plan.industry}, natural light, considered composition, shallow depth of field, no text`;
}

export function fallbackLanding(plan: StudioPlan, brief: string): LandingContent {
  const g = groupOf(plan.industry);
  const c = COPY[g];
  const b = plan.brandName;
  return {
    brand: b,
    visual: visualFor(plan.industry),
    nav: c.nav,
    navCta: c.navCta,
    hero: { eyebrow: c.eyebrow, headline: c.headline(b), sub: c.sub, cta: c.cta, cta2: c.cta2, stats: c.stats.map(([value, label]) => ({ value, label })), imagePrompt: photoPrompt(plan, brief) },
    ui: { title: 'Overview', metric: { label: 'Active this week', value: '18,240', delta: '+12.4%' }, series: [22, 26, 24, 31, 29, 35, 38, 36, 42, 47, 45, 53], rows: [{ name: 'Onboarding flow', value: '92%', status: 'Healthy' }, { name: 'Weekly report', value: '1,204', status: 'Sent' }, { name: 'Renewals', value: '$84.1k', status: 'On track' }, { name: 'Support queue', value: '7', status: 'Low' }] },
    proof: { label: g === 'product' ? 'Stocked by' : 'Trusted by teams at', names: c.proof },
    features: { eyebrow: 'Why ' + b, title: g === 'software' ? 'Everything you need, nothing you will not use' : 'The details are the difference', intro: `What you get when you choose ${b}.`, items: c.features.map(([icon, title, body]) => ({ icon, title, body })) },
    showcase: { eyebrow: 'Inside ' + b, title: g === 'product' ? 'Made in small batches, on purpose' : g === 'software' ? 'See the whole picture at a glance' : 'How we work with you', body: g === 'product' ? 'We could make more, faster. We would rather make it right, so every batch is planned, made and checked by the same small team.' : g === 'software' ? 'Every number links back to the work behind it, so you can go from a question to the answer to the fix without switching tools.' : 'No hand-offs to juniors and no surprises on the invoice. You get a plan, a fixed price and a team that answers the phone.', bullets: g === 'software' ? ['Real-time sync across your tools', 'Alerts when something drifts', 'Exports for every report'] : ['Planned with you, not for you', 'Checked twice before delivery', 'Supported long after launch'], imagePrompt: `${photoPrompt(plan, brief)}, detail shot, close-up of hands at work` },
    steps: { eyebrow: 'How it works', title: 'Three steps, no surprises', items: c.steps.map(([title, body]) => ({ title, body })) },
    stats: { title: `${b} in numbers`, items: [...c.stats, ['4', 'cities served']].slice(0, 4).map(([value, label]) => ({ value, label })) },
    testimonials: {
      title: 'What people say',
      items: [
        { quote: `${b} is the rare company that does exactly what it says. We noticed the difference in the first week.`, name: 'Amira Khan', role: 'Operations lead, Northwind' },
        { quote: 'Thoughtful, quick to respond and genuinely good at what they do. We have recommended them to everyone we know.', name: 'Daniel Ortiz', role: 'Founder, Harbor & Pine' },
        { quote: 'The quality is consistent every single time, which is all we ever wanted.', name: 'Sara Lindqvist', role: 'Head of product, Fieldline' },
      ],
    },
    pricing:
      g === 'service'
        ? undefined
        : {
            eyebrow: 'Pricing',
            title: g === 'software' ? 'Simple plans that grow with you' : 'Choose how you want it',
            intro: 'No hidden fees. Change or cancel any time.',
            plans: g === 'software'
              ? [
                  { name: 'Starter', price: '$0', period: '/month', desc: 'For individuals trying it out.', features: ['Up to 3 projects', 'Weekly summary', 'Community support'], cta: 'Start free' },
                  { name: 'Team', price: '$24', period: '/seat/month', desc: 'For teams that run on it.', features: ['Unlimited projects', 'Live alerts', 'Integrations', 'Priority support'], cta: 'Start trial', featured: true },
                  { name: 'Scale', price: 'Custom', period: '', desc: 'For larger organisations.', features: ['SSO and audit logs', 'Data residency', 'Dedicated manager'], cta: 'Talk to sales' },
                ]
              : [
                  { name: 'One-off', price: '$28', period: '', desc: 'Try it once, no commitment.', features: ['Single order', 'Standard delivery', 'Care notes'], cta: 'Buy once' },
                  { name: 'Subscription', price: '$24', period: '/month', desc: 'Our most loved way to buy.', features: ['Save 15%', 'Free delivery', 'Skip or pause any time', 'Members-only releases'], cta: 'Subscribe', featured: true },
                  { name: 'Gift', price: '$72', period: '/3 months', desc: 'A present that keeps arriving.', features: ['Gift message', 'Choose the start date', 'No auto-renew'], cta: 'Give a gift' },
                ],
          },
    faq: {
      title: 'Questions, answered',
      items: [
        { q: `How does ${b} work?`, a: `Tell us what you need, and we take it from there. Most people are up and running the same day.` },
        { q: 'How much does it cost?', a: 'Pricing is listed above with no hidden fees. You can change or cancel at any time.' },
        { q: 'What if it is not right for me?', a: 'Get in touch within 30 days and we will make it right or refund you in full.' },
        { q: 'How do I get help?', a: 'Our team answers by email and chat within one working day, usually much faster.' },
      ],
    },
    cta: { title: g === 'software' ? `Try ${b} free for 14 days` : `Ready when you are`, body: firstSentence(brief) ? `Join the people who already rely on ${b}.` : '', cta: c.cta, note: g === 'software' ? 'No card needed. Cancel any time.' : g === 'product' ? 'Free returns within 30 days.' : 'Replies within one working day.' },
    footer: { tagline: describe(brief, b) || TAGLINE[g], columns: [{ title: 'Company', links: ['About', 'Careers', 'Press'] }, { title: g === 'software' ? 'Product' : 'Shop', links: c.nav.slice(0, 3) }, { title: 'Help', links: ['Contact', 'FAQ', 'Privacy'] }], legal: `© 2026 ${b}. All rights reserved.` },
  };
}

export function fallbackGraphic(plan: StudioPlan, brief: string, kind: string): GraphicContent {
  const g = groupOf(plan.industry);
  const b = plan.brandName;
  const s = firstSentence(brief);
  return {
    brand: b,
    handle: kind === 'poster' ? siteOf(b) : handleOf(b),
    visual: visualFor(plan.industry) === 'photo' ? 'photo' : 'type',
    eyebrow: kind === 'poster' ? 'Save the date' : g === 'product' ? 'New in' : 'Announcing',
    headline: kind === 'poster' ? b : g === 'product' ? 'Made for slow mornings' : g === 'software' ? 'Less busywork. More decisions.' : 'Work that moves the needle',
    sub: describe(brief, b) || (s.length > 20 && s.length < 110 && !s.toLowerCase().startsWith(b.toLowerCase()) ? s : `From ${b}. Details at the link in bio.`),
    cta: kind === 'poster' ? 'Book your place' : 'Link in bio',
    imagePrompt: photoPrompt(plan, brief),
    details: kind === 'poster' ? ['Saturday 14 March, 7pm', 'The Old Mill, Lahore', siteOf(b)] : [],
  };
}

export function fallbackSlides(plan: StudioPlan, brief: string, kind: 'carousel' | 'deck'): SlidesContent {
  const b = plan.brandName;
  if (kind === 'carousel')
    return {
      brand: b,
      handle: handleOf(b),
      visual: visualFor(plan.industry) === 'photo' ? 'photo' : 'type',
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
    visual: visualFor(plan.industry),
    imagePrompt: photoPrompt(plan, brief),
    slides: [
      { kicker: 'Seed round, 2026', title: `${b}: ${firstSentence(brief).slice(0, 70) || 'a better way to work'}`, body: 'Investor presentation' },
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
