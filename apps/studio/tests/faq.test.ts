// The landing page FAQ: every answer is plain text search engines can read, and the copy keeps the house style.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAQS, faqJsonLd } from '../lib/faq';

test('FAQ structured data lists every question with its answer', () => {
  const ld = faqJsonLd() as { '@type': string; mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  assert.equal(ld['@type'], 'FAQPage');
  assert.equal(ld.mainEntity.length, FAQS.length);
  ld.mainEntity.forEach((q, i) => {
    assert.equal(q.name, FAQS[i].q);
    assert.ok(q.acceptedAnswer.text.length > 40, `answer ${i + 1} is too thin`);
  });
});

test('FAQ copy has no em dashes and unique questions', () => {
  const all = FAQS.map((f) => f.q + ' ' + f.a).join(' ');
  assert.ok(!all.includes('—'), 'no em dashes');
  assert.equal(new Set(FAQS.map((f) => f.q)).size, FAQS.length);
  for (const f of FAQS) if (f.link) assert.ok(/^(\/|https:\/\/)/.test(f.link.href), `bad link ${f.link.href}`);
});
