// The .di design file: what is saved comes back, and anything else is refused with a plain reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDiFile, toDiFile } from '../lib/client/diFile';
import type { Project } from '../lib/client/store';

const project: Project = {
  id: 'p1', title: 'Brewlab', brief: 'A coffee roaster', kind: 'landing', concept: 1, theme: 'dark', brandColor: '#c2410c', updatedAt: 1,
  versions: [{ id: 'v1', at: 1, html: '<!doctype html><h1>One</h1>', note: 'First', did: 'abc123abc123' }, { id: 'v2', at: 2, html: '<!doctype html><h1>Two</h1>', note: 'Refined', content: { agent: true } }],
};

test('a design saved as .di opens again with its history', () => {
  const got = parseDiFile(toDiFile(project));
  assert.ok('design' in got);
  assert.equal(got.design.title, 'Brewlab');
  assert.equal(got.design.theme, 'dark');
  assert.equal(got.design.brandColor, '#c2410c');
  assert.deepEqual(got.design.versions.map((v) => v.note), ['First', 'Refined']);
  assert.deepEqual(got.design.versions[1].content, { agent: true });
});

test('other files and broken .di files are refused', () => {
  for (const bad of ['<html></html>', '{"a":1}', JSON.stringify({ format: 'di-design', version: 1, design: { versions: [] } }), JSON.stringify({ format: 'di-design', version: 9, design: {} })]) {
    assert.ok('error' in parseDiFile(bad), bad.slice(0, 40));
  }
  const odd = parseDiFile(JSON.stringify({ format: 'di-design', version: 1, design: { brandColor: 'url(x)', concept: 99, plan: { concept: 1 }, versions: [{ html: '<p>x</p>' }] } }));
  assert.ok('design' in odd);
  assert.deepEqual([odd.design.brandColor, odd.design.concept, odd.design.plan, odd.design.title], [undefined, 0, undefined, 'Design']);
});
