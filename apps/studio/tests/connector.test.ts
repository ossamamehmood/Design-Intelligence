// The connector: saved designs by id, and the open sign-in some apps insist on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { loadDesign, saveDesign } from '../lib/mcpStore';
import { memoryBackend, useBackend } from '../lib/shareStore';
import { handleRpc } from '../lib/mcpServer';
import { GET, POST } from '../app/api/oauth/[step]/route';
import { redirectOk, sign, verify } from '../lib/oauth';

useBackend(memoryBackend());
const HTML = '<!DOCTYPE html><html><body><h1>Crumb and Co</h1></body></html>';

test('a saved design opens by its id or either link, and not with the wrong key', async () => {
  const s = (await saveDesign('https://di.test', { title: 't', kind: 'poster', html: HTML }, { width: 1080, height: 1350 }))!;
  for (const ref of [s.design_id, s.preview_url, s.edit_url]) assert.equal((await loadDesign(ref))?.html, HTML);
  assert.equal(await loadDesign(`${s.design_id.split('.')[0]}.${'A'.repeat(43)}`), null);
  const r = (await handleRpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_design', arguments: { design_id: s.design_id } } }, new Request('https://di.test/mcp'))) as any;
  assert.equal(r.result.content[0].text, HTML);
});

const ctx = (step: string) => ({ params: Promise.resolve({ step }) });
const post = (step: string, body: string, type = 'application/x-www-form-urlencoded') => POST(new Request(`https://di.test/oauth/${step}`, { method: 'POST', headers: { 'content-type': type }, body }), ctx(step));

test('register, connect and get a token without an account', async () => {
  const redirect = 'https://chatgpt.com/connector_platform_oauth_redirect';
  const reg = await post('register', JSON.stringify({ redirect_uris: [redirect] }), 'application/json');
  assert.equal(reg.status, 201);
  const { client_id } = (await reg.json()) as { client_id: string };
  const verifier = crypto.randomBytes(32).toString('base64url');
  const q = new URLSearchParams({ client_id, redirect_uri: redirect, response_type: 'code', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', state: 'xyz' });
  const page = await GET(new Request(`https://di.test/oauth/authorize?${q}`), ctx('authorize'));
  assert.ok((await page.text()).includes('chatgpt.com'));
  const go = await post('authorize', q.toString());
  assert.equal(go.status, 303);
  const back = new URL(go.headers.get('location')!);
  assert.equal(back.searchParams.get('state'), 'xyz');
  const grant = { grant_type: 'authorization_code', code: back.searchParams.get('code')!, redirect_uri: redirect, code_verifier: verifier };
  assert.equal((await post('token', new URLSearchParams({ ...grant, code_verifier: 'wrong' }).toString())).status, 400);
  const tok = (await (await post('token', new URLSearchParams(grant).toString())).json()) as { access_token: string };
  assert.ok(tok.access_token);
});

test('a code only goes to a registered, safe address', async () => {
  assert.equal(redirectOk('javascript:alert(1)'), false);
  assert.equal(redirectOk('http://evil.example/cb'), false);
  assert.equal(redirectOk('cursor://anysphere.cursor-mcp/oauth/callback'), true);
  const q = new URLSearchParams({ client_id: sign('client', { uris: ['https://a.example/cb'] }, 60), redirect_uri: 'https://b.example/cb', response_type: 'code', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' });
  assert.equal((await GET(new Request(`https://di.test/oauth/authorize?${q}`), ctx('authorize'))).status, 400);
  assert.equal(verify('code', sign('client', {}, 60)), null, 'one kind of token is not another');
});
