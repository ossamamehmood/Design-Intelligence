import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectIntent, findTarget, labelledCopy } from '../src/skills/intent.js';
import { DIRuntime } from '../src/core/runtime.js';
import { invokeTool } from '../src/core/invoke.js';
import { TOOLS } from '../src/core/tools.js';
import { toOpenAPI } from '../src/interop/schemas.js';

test('intent: one line routes to the right job (18 real requests)', () => {
  const cases: Array<[string, string]> = [
    ['Design a landing page for Northwind, a freight visibility platform. Teal, dark, with a 3D globe hero.', 'design_project'],
    ['Make my pricing page less generic: output/site/pricing.html', 'fix'],
    ['audit ./output/demo/index.html for WCAG AAA contrast', 'audit'],
    ['Create a 9:16 story video announcing our launch, brand color #E11D48', 'motion_video'],
    ['I need a logo for Kitebird', 'logo'],
    ['Brand identity and website for Kitebird, a kite-surf school', 'design_project'],
    ['colour palette for a calm wellness app, sage', 'palette'],
    ['font pairing for an editorial food magazine', 'type_system'],
    ['design tokens for Pulse in Tailwind, #5A5CFF', 'tokens'],
    ['a bouncy spring easing for our toggle', 'spring'],
    ['motion system for a playful kids app', 'motion_system'],
    ['show me creative directions for a boutique hotel', 'directions'],
    ['which skills should I use for a premium SaaS dashboard?', 'skill_plan'],
    ['make a 3D orb scene for our hero, purple, with a video loop', 'scene_3d'],
    ['what can you do?', 'capabilities'],
    ['Fieldnote — a slow-living magazine about craft and food', 'design_project'],
    ['critique https://example.com/landing.html', 'critique'],
    ['make the onboarding animations feel smooth and delightful', 'motion_system'],
  ];
  for (const [request, kind] of cases) assert.equal(detectIntent(request).kind, kind, request);
});

test('intent: every value the user typed is carried through verbatim', () => {
  const i = detectIntent('Design a landing page for Northwind, teal, dark, 3D globe hero, headline "Every container, one clear view", cta "Book a demo"');
  assert.equal(i.args.brand_color, '#0F766E');
  assert.equal(i.args.mode, 'dark');
  assert.equal(i.args.hero_visual, '3d');
  assert.deepEqual(i.args.content, { heroHeadline: 'Every container, one clear view', primaryCta: 'Book a demo' });
  assert.equal(detectIntent('Create a story video, brand color #E11D48').args.brand_color, '#E11D48');
  assert.equal(detectIntent('make a 3D orb scene with a video loop').args.video, true);
  assert.deepEqual(labelledCopy('headline: Every container, one clear view. More text'), { heroHeadline: 'Every container, one clear view' });
  assert.equal(findTarget('fix C:\\sites\\shop\\index.html please'), 'C:\\sites\\shop\\index.html');
  assert.equal(findTarget('audit https://example.com/a.html.'), 'https://example.com/a.html');
  assert.equal(detectIntent('a bouncy spring').args.preset, 'bouncy');
  assert.deepEqual(detectIntent('spring with stiffness 260 and damping 20').args, { stiffness: 260, damping: 20 });
});

test('intent: missing essentials are reported, never guessed', () => {
  const i = detectIntent('make my pricing page less generic');
  assert.equal(i.kind, 'fix');
  assert.ok(i.missing.some((m) => /page to check/.test(m)));
});

test('di_do: dry run, missing-target guidance and a real run through the shared tool layer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-do-'));
  fs.mkdirSync(path.join(dir, 'data', 'public'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'data', 'public', 'skill-registry.json'), '[]');
  const rt = new DIRuntime(dir);
  const caller = { transport: 'cli' as const, remote: false };
  try {
    const dry = await invokeTool('di_do', { request: 'landing page for Northwind, teal, 3D globe hero', dry_run: true }, { rt, caller });
    const d = dry.data as { understood: { intent: string }; args: Record<string, unknown> };
    assert.equal(d.understood.intent, 'design_project');
    assert.equal(d.args.hero_visual, '3d');

    const missing = await invokeTool('di_do', { request: 'make my pricing page less generic' }, { rt, caller });
    assert.equal(missing.isError, undefined, 'asking for what is missing is not an error');
    assert.match(missing.summary, /need the page to check/);

    const run = await invokeTool('di_do', { request: 'a snappy spring for our buttons' }, { rt, caller });
    const r = run.data as { ran: { tool: string }; result: { easing: string } };
    assert.equal(r.ran.tool, 'di_spring_easing');
    assert.match(r.result.easing, /^linear\(/);
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('di_do is the first tool and remote OpenAPI stays within the 30-action GPT limit', () => {
  assert.equal(TOOLS[0].name, 'di_do');
  const ops = Object.keys((toOpenAPI('http://localhost', { auth: true, caller: { transport: 'rest', remote: true } }) as { paths: Record<string, unknown> }).paths).length;
  assert.ok(ops <= 30, `${ops} operations`);
});
