/**
 * Content model + deterministic copywriting.
 *
 * PageContent is the contract between the "creative brain" (an LLM when configured, or these
 * industry copy banks) and the deterministic renderers. Copy is specific and plain — no lorem
 * ipsum, no stock superlatives. Testimonials are attributed by role only and every deliverable
 * manifest marks the copy as sample content to be replaced with real proof.
 */
import type { DesignSpec } from '../direction/brief.js';
import type { Archetype } from '../direction/archetypes.js';
import { mulberry32, seedFrom } from './visuals.js';

export interface Feature { title: string; body: string; icon: string }
export interface PricingTier { name: string; price: string; period: string; description: string; features: string[]; cta: string; highlighted?: boolean }
export interface Work { title: string; category: string; year: string; summary: string }

export interface PageContent {
  brand: string;
  tagline: string;
  navLinks: string[];
  heroEyebrow: string;
  heroHeadline: string;
  heroSubhead: string;
  primaryCta: string;
  secondaryCta: string;
  proofLabel: string;
  logos: string[];
  featuresHeading: string;
  featuresIntro: string;
  features: Feature[];
  stats: Array<{ value: string; label: string }>;
  stepsHeading: string;
  steps: Array<{ title: string; body: string }>;
  testimonial: { quote: string; name: string; role: string };
  pricingHeading: string;
  pricing: PricingTier[];
  faqHeading: string;
  faq: Array<{ q: string; a: string }>;
  ctaHeading: string;
  ctaBody: string;
  footerNote: string;
  works: Work[];
  product: { name: string; price: string; description: string; options: string[]; details: string[] };
  /** Domain records for app/dashboard tables (e.g. invoices, shipments, bookings). */
  records: { label: string; items: string[] };
  voice: string;
}

const RECORDS: Record<string, { label: string; items: string[] }> = {
  finance: { label: 'Invoice', items: ['INV-2041 · Harbor Studio', 'INV-2040 · Kite & Co', 'INV-2039 · Morrow Labs', 'INV-2038 · Fieldwork', 'INV-2037 · Oakline Media', 'INV-2036 · Penrose Ltd'] },
  logistics: { label: 'Shipment', items: ['SHP-48213 · Lisbon → Porto', 'SHP-48207 · Madrid → Valencia', 'SHP-48199 · Lyon → Paris', 'SHP-48188 · Antwerp → Ghent', 'SHP-48176 · Milan → Turin', 'SHP-48170 · Seville → Málaga'] },
  tech: { label: 'Project', items: ['Billing migration', 'Onboarding revamp', 'API rate limits', 'SSO rollout', 'Mobile offline mode', 'Search relevance'] },
  care: { label: 'Appointment', items: ['Initial consultation', 'Follow-up review', 'Care plan update', 'Lab results', 'Therapy session', 'Annual check-in'] },
  learning: { label: 'Course', items: ['Data foundations', 'Visual design basics', 'Writing for the web', 'Intro to statistics', 'Product discovery', 'Public speaking'] },
  retail: { label: 'Order', items: ['#10482 · 3 items', '#10481 · 1 item', '#10480 · 2 items', '#10479 · 5 items', '#10478 · 1 item', '#10477 · 2 items'] },
  publishing: { label: 'Story', items: ['The bread issue · Feature', 'Winter pantry · Guide', 'Makers of Oaxaca · Essay', 'Sunday letter #212', 'Knife care · How-to', 'Spring print edition'] },
  hospitality: { label: 'Booking', items: ['Table for 4 · 19:30', 'Table for 2 · 20:00', 'Private room · 18:00', 'Table for 6 · 21:00', 'Table for 2 · 19:00', 'Tasting menu · 20:30'] },
  energy: { label: 'Session', items: ['Tempo run · 8 km', 'Strength block A', 'Recovery ride', 'Intervals 6×400 m', 'Mobility flow', 'Long run · 18 km'] },
  general: { label: 'Item', items: ['Q3 planning', 'Customer onboarding', 'Vendor review', 'Support backlog', 'Website refresh', 'Annual report'] },
};

type Group = 'tech' | 'finance' | 'care' | 'learning' | 'retail' | 'hospitality' | 'spaces' | 'civic' | 'creative' | 'publishing' | 'energy' | 'general';

const GROUP_OF: Record<string, Group> = {
  saas: 'tech', ai: 'tech', devtools: 'tech', web3: 'tech', logistics: 'tech', fintech: 'finance', legal: 'finance', health: 'care', wellness: 'care',
  kids: 'care', education: 'learning', ecommerce: 'retail', fashion: 'retail', beauty: 'retail', food: 'hospitality', hospitality: 'hospitality',
  travel: 'hospitality', 'real-estate': 'spaces', architecture: 'spaces', nonprofit: 'civic', government: 'civic', sustainability: 'civic',
  agency: 'creative', media: 'publishing', music: 'creative', sport: 'energy', gaming: 'energy', events: 'energy', automotive: 'energy',
};

interface Bank {
  headlines: Record<'precise' | 'warm' | 'bold' | 'refined', string[]>;
  value: string;
  features: Feature[];
  stats: Array<{ value: string; label: string }>;
  steps: Array<{ title: string; body: string }>;
  faq: Array<{ q: string; a: string }>;
  quote: { quote: string; role: string };
  tiers?: Array<{ name: string; price: string; description: string; features: string[] }>;
  cta: [string, string];
  primaryCta: string;
  nav: string[];
}

const BANKS: Record<Group, Bank> = {
  tech: {
    headlines: {
      precise: ['Ship the work, skip the busywork.', 'Every workflow, measurably faster.', 'From request to result in one place.'],
      warm: ['Software your team will actually enjoy.', 'Less tooling. More doing.'],
      bold: ['Build faster than your roadmap.', 'Stop waiting. Start shipping.'],
      refined: ['Quietly powerful software.', 'Precision tools for serious teams.'],
    },
    value: 'Automate the repetitive steps, keep every decision traceable, and give your team one clear view of what happens next.',
    features: [
      { title: 'Automations that explain themselves', body: 'Every rule shows what it changed and why, so nothing happens behind your back.', icon: 'bolt' },
      { title: 'One timeline for every request', body: 'Comments, files and status changes live together instead of across five tools.', icon: 'layers' },
      { title: 'Permissions by default', body: 'Role-based access, audit logs and SSO are included on every plan.', icon: 'shield' },
      { title: 'Metrics you can act on', body: 'Cycle time, throughput and bottlenecks update as work moves — no spreadsheet exports.', icon: 'chart' },
      { title: 'Connects to your stack', body: 'Native integrations and a documented API for the systems you already run.', icon: 'grid' },
      { title: 'Fast on every device', body: 'Keyboard shortcuts on desktop, offline drafts on mobile, sub-second search everywhere.', icon: 'cpu' },
    ],
    stats: [{ value: '38%', label: 'less time on status updates' }, { value: '2.4×', label: 'faster hand-offs between teams' }, { value: '99.95%', label: 'uptime over the last 12 months' }],
    steps: [
      { title: 'Connect your tools', body: 'Import projects and link the apps you use in under ten minutes.' },
      { title: 'Shape your workflow', body: 'Start from a template or describe how work moves; adjust stages any time.' },
      { title: 'Measure and improve', body: 'Watch bottlenecks surface and fix them with data, not opinions.' },
    ],
    faq: [
      { q: 'How long does setup take?', a: 'Most teams import their work and invite colleagues in a single afternoon.' },
      { q: 'Can we bring our existing data?', a: 'Yes. CSV import and direct migrations cover the most common tools.' },
      { q: 'Is our data secure?', a: 'Data is encrypted in transit and at rest, with SSO, audit logs and regional hosting options.' },
      { q: 'Can we cancel anytime?', a: 'Plans are month-to-month and you can export everything whenever you like.' },
    ],
    quote: { quote: 'We replaced three tools and a weekly status meeting. The team noticed the difference in the first week.', role: 'Head of Operations, B2B software company' },
    tiers: [
      { name: 'Starter', price: '$0', description: 'For individuals trying the workflow.', features: ['Up to 3 projects', 'Core automations', 'Community support'] },
      { name: 'Team', price: '$12', description: 'For growing teams that need control.', features: ['Unlimited projects', 'Advanced automations', 'Role-based permissions', 'Priority support'] },
      { name: 'Scale', price: 'Custom', description: 'For organisations with compliance needs.', features: ['SSO & audit logs', 'Dedicated success manager', 'Custom data residency'] },
    ],
    cta: ['Put your next sprint on autopilot', 'Start free, invite your team, and see where the hours go within a week.'],
    primaryCta: 'Start free',
    nav: ['Product', 'Solutions', 'Pricing', 'Docs'],
  },
  finance: {
    headlines: {
      precise: ['Close the books in days, not weeks.', 'Every number, reconciled and explained.'],
      warm: ['Money matters, made manageable.', 'Finance that feels under control.'],
      bold: ['Own your numbers.', 'Cash flow without the guesswork.'],
      refined: ['Financial clarity, by design.', 'Considered finance for considered businesses.'],
    },
    value: 'Reconcile accounts automatically, see cash flow in real time, and keep an audit-ready trail behind every figure.',
    features: [
      { title: 'Automatic reconciliation', body: 'Bank feeds match to invoices and receipts, with exceptions flagged for review.', icon: 'refresh' },
      { title: 'Live cash-flow view', body: 'See what is coming in, going out and due next — updated every hour.', icon: 'trend' },
      { title: 'Audit-ready records', body: 'Every change is logged with who, when and why, ready for your accountant.', icon: 'shield' },
      { title: 'Smart categorisation', body: 'Transactions are categorised from your history and corrected once, not every month.', icon: 'sliders' },
      { title: 'Invoices that get paid', body: 'Branded invoices, automatic reminders and card or bank payments in one link.', icon: 'mail' },
      { title: 'Tax deadlines handled', body: 'Estimated liabilities and filing reminders before they become problems.', icon: 'calendar' },
    ],
    stats: [{ value: '6 days', label: 'faster month-end close' }, { value: '92%', label: 'of transactions auto-matched' }, { value: '0', label: 'missed filing deadlines' }],
    steps: [
      { title: 'Connect accounts', body: 'Link banks, cards and payment providers with read-only access.' },
      { title: 'Review exceptions', body: 'Approve the handful of items that need a human decision.' },
      { title: 'Report with confidence', body: 'Share live dashboards or export statements in one click.' },
    ],
    faq: [
      { q: 'Is my financial data safe?', a: 'Connections are read-only and encrypted; we never store your banking credentials.' },
      { q: 'Does it work with my accountant?', a: 'Invite your accountant with their own login and permission level.' },
      { q: 'Which banks are supported?', a: 'Most major banks and payment providers connect through secure open-banking APIs.' },
      { q: 'Can I switch from spreadsheets?', a: 'Import historical data from CSV and keep your existing chart of accounts.' },
    ],
    quote: { quote: 'Month-end used to eat a full week. Now it is a Tuesday afternoon and the numbers hold up to our auditor.', role: 'Finance Lead, 40-person services firm' },
    tiers: [
      { name: 'Solo', price: '$9', description: 'For freelancers and sole traders.', features: ['1 business', 'Bank reconciliation', 'Invoicing'] },
      { name: 'Business', price: '$29', description: 'For small teams with growing books.', features: ['Multi-currency', 'Accountant access', 'Cash-flow forecasting', 'Receipt capture'] },
      { name: 'Advisory', price: '$79', description: 'For firms managing many clients.', features: ['Unlimited clients', 'Bulk reconciliation', 'Priority support'] },
    ],
    cta: ['See your real cash position today', 'Connect a bank account in two minutes — your first reconciliation runs immediately.'],
    primaryCta: 'Get started',
    nav: ['Features', 'Pricing', 'Security', 'Resources'],
  },
  care: {
    headlines: {
      precise: ['Care that fits around real life.', 'Clear answers, faster appointments.'],
      warm: ['Feel better, with people who listen.', 'Care that starts with you.'],
      bold: ['Your health, on your schedule.', 'Better care. Less waiting.'],
      refined: ['Thoughtful care, quietly delivered.', 'Wellbeing, considered.'],
    },
    value: 'Book in minutes, talk to qualified practitioners, and keep your plan, notes and reminders in one private place.',
    features: [
      { title: 'Appointments in minutes', body: 'See real availability and book video or in-person visits without phone queues.', icon: 'calendar' },
      { title: 'Qualified practitioners', body: 'Every clinician is licensed and verified before their first session.', icon: 'shield' },
      { title: 'Your plan, in one place', body: 'Notes, prescriptions and next steps stay organised and easy to share.', icon: 'book' },
      { title: 'Gentle reminders', body: 'Reminders for sessions, medication and check-ins — on your terms.', icon: 'bell' },
      { title: 'Private by design', body: 'Encrypted records and clear consent controls over who sees what.', icon: 'lock' },
      { title: 'Support between visits', body: 'Message your care team and get a reply within one working day.', icon: 'message' },
    ],
    stats: [{ value: '< 24h', label: 'typical time to first appointment' }, { value: '4.8/5', label: 'average session rating' }, { value: '120+', label: 'licensed practitioners' }],
    steps: [
      { title: 'Tell us what you need', body: 'A short, private questionnaire helps match you with the right person.' },
      { title: 'Meet your practitioner', body: 'Choose a time that suits you, online or in person.' },
      { title: 'Follow your plan', body: 'Track progress and adjust together as things change.' },
    ],
    faq: [
      { q: 'Is my information confidential?', a: 'Yes. Records are encrypted and only shared with your explicit consent.' },
      { q: 'Can I choose my practitioner?', a: 'You can browse profiles, read specialties and switch at any time.' },
      { q: 'Do you accept insurance?', a: 'Many plans are supported; you will see coverage before you book.' },
      { q: 'What if I need urgent help?', a: 'For emergencies, contact local emergency services immediately.' },
    ],
    quote: { quote: 'Booking took two minutes and the follow-up actually happened. It is the first time care felt organised around me.', role: 'Patient, working parent' },
    tiers: [
      { name: 'Pay as you go', price: '$45', description: 'Single sessions when you need them.', features: ['Video or in person', 'Session notes', 'Secure messaging'] },
      { name: 'Ongoing care', price: '$149', description: 'A steady plan with regular check-ins.', features: ['4 sessions / month', 'Personal care plan', 'Priority booking', 'Progress tracking'] },
      { name: 'Family', price: '$249', description: 'Coordinated care for the household.', features: ['Up to 5 members', 'Shared calendar', 'Dedicated coordinator'] },
    ],
    cta: ['Take the first step today', 'Answer a few questions and see available times this week.'],
    primaryCta: 'Book a session',
    nav: ['Services', 'Practitioners', 'Pricing', 'Help'],
  },
  learning: {
    headlines: {
      precise: ['Learn skills that show up in your work.', 'Structured learning, measurable progress.'],
      warm: ['Learning that feels like progress.', 'Curious minds welcome.'],
      bold: ['Level up in weeks, not years.', 'Learn by doing. Prove it.'],
      refined: ['Education, thoughtfully crafted.', 'Deep learning for curious people.'],
    },
    value: 'Short, practical lessons, real projects, and feedback from experienced mentors — at a pace that fits your week.',
    features: [
      { title: 'Project-based lessons', body: 'Every module ends with something you build and can show.', icon: 'layers' },
      { title: 'Mentor feedback', body: 'Experienced practitioners review your work with specific, actionable notes.', icon: 'message' },
      { title: 'Learn on any schedule', body: 'Bite-sized lessons on mobile and longer sessions on desktop.', icon: 'clock' },
      { title: 'Progress you can see', body: 'Skill maps show what you have mastered and what comes next.', icon: 'chart' },
      { title: 'A real community', body: 'Study groups and peer reviews keep you motivated.', icon: 'users' },
      { title: 'Recognised certificates', body: 'Share verified certificates with employers and on your profile.', icon: 'star' },
    ],
    stats: [{ value: '87%', label: 'course completion rate' }, { value: '30k+', label: 'learners this year' }, { value: '4.9/5', label: 'average mentor rating' }],
    steps: [
      { title: 'Pick a path', body: 'Choose a goal and get a plan built around your current level.' },
      { title: 'Learn and build', body: 'Work through lessons and projects with mentor feedback.' },
      { title: 'Show your skills', body: 'Earn certificates and a portfolio that proves what you can do.' },
    ],
    faq: [
      { q: 'Do I need experience?', a: 'No. Each path starts with a short assessment and adapts to you.' },
      { q: 'How much time does it take?', a: 'Most learners spend 3–5 hours a week and finish a path in 8–12 weeks.' },
      { q: 'Is there a free trial?', a: 'The first module of every path is free.' },
      { q: 'Can my company pay?', a: 'Yes — team plans include invoicing and progress reports.' },
    ],
    quote: { quote: 'The projects were the difference. I walked into my interview with work to show, not just a certificate.', role: 'Career-switcher, now junior analyst' },
    tiers: [
      { name: 'Free', price: '$0', description: 'Explore any path.', features: ['First module of every path', 'Community access'] },
      { name: 'Pro', price: '$29', description: 'Everything for serious learners.', features: ['All paths & projects', 'Mentor reviews', 'Certificates', 'Offline lessons'] },
      { name: 'Teams', price: '$22', description: 'Per seat, billed annually.', features: ['Team dashboards', 'Custom paths', 'Invoicing'] },
    ],
    cta: ['Start learning this week', 'Your first module is free — no card needed.'],
    primaryCta: 'Start learning',
    nav: ['Courses', 'Mentors', 'Pricing', 'For teams'],
  },
  retail: {
    headlines: {
      precise: ['Made well. Priced fairly.', 'Everyday essentials, done properly.'],
      warm: ['Pieces you will reach for every day.', 'Made with care, made to last.'],
      bold: ['Wear it louder.', 'Built for the bold.'],
      refined: ['Quiet craft. Lasting form.', 'Considered pieces for a considered life.'],
    },
    value: 'Thoughtfully designed products made with better materials, shipped fast, and backed by an easy returns promise.',
    features: [
      { title: 'Better materials', body: 'Responsibly sourced fabrics and finishes chosen to last for years.', icon: 'leaf' },
      { title: 'Free returns', body: '30 days to decide, with prepaid return labels.', icon: 'refresh' },
      { title: 'Fast delivery', body: 'Orders ship within one working day with tracking.', icon: 'truck' },
      { title: 'Made in small batches', body: 'Limited runs mean less waste and more attention to detail.', icon: 'star' },
      { title: 'Fit you can trust', body: 'Detailed size guides and real customer fit notes on every product.', icon: 'sliders' },
      { title: 'Repair program', body: 'We repair what we make, so your favourites stay in rotation.', icon: 'heart' },
    ],
    stats: [{ value: '30-day', label: 'free returns' }, { value: '48h', label: 'average delivery time' }, { value: '4.7/5', label: 'average product rating' }],
    steps: [
      { title: 'Find your piece', body: 'Filter by fit, material and use to find what suits you.' },
      { title: 'Order in a minute', body: 'Express checkout with the payment method you prefer.' },
      { title: 'Love it or return it', body: 'Free returns within 30 days, no questions asked.' },
    ],
    faq: [
      { q: 'How long does shipping take?', a: 'Most orders arrive within 2–4 working days.' },
      { q: 'What is your returns policy?', a: 'Free returns within 30 days of delivery for unworn items.' },
      { q: 'Where are products made?', a: 'In small partner workshops that we visit and audit every year.' },
      { q: 'Do you ship internationally?', a: 'Yes, to over 30 countries with duties shown at checkout.' },
    ],
    quote: { quote: 'The quality is obvious the moment you open the box, and it has held up after a year of daily wear.', role: 'Customer, repeat buyer' },
    cta: ['Find your new favourite', 'Free shipping on your first order and returns are always on us.'],
    primaryCta: 'Shop now',
    nav: ['Shop', 'Collections', 'Our story', 'Help'],
  },
  hospitality: {
    headlines: {
      precise: ['Book a table in two taps.', 'Seasonal menus, honest prices.'],
      warm: ['Come hungry. Leave happy.', 'A table is waiting for you.'],
      bold: ['Big flavour. No fuss.', 'Eat well. Live louder.'],
      refined: ['An evening worth remembering.', 'Hospitality, quietly perfected.'],
    },
    value: 'Seasonal food, warm service and a space designed for long conversations — book in seconds and we will handle the rest.',
    features: [
      { title: 'Seasonal menus', body: 'Dishes change with what local producers have at their best.', icon: 'leaf' },
      { title: 'Easy booking', body: 'Reserve online, see live availability and get instant confirmation.', icon: 'calendar' },
      { title: 'Private events', body: 'Dedicated spaces and set menus for celebrations and team dinners.', icon: 'users' },
      { title: 'Dietary needs, sorted', body: 'Clear labelling and kitchen-trained staff for allergies and preferences.', icon: 'shield' },
      { title: 'Carefully sourced', body: 'Producers named on the menu so you know where food comes from.', icon: 'pin' },
      { title: 'Gift experiences', body: 'Digital vouchers delivered instantly, valid for a year.', icon: 'heart' },
    ],
    stats: [{ value: '12', label: 'local producers we work with' }, { value: '4.8/5', label: 'average guest rating' }, { value: '7 days', label: 'open every week' }],
    steps: [
      { title: 'Choose a time', body: 'See real-time availability for lunch, dinner or events.' },
      { title: 'Tell us your preferences', body: 'Note allergies, occasions or seating requests.' },
      { title: 'Arrive and enjoy', body: 'Your table is ready — we take care of everything else.' },
    ],
    faq: [
      { q: 'Do you take walk-ins?', a: 'Yes, we keep some tables for walk-ins every evening.' },
      { q: 'Can you cater for allergies?', a: 'Our kitchen handles most allergies — please tell us when booking.' },
      { q: 'Do you host private events?', a: 'Our private room seats up to 24 with tailored set menus.' },
      { q: 'Is there parking nearby?', a: 'Public parking is a two-minute walk away.' },
    ],
    quote: { quote: 'The kind of place you plan a return visit to before dessert arrives.', role: 'Guest, local regular' },
    cta: ['Save your table', 'Booking takes under a minute — we look forward to welcoming you.'],
    primaryCta: 'Book a table',
    nav: ['Menu', 'Book', 'Events', 'Visit'],
  },
  spaces: {
    headlines: {
      precise: ['Spaces planned down to the millimetre.', 'Architecture that works as hard as you do.'],
      warm: ['Places that feel like home.', 'Designed around how you live.'],
      bold: ['Build something bold.', 'Spaces that make a statement.'],
      refined: ['Material, light and proportion.', 'Calm spaces, carefully made.'],
    },
    value: 'From first sketch to final handover, we design spaces around light, material and the way people actually use them.',
    features: [
      { title: 'Considered planning', body: 'Layouts shaped around daylight, circulation and storage from day one.', icon: 'grid' },
      { title: 'Honest materials', body: 'Natural, durable finishes selected to age beautifully.', icon: 'leaf' },
      { title: 'Transparent budgets', body: 'Clear cost plans and fixed fees with no surprise extras.', icon: 'wallet' },
      { title: 'Permits handled', body: 'We prepare drawings and manage approvals with local authorities.', icon: 'shield' },
      { title: 'Trusted builders', body: 'A vetted network of contractors managed through to completion.', icon: 'users' },
      { title: 'Sustainable by default', body: 'Low-energy design, efficient systems and long-life materials.', icon: 'compass' },
    ],
    stats: [{ value: '140+', label: 'completed projects' }, { value: '18 yrs', label: 'practice experience' }, { value: '96%', label: 'projects delivered on budget' }],
    steps: [
      { title: 'Brief & site visit', body: 'We listen, measure and understand how you want to live or work.' },
      { title: 'Design & approvals', body: 'Concepts, detailed drawings and planning permission.' },
      { title: 'Build & handover', body: 'We oversee construction until the last detail is right.' },
    ],
    faq: [
      { q: 'What size projects do you take on?', a: 'From single-room renovations to new-build homes and studios.' },
      { q: 'How are fees structured?', a: 'Fixed fees per stage, agreed before work begins.' },
      { q: 'How long does a project take?', a: 'Typically 6–18 months depending on scope and approvals.' },
      { q: 'Do you work outside the city?', a: 'Yes, across the region and selectively further afield.' },
    ],
    quote: { quote: 'They understood how we wanted to live before we could explain it ourselves.', role: 'Homeowner, residential renovation' },
    cta: ['Start with a conversation', 'Tell us about your space — we reply to every enquiry within two working days.'],
    primaryCta: 'Start a project',
    nav: ['Projects', 'Studio', 'Process', 'Contact'],
  },
  civic: {
    headlines: {
      precise: ['Clear services for everyone.', 'Help that is easy to find and use.'],
      warm: ['Together, we go further.', 'Small actions, real change.'],
      bold: ['Change starts here.', 'Show up for your community.'],
      refined: ['Public service, thoughtfully designed.', 'Impact you can see.'],
    },
    value: 'Plain-language information, accessible services and transparent reporting, so everyone can take part.',
    features: [
      { title: 'Plain language', body: 'Every page is written to be understood the first time.', icon: 'book' },
      { title: 'Accessible to all', body: 'Designed and tested with assistive technologies and real users.', icon: 'users' },
      { title: 'Transparent impact', body: 'See exactly where funding goes with published reports.', icon: 'chart' },
      { title: 'Get help quickly', body: 'Find the right service in three questions or fewer.', icon: 'compass' },
      { title: 'Secure and private', body: 'Personal information handled with care and clear consent.', icon: 'lock' },
      { title: 'Local and connected', body: 'Programs delivered with partners in every neighbourhood.', icon: 'pin' },
    ],
    stats: [{ value: '25k', label: 'people supported last year' }, { value: '91%', label: 'of funds spent on programs' }, { value: '60+', label: 'local partners' }],
    steps: [
      { title: 'Find what you need', body: 'Answer a few simple questions to see services for you.' },
      { title: 'Apply or get involved', body: 'Short forms, saved progress, and help when you need it.' },
      { title: 'Stay informed', body: 'Updates by email or SMS — whichever you prefer.' },
    ],
    faq: [
      { q: 'Who can use these services?', a: 'Eligibility is explained on each service page in plain language.' },
      { q: 'How is my data used?', a: 'Only to deliver the service you asked for, as explained in our privacy notice.' },
      { q: 'Can I get help in another language?', a: 'Yes — translation and interpreting are available on request.' },
      { q: 'How can I volunteer or donate?', a: 'Use the Get involved page to choose how you want to help.' },
    ],
    quote: { quote: 'For the first time I could finish the whole application on my phone without calling anyone.', role: 'Resident, service user' },
    cta: ['Get involved today', 'Find a service, volunteer your time, or support our work.'],
    primaryCta: 'Get involved',
    nav: ['Services', 'Get involved', 'Impact', 'Contact'],
  },
  publishing: {
    headlines: {
      precise: ['Reporting worth your full attention.', 'Fewer stories, told properly.'],
      warm: ['Stories worth slowing down for.', 'Read slowly. Live well.'],
      bold: ['Read the issue everyone talks about.', 'Stories with nerve.'],
      refined: ['Considered stories, beautifully told.', 'An edition worth keeping.'],
    },
    value: 'An independent publication with long-form stories, practical guides and photo essays, edited by people who care about the craft.',
    features: [
      { title: 'Long-form features', body: 'Reported stories that take the time to get the details right.', icon: 'layers' },
      { title: 'Practical guides', body: 'Recipes, techniques and how-tos you will actually use, tested before we print them.', icon: 'compass' },
      { title: 'Photo essays', body: 'Original photography that shows the people and places behind each story.', icon: 'star' },
      { title: 'Weekly letter', body: 'One thoughtful email every Sunday: the best of the issue and what we are reading.', icon: 'bell' },
      { title: 'Print edition', body: 'A quarterly print issue on uncoated paper, designed to be kept and shared.', icon: 'grid' },
      { title: 'Reader community', body: 'Events, swaps and conversations with the writers and makers we feature.', icon: 'users' },
    ],
    stats: [{ value: '48', label: 'issues published' }, { value: '120k', label: 'readers each month' }, { value: '4.8/5', label: 'average reader rating' }],
    steps: [
      { title: 'Subscribe', body: 'Choose the weekly letter, the print edition or both.' },
      { title: 'Read', body: 'New features every week, with the full archive open to members.' },
      { title: 'Join in', body: 'Send recipes and story tips, and meet the writers at reader events.' },
    ],
    faq: [
      { q: 'How often do you publish?', a: 'New stories every week online, a letter every Sunday and a print issue each quarter.' },
      { q: 'Can I read without subscribing?', a: 'Yes — a selection of stories is free each month; members read everything.' },
      { q: 'Do you ship the print edition internationally?', a: 'Yes, to most countries, with tracked delivery.' },
      { q: 'Do you accept contributions?', a: 'We welcome pitches from writers and photographers — see our contributor guide.' },
    ],
    quote: { quote: 'The one email I actually wait for each week — and the print issue never leaves my kitchen table.', role: 'Reader since the first issue' },
    tiers: [
      { name: 'Letter', price: 'Free', description: 'The Sunday email and selected stories.', features: ['Weekly letter', 'Five free stories a month', 'Reader events'] },
      { name: 'Member', price: '$6', description: 'Every story, every week.', features: ['Full archive', 'Member-only guides', 'Ad-free reading', 'Early event tickets'] },
      { name: 'Print + Member', price: '$18', description: 'The quarterly issue, delivered.', features: ['Everything in Member', 'Four print issues a year', 'Free shipping', 'Gift a friend one issue'] },
    ],
    cta: ['Get the next issue', 'Join readers who make time for good stories — the Sunday letter is free.'],
    primaryCta: 'Subscribe',
    nav: ['Stories', 'Guides', 'Print', 'About'],
  },
  creative: {
    headlines: {
      precise: ['Strategy, identity and digital — built together.', 'Brands that know what they stand for.'],
      warm: ['Ideas with a human touch.', 'We make brands people remember.'],
      bold: ['Make them look twice.', 'Loud ideas. Sharp execution.'],
      refined: ['Selected work, made with intent.', 'Design with a point of view.'],
    },
    value: 'An independent studio for brand identity, digital products and campaigns — small team, senior attention, measurable outcomes.',
    features: [
      { title: 'Brand strategy', body: 'Positioning, naming and messaging grounded in research.', icon: 'compass' },
      { title: 'Visual identity', body: 'Logos, type, color and systems that scale across every touchpoint.', icon: 'spark' },
      { title: 'Digital products', body: 'Websites and apps designed and built for real performance.', icon: 'cpu' },
      { title: 'Campaigns', body: 'Launch stories across social, film and out-of-home.', icon: 'play' },
      { title: 'Design systems', body: 'Component libraries and guidelines your team can run with.', icon: 'grid' },
      { title: 'Motion', body: 'Animation and interaction that give brands a pulse.', icon: 'refresh' },
    ],
    stats: [{ value: '60+', label: 'brands launched' }, { value: '12', label: 'industry awards' }, { value: '9 yrs', label: 'independent' }],
    steps: [
      { title: 'Discover', body: 'Workshops and research to find what makes you different.' },
      { title: 'Design', body: 'Concepts, refinement and a system built to last.' },
      { title: 'Launch', body: 'Assets, guidelines and support for a confident rollout.' },
    ],
    faq: [
      { q: 'What does a typical project cost?', a: 'Identity projects usually start from a defined fixed fee agreed after discovery.' },
      { q: 'How long does a rebrand take?', a: 'Most identity programs take 8–14 weeks.' },
      { q: 'Do you work with startups?', a: 'Yes — from pre-seed founders to established companies.' },
      { q: 'Where are you based?', a: 'We work remotely with clients worldwide.' },
    ],
    quote: { quote: 'They gave us a brand that finally matches the quality of what we build.', role: 'Founder, consumer technology company' },
    cta: ['Have a project in mind?', 'Tell us where you are headed — we reply within two working days.'],
    primaryCta: 'Start a project',
    nav: ['Work', 'Services', 'Studio', 'Contact'],
  },
  energy: {
    headlines: {
      precise: ['Train smarter. Recover faster.', 'Every session, measured.'],
      warm: ['Move more. Feel better.', 'Your crew is waiting.'],
      bold: ['No days off.', 'Go harder. Go further.'],
      refined: ['Performance, refined.', 'Built for the long run.'],
    },
    value: 'Coached programs, real-time tracking and a community that shows up — wherever you train.',
    features: [
      { title: 'Coached programs', body: 'Plans built by certified coaches that adapt to your progress.', icon: 'bolt' },
      { title: 'Live tracking', body: 'Pace, load and recovery synced from the devices you already wear.', icon: 'trend' },
      { title: 'Community challenges', body: 'Monthly challenges and leaderboards to keep momentum.', icon: 'users' },
      { title: 'Recovery built in', body: 'Smart rest days and mobility sessions to prevent burnout.', icon: 'heart' },
      { title: 'Events & meetups', body: 'Find races, sessions and meetups near you.', icon: 'pin' },
      { title: 'Progress you can feel', body: 'Benchmarks every four weeks show exactly how far you have come.', icon: 'chart' },
    ],
    stats: [{ value: '1.2M', label: 'sessions logged' }, { value: '18%', label: 'average performance gain in 12 weeks' }, { value: '300+', label: 'weekly meetups' }],
    steps: [
      { title: 'Set your goal', body: 'Pick an event, distance or strength target.' },
      { title: 'Follow the plan', body: 'Daily sessions that adapt to how you actually feel.' },
      { title: 'Hit your mark', body: 'Race day, PB or personal milestone — we get you there.' },
    ],
    faq: [
      { q: 'Is it for beginners?', a: 'Yes — plans scale from first sessions to elite training blocks.' },
      { q: 'Which devices sync?', a: 'Most popular watches and heart-rate monitors connect automatically.' },
      { q: 'Can I train without equipment?', a: 'Every plan includes bodyweight alternatives.' },
      { q: 'Is there a free trial?', a: 'Try any plan free for 14 days.' },
    ],
    quote: { quote: 'I took nine minutes off my half marathon and actually enjoyed the training block.', role: 'Member, amateur runner' },
    tiers: [
      { name: 'Free', price: '$0', description: 'Track sessions and join challenges.', features: ['Activity tracking', 'Community challenges'] },
      { name: 'Athlete', price: '$12', description: 'Coached plans that adapt.', features: ['Adaptive plans', 'Recovery insights', 'Device sync', 'Benchmarks'] },
      { name: 'Club', price: '$8', description: 'Per member, for teams and clubs.', features: ['Team dashboards', 'Group sessions', 'Coach tools'] },
    ],
    cta: ['Your next PB starts today', 'Try any plan free for 14 days.'],
    primaryCta: 'Start training',
    nav: ['Programs', 'Community', 'Events', 'Pricing'],
  },
  general: {
    headlines: {
      precise: ['Do more of what matters.', 'Simple, reliable, and built to last.'],
      warm: ['Made for people like you.', 'A better way to get things done.'],
      bold: ['Start something big.', 'Built different.'],
      refined: ['Thoughtfully made.', 'Quality, without compromise.'],
    },
    value: 'A focused product with clear benefits, honest pricing and support from real people.',
    features: [
      { title: 'Easy to start', body: 'Get going in minutes with guided setup.', icon: 'bolt' },
      { title: 'Reliable every day', body: 'Built to work consistently, with support when you need it.', icon: 'shield' },
      { title: 'Designed for you', body: 'Clear choices and sensible defaults, no clutter.', icon: 'sliders' },
      { title: 'Always improving', body: 'Regular updates shaped by customer feedback.', icon: 'refresh' },
      { title: 'Fair pricing', body: 'Transparent plans with no hidden fees.', icon: 'wallet' },
      { title: 'Human support', body: 'Real people who reply quickly and know the product.', icon: 'message' },
    ],
    stats: [{ value: '10k+', label: 'customers' }, { value: '4.8/5', label: 'average rating' }, { value: '24h', label: 'support response time' }],
    steps: [
      { title: 'Sign up', body: 'Create an account in under a minute.' },
      { title: 'Set it up', body: 'Follow the guided steps to make it yours.' },
      { title: 'See results', body: 'Track progress and get value from day one.' },
    ],
    faq: [
      { q: 'How do I get started?', a: 'Sign up online — setup takes just a few minutes.' },
      { q: 'Can I cancel anytime?', a: 'Yes, there are no long-term contracts.' },
      { q: 'Do you offer support?', a: 'Our team answers every message within one working day.' },
      { q: 'Is my data safe?', a: 'We encrypt data and never sell personal information.' },
    ],
    quote: { quote: 'It does exactly what it promises, and the support team is genuinely helpful.', role: 'Customer' },
    cta: ['Ready to get started?', 'Join today and see the difference for yourself.'],
    primaryCta: 'Get started',
    nav: ['Features', 'Pricing', 'About', 'Contact'],
  },
};

const LOGO_NAMES = ['Northline', 'Kestrel', 'Brightwater', 'Halden', 'Copperleaf', 'Lumen & Co', 'Fieldstone', 'Arcadia Labs', 'Westbrook', 'Solenne'];

function toneClass(a: Archetype): 'precise' | 'warm' | 'bold' | 'refined' {
  if (['neo-brutalist', 'playful-pop', 'bold-sport'].includes(a.id)) return 'bold';
  if (['quiet-luxury', 'gallery-avant', 'nordic-calm'].includes(a.id)) return 'refined';
  if (['editorial-warmth', 'soft-organic', 'retro-modern'].includes(a.id)) return 'warm';
  return 'precise';
}

function cleanOffering(spec: DesignSpec): string {
  const brand = spec.brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const appositive = spec.raw.match(new RegExp(`${brand}\\s*(?:,|—|–|-|:|is)\\s*(an?\\s+[^.;!?]{6,110})`, 'i'));
  let offering = appositive ? appositive[1] : spec.offering;
  offering = offering
    .replace(/^(please\s+)?(design|create|build|make|we need|i need|i want|produce|generate)\s+(me\s+)?/i, '')
    .replace(/^(a|an|the)\s+(complete\s+|full\s+)?(brand identity|landing page|website|logo|dashboard|app|poster|deck|campaign|design system)(\s+and\s+[a-z ]+)?\s+for\s+/i, '')
    .replace(new RegExp(`^${brand}\\s*,?\\s*`, 'i'), '')
    .trim();
  if (!/^(an?|the)\s/i.test(offering) && offering.length > 0) offering = `a ${offering.charAt(0).toLowerCase()}${offering.slice(1)}`;
  return offering.replace(/[.,;:\s]+$/, '');
}

export function generateContent(spec: DesignSpec, archetype: Archetype): PageContent {
  const group: Group = GROUP_OF[spec.industry] ?? 'general';
  const bank = BANKS[group];
  const tone = toneClass(archetype);
  const rand = mulberry32(seedFrom(spec.raw + archetype.id));
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const offering = cleanOffering(spec);
  const headline = pick(bank.headlines[tone]);
  const audience = spec.audience !== 'general audience' ? spec.audience.replace(/[.,;]+$/, '') : '';
  const subhead = offering && offering.length > 8 ? `${spec.brandName} is ${offering}. ${bank.value}` : bank.value;

  // Only businesses that sell plans get a pricing section; restaurants, studios and shops don't.
  const tiers: PricingTier[] = (bank.tiers ?? []).map((t, i) => ({
    ...t,
    period: /^\$\d/.test(t.price) && t.price !== '$0' ? (group === 'care' && i === 0 ? '/ session' : '/ month') : '',
    cta: t.price === 'Custom' ? 'Talk to sales' : t.price === '$0' || /^free$/i.test(t.price) ? (group === 'publishing' ? 'Sign up free' : 'Start free') : group === 'publishing' ? 'Subscribe' : 'Choose plan',
    highlighted: i === 1,
  }));

  const workCats = group === 'creative' || spec.deliverables.includes('portfolio') ? ['Brand identity', 'Digital product', 'Campaign', 'Editorial', 'Packaging', 'Motion'] : ['Case study', 'Project', 'Launch', 'Research', 'Program', 'Initiative'];
  const workTitles = ['Northern Light', 'Field Notes', 'Common Ground', 'Second Nature', 'Open Studio', 'Quiet Hours'];
  const works: Work[] = workTitles.map((t, i) => ({
    title: t,
    category: workCats[i % workCats.length],
    year: String(2026 - Math.floor(i / 2)),
    summary: [
      'Identity system and launch campaign for a design-led hospitality group.',
      'Research-led redesign of a field-service app used daily by 3,000 technicians.',
      'Community platform and visual language for a city-wide civic program.',
      'Packaging and retail identity for a natural skincare range.',
      'Editorial website and type system for an independent publisher.',
      'Motion identity and social toolkit for a music festival.',
    ][i],
  }));

  const positioning = offering && offering.length > 8 && offering.length < 90 ? `${offering.charAt(0).toUpperCase()}${offering.slice(1)}` : headline.replace(/\.$/, '');
  return {
    brand: spec.brandName,
    tagline: positioning,
    navLinks: bank.nav,
    heroEyebrow: audience ? `For ${audience}` : `${archetype.tags[0][0].toUpperCase()}${archetype.tags[0].slice(1)} ${spec.industry === 'general' ? 'by design' : spec.industry.replace('-', ' ')}`,
    heroHeadline: headline,
    heroSubhead: subhead,
    primaryCta: bank.primaryCta,
    secondaryCta: group === 'tech' || group === 'finance' ? 'See how it works' : group === 'creative' || group === 'spaces' ? 'View work' : group === 'publishing' ? 'Read a free story' : 'Learn more',
    proofLabel: group === 'retail' || group === 'hospitality' ? 'As featured by' : group === 'publishing' ? 'As recommended by' : 'Trusted by teams at',
    logos: [...LOGO_NAMES].sort(() => rand() - 0.5).slice(0, 6),
    featuresHeading: group === 'creative' ? 'What we do' : group === 'hospitality' ? 'Why guests come back' : group === 'publishing' ? 'Inside every issue' : 'Everything you need, nothing you don’t',
    featuresIntro: bank.value,
    features: bank.features,
    stats: bank.stats,
    stepsHeading: 'How it works',
    steps: bank.steps,
    testimonial: { quote: bank.quote.quote, name: bank.quote.role.split(',')[0], role: bank.quote.role },
    pricingHeading: group === 'care' ? 'Simple, transparent pricing' : group === 'publishing' ? 'Choose how you read' : 'Plans that grow with you',
    pricing: tiers,
    faqHeading: 'Questions, answered',
    faq: bank.faq,
    ctaHeading: bank.cta[0],
    ctaBody: bank.cta[1],
    footerNote: `© ${new Date().getFullYear()} ${spec.brandName}. All rights reserved.`,
    works,
    product: {
      name: `${spec.brandName} ${group === 'retail' ? 'Everyday Edition' : 'Signature Set'}`,
      price: group === 'retail' ? '$89' : '$129',
      description: bank.value,
      options: group === 'retail' ? ['Sand', 'Ink', 'Moss'] : ['Standard', 'Plus', 'Pro'],
      details: bank.features.slice(0, 4).map((f) => `${f.title}: ${f.body}`),
    },
    records: RECORDS[spec.industry === 'logistics' ? 'logistics' : group] ?? RECORDS.general,
    voice: `${tone} — ${archetype.tags.slice(0, 3).join(', ')}`,
  };
}

/** Merges partial (e.g. LLM-written) content over deterministic defaults, keeping types sane. */
export function mergeContent(base: PageContent, partial: Partial<PageContent> | undefined): PageContent {
  if (!partial || typeof partial !== 'object') return base;
  const out: PageContent = { ...base };
  for (const [k, v] of Object.entries(partial)) {
    const key = k as keyof PageContent;
    if (v === undefined || v === null) continue;
    const baseVal = base[key];
    if (Array.isArray(baseVal)) {
      if (Array.isArray(v) && v.length > 0) (out as unknown as Record<string, unknown>)[key] = v;
    } else if (typeof baseVal === 'string') {
      if (typeof v === 'string' && v.trim()) (out as unknown as Record<string, unknown>)[key] = v.trim();
    } else if (typeof baseVal === 'object' && typeof v === 'object') {
      (out as unknown as Record<string, unknown>)[key] = { ...(baseVal as object), ...(v as object) };
    }
  }
  return out;
}
