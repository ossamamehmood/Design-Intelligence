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
  for (const c of plan.concepts) for (const kind of ['social', 'story', 'poster', 'carousel', 'deck']) fs.writeFileSync(`${out}/g${g++}-${kind}-${c.archetypeId}.html`, compose(kind, plan, c, brief, null).html);
}
console.log(`${n * 2} pages and ${g} graphics in ${out}`);
