/**
 * Every script DI puts into a design must run. These scripts live inside TypeScript template strings, where a
 * backslash is easy to lose (`\/` becomes `/`, and a regex like /https:\/\// silently turns into a comment that
 * swallows the rest of the script). This compiles every inline script of every composed format, of an agent design
 * after DI finishes it, and of the Studio's preview bridge.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { compose, COMPOSABLE } from '../lib/compose';
import { IMAGE_LOADER } from '../lib/compose/kit';
import { finishAgentHtml, SAFETY_NET } from '../lib/prompt';
import { bridgeScript } from '../lib/client/bridge';
import { shaderRuntimeJs } from '../lib/engine/engine.mjs';

function scripts(html: string): string[] {
  const out: string[] = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) if (!/\bsrc=|type="(application\/(ld\+)?json|importmap|module)"/i.test(m[1]) && m[2].trim()) out.push(m[2]);
  return out;
}
const compiles = (where: string, html: string) => {
  for (const [i, code] of scripts(html).entries()) {
    try {
      new vm.Script(code);
    } catch (e) {
      assert.fail(`${where}, script ${i + 1}: ${(e as Error).message}\n${code.slice(0, 200)}`);
    }
  }
};

test('the photo loader, the safety net, the preview bridge and the shader runtime all compile', () => {
  compiles('IMAGE_LOADER', IMAGE_LOADER);
  assert.match(IMAGE_LOADER, /\/\^https:\\\/\\\/image\\\.pollinations\\\.ai\\\/\//, 'the regex keeps its escapes');
  compiles('SAFETY_NET', SAFETY_NET);
  compiles('bridge', bridgeScript('https://di-studio.vercel.app'));
  new vm.Script(shaderRuntimeJs());
});

test('every composed format ships scripts that run', async () => {
  const { planDesign } = await import('../lib/engine/engine.mjs');
  const plan = planDesign('Brewlab, a specialty coffee roaster in Lahore. Warm, editorial, real photos of the roastery.');
  for (const kind of COMPOSABLE) for (const concept of plan.concepts) compiles(`${kind}/${concept.id}`, compose(kind, plan, concept, 'Brewlab, a specialty coffee roaster in Lahore', null).html);
});

test('an agent design keeps working scripts after DI finishes it', async () => {
  const { planDesign } = await import('../lib/engine/engine.mjs');
  const plan = planDesign('Brewlab coffee');
  const html = '<!DOCTYPE html><html><head><style>body{margin:0}</style></head><body><img data-di-photo="roastery at dawn" alt="Roastery"><script>document.body.dataset.ok="1"</script></body></html>';
  compiles('agent', finishAgentHtml(html, plan.concepts[0]));
});
