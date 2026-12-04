import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, feedbackIssueUrl, learnedSkillWeight, parseIssueEvents, sanitizeEvent, globalPreferenceWeights } from '../src/learning/collective.js';

test('feedback events are validated and anonymised', () => {
  assert.equal(sanitizeEvent({ rating: 7 }), null);
  assert.equal(sanitizeEvent({ rating: 'great' }), null);
  const ev = sanitizeEvent({
    rating: 2, source: 'studio', job: 'landing-page', skills: ['hallmark', 'hallmark', '../../etc/passwd', 'impeccable'],
    tags: ['too-generic', 'not-a-tag'], hue: 400, qa: 140,
    note: 'Mail me at jane@acme.com, see https://acme.com/x, file /Users/jane/brief.pdf, key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789',
  })!;
  assert.deepEqual(ev.skills, ['hallmark', 'impeccable']);
  assert.deepEqual(ev.tags, ['too-generic']);
  assert.equal(ev.hue, 40);
  assert.equal(ev.qa, 100);
  assert.doesNotMatch(ev.note!, /jane@|acme\.com\/x|\/Users\/jane|sk-ant-api03-abc/);
});

test('aggregation is Bayesian, bounded and capped per source', () => {
  const loved = Array.from({ length: 30 }, (_, i) => ({ rating: 5, skills: ['hallmark'], sid: `aaaa${String(i).padStart(4, '0')}` }));
  const hated = Array.from({ length: 30 }, (_, i) => ({ rating: 1, skills: ['bland-skill'], sid: `bbbb${String(i).padStart(4, '0')}` }));
  const m = aggregate([...loved, ...hated]);
  assert.ok(m.skills.hallmark.weight > 1 && m.skills.hallmark.weight <= 1.3);
  assert.ok(m.skills['bland-skill'].weight < 1 && m.skills['bland-skill'].weight >= 0.75);
  // One evidence point barely moves anything.
  const one = aggregate([{ rating: 5, skills: ['new-skill'] }, { rating: 3, skills: ['x'] }, { rating: 3, skills: ['x'] }]);
  assert.ok(Math.abs(one.skills['new-skill'].weight - 1) < 0.1);
  // A single source flooding 500 five-star ratings is capped at 25.
  const flood = aggregate(Array.from({ length: 500 }, () => ({ rating: 5, skills: ['spam'], sid: 'deadbeefdeadbeef' })));
  assert.equal(flood.events, 25);
});

test('recurring complaints on low ratings become lessons', () => {
  const evs = Array.from({ length: 5 }, () => ({ rating: 2, tags: ['too-generic', 'weak-type'] }));
  const m = aggregate([...evs, { rating: 5, tags: ['great-type'] }]);
  const tags = m.lessons.map((l) => l.tag).sort();
  assert.deepEqual(tags, ['too-generic', 'weak-type']);
  assert.ok(m.lessons.every((l) => l.rule.length > 20));
});

test('share links round-trip through a GitHub issue body', () => {
  const ev = sanitizeEvent({ rating: 4, job: 'poster', tags: ['great-color'] })!;
  const url = new URL(feedbackIssueUrl(ev, 'owner/repo'));
  assert.equal(url.hostname, 'github.com');
  assert.equal(url.searchParams.get('labels'), 'di-feedback');
  const parsed = parseIssueEvents(url.searchParams.get('body')!);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].rating, 4);
  assert.deepEqual(parsed[0].tags, ['great-color']);
  assert.deepEqual(parseIssueEvents('```di-feedback\n{not json}\n```'), []);
});

test('learned model feeds the router and concept priors', () => {
  const m = aggregate(Array.from({ length: 20 }, (_, i) => ({ rating: i % 2 ? 5 : 4, skills: ['hallmark'], archetype: 'editorial-warmth', sid: `cccc${String(i).padStart(4, '0')}` })).concat(Array.from({ length: 20 }, (_, i) => ({ rating: 2, archetype: 'neo-brutal', sid: `dddd${String(i).padStart(4, '0')}` }))));
  assert.ok(learnedSkillWeight('Hallmark', m) > 1);
  assert.equal(learnedSkillWeight('unknown', m), 1);
  const prefs = globalPreferenceWeights(m);
  assert.ok(prefs.archetypes['editorial-warmth'] > 0 && prefs.archetypes['neo-brutal'] < 0);
});
