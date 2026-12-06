// Writes composed landing pages for the layout audit: DI's own content for several briefs, plus a stress pass with
// long words, long prices and long names, in every direction.
import fs from 'node:fs';
import { planDesign } from '../lib/engine/engine.mjs';
import { compose } from '../lib/compose/index';
const out = process.argv[2];
const briefs = ['Landing page for Brightside Dental, a family dental clinic in Austin', 'Wedding photography studio in Lahore called Mehndi & Co', 'Ledgerly, an AI bookkeeping app for freelancers', 'Casa Verde, a boutique hotel in Lisbon', 'Clearwater, a nonprofit bringing clean water to villages in Sindh'];
const stress = { hero: { headline: 'Extraordinarily comprehensive bookkeeping for internationalisation', stats: [{ value: 'Rs 1,250,000', label: 'raised by the community this year' }, { value: '48h', label: 'x' }, { value: '99.99%', label: 'uptime' }] }, proof: { label: 'Trusted by', names: ['Northwind Logistics Group', 'Acme', 'Lakeside Community Health', 'Q', 'The Very Long Name Company'] }, stats: { title: 'Characteristically uncompromising numbers', items: [{ value: 'Rs 650,000', label: 'a' }, { value: '12', label: 'b' }, { value: '8 weeks', label: 'c' }, { value: '2019', label: 'd' }] }, pricing: { eyebrow: 'Pricing', title: 'Investment', intro: 'Simple.', plans: [{ name: 'Intimate', price: 'Rs 280,000', period: '/wedding', desc: 'x', features: ['a', 'b'], cta: 'Book' }, { name: 'Classic', price: 'Rs 1,420,000', period: '/wedding', desc: 'x', features: ['a'], cta: 'Book', featured: true }, { name: 'Legacy', price: 'Rs 650,000', period: '/wedding', desc: 'x', features: ['a'], cta: 'Book' }] }, steps: { eyebrow: 'How', title: 'Three steps', items: [{ title: 'Receive your beautifully edited images', body: 'Short.' }, { title: 'Book', body: 'A much longer body that runs onto several lines so the columns have to line up properly with each other.' }, { title: 'Relax', body: 'Medium length body text here.' }] } };
let n = 0;
for (const brief of briefs) {
  const plan = planDesign(brief);
  for (const c of plan.concepts) {
    fs.writeFileSync(`${out}/p${n}-${c.archetypeId}.html`, compose('landing', plan, c, brief, null).html);
    fs.writeFileSync(`${out}/s${n++}-${c.archetypeId}.html`, compose('landing', plan, c, brief, stress).html);
  }
}
// Graphics: every fixed-canvas format for a few briefs, in each direction (named g*, audited at their own width).
let g = 0;
const gBriefs = ['Brewlab, a specialty coffee roaster in Lahore, launching an Ethiopian single origin', 'Ledgerly, an AI bookkeeping app for freelancers, new invoicing feature', 'Harbour Lights, a three-day music festival in Karachi'];
for (const brief of gBriefs) {
  const plan = planDesign(brief);
  for (const c of plan.concepts) for (const kind of ['social', 'story', 'poster', 'cover', 'thumbnail', 'linkpreview', 'carousel', 'deck']) fs.writeFileSync(`${out}/g${g++}-${kind}-${c.archetypeId}.html`, compose(kind, plan, c, brief, null).html);
}
// Photo-led posts take a different layout per direction (split, overlay, framed): render each direction found across
// a spread of briefs with a long headline and three details, so every layout is checked at its worst.
const photoPost = { visual: 'photo', eyebrow: 'New single origin', headline: 'Yirgacheffe Konga roasted fresh every single Thursday morning', highlight: 'every single Thursday', sub: 'Jasmine, citrus and a honeyed body from a small-lot Ethiopian washing station.', cta: 'Order your bag', handle: '@brewlab', imagePrompt: 'coffee beans', details: ['Roasted in Lahore', 'Rs 1,850 for 250 g', 'brewlab.pk'] };
const seen = new Set<string>();
for (const brief of [...gBriefs, ...briefs, 'Pulse, a running club app', 'Saffron Table, a quiet fine-dining restaurant in Dubai', 'Fernhouse, a plant shop in Oslo', 'Velo Labs, an AI bike fitting studio', 'Civic Line, the city bus service of Leeds'])
  for (const mode of ['light', 'dark'] as const)
    for (const c of planDesign(brief, { mode }).concepts) {
      if (seen.has(c.archetypeId)) continue;
      seen.add(c.archetypeId);
      const plan = planDesign(brief, { mode });
      for (const kind of ['social', 'story', 'poster', 'cover', 'thumbnail', 'linkpreview']) fs.writeFileSync(`${out}/g${g++}-${kind}-photo-${c.archetypeId}.html`, compose(kind, plan, c, `${brief}. Rs 1,850 for 250 g`, photoPost).html);
    }
console.log(`${n * 2} pages and ${g} graphics (photo posts in ${seen.size} directions) in ${out}`);
