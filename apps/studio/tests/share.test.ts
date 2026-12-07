// Share links: encryption round trip, and the whole flow through the real routes on the in-memory store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seal, open, newKey, keyFromHash, links } from '../lib/client/share';
import { POST as create } from '../app/api/share/route';
import { GET as read, DELETE as remove } from '../app/api/share/[id]/route';
import { GET as listC, POST as addC } from '../app/api/share/[id]/comments/route';
import { memoryBackend, useBackend } from '../lib/shareStore';

const json = (url: string, method: string, body?: unknown) => new Request(`http://localhost${url}`, { method, headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}` }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

test('a design seals and opens with its key, and nothing else opens it', async () => {
  const key = newKey();
  const html = `<!doctype html><h1>Halden</h1>${'<p>glaze</p>'.repeat(500)}`;
  const c = await seal({ v: 1, title: 'Halden', kind: 'Instagram post', html }, key);
  assert.ok(c.length < html.length / 4, 'compressed before encryption');
  assert.ok(!c.includes('Halden'));
  assert.equal((await open<{ html: string }>(c, key)).html, html);
  await assert.rejects(open(c, newKey()));
  const bad = c.slice(0, 40) + (c[40] === 'A' ? 'B' : 'A') + c.slice(41);
  await assert.rejects(open(bad, key));
  assert.equal(keyFromHash(`#k=${key}`), key);
  assert.equal(keyFromHash('#k=short'), null);
  assert.deepEqual(links('https://di.example', 'abcdefABCDEF', key), { review: `https://di.example/s/abcdefABCDEF#k=${key}`, live: `https://di.example/p/abcdefABCDEF#k=${key}` });
});

test('share, read, comment and remove through the routes; only the owner can remove', async () => {
  useBackend(memoryBackend());
  const key = newKey();
  const design = await seal({ v: 1, title: 'Poster', kind: 'Poster', html: '<h1>Salt Static</h1>' }, key);
  const r = await create(json('/api/share', 'POST', { design, width: 1080, height: 1350 }));
  assert.equal(r.status, 200);
  const { id, owner } = (await r.json()) as { id: string; owner: string };
  assert.match(id, /^[A-Za-z0-9]{12}$/);

  const got = (await (await read(json(`/api/share/${id}`, 'GET'), ctx(id))).json()) as any;
  assert.equal(got.meta.width, 1080);
  assert.equal(got.meta.owner, undefined, 'the owner hash never leaves the server');
  assert.equal((await open<{ html: string }>(got.design, key)).html, '<h1>Salt Static</h1>');

  const c = await addC(json(`/api/share/${id}/comments`, 'POST', { comment: await seal({ name: 'Mara', text: 'Bigger date', x: 40, y: 70 }, key) }), ctx(id));
  assert.equal(c.status, 200);
  const list = (await (await listC(json(`/api/share/${id}/comments`, 'GET'), ctx(id))).json()) as any;
  assert.equal(list.comments.length, 1);
  assert.equal((await open<{ text: string }>(list.comments[0].cipher, key)).text, 'Bigger date');

  assert.equal((await addC(json(`/api/share/${id}/comments`, 'POST', { comment: 'not base64url!' }), ctx(id))).status, 400);
  assert.equal((await create(json('/api/share', 'POST', { design: 'x'.repeat(2_000_000), width: 1080, height: 1350 }))).status, 413);
  assert.equal((await read(json('/api/share/../../etc', 'GET'), ctx('../../etc'))).status, 404);

  assert.equal((await remove(json(`/api/share/${id}`, 'DELETE', { owner: 'someone-else-entirely' }), ctx(id))).status, 403);
  assert.equal((await remove(json(`/api/share/${id}`, 'DELETE', { owner }), ctx(id))).status, 200);
  assert.equal((await read(json(`/api/share/${id}`, 'GET'), ctx(id))).status, 404);
  assert.equal(((await (await listC(json(`/api/share/${id}/comments`, 'GET'), ctx(id))).json()) as any).comments.length, 0);
});

test('the GitHub store creates its own branch with builds off, then writes, reads, lists and deletes', async () => {
  const http = await import('node:http');
  const files = new Map<string, string>();
  let branch = false;
  const calls: string[] = [];
  const srv = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const u = new URL(req.url!, 'http://x');
      calls.push(`${req.method} ${u.pathname}`);
      const send = (s: number, v?: unknown, raw = false) => { res.writeHead(s, { 'content-type': raw ? 'text/plain' : 'application/json' }); res.end(raw ? String(v) : JSON.stringify(v ?? {})); };
      const m = /^\/repos\/o\/r\/(.*)$/.exec(u.pathname)!;
      const rest = m[1];
      if (rest === 'branches/di-shares') return send(branch ? 200 : 404);
      if (rest === 'git/trees') { assert.match(body, /deploymentEnabled/); return send(201, { sha: 't1' }); }
      if (rest === 'git/commits') { assert.deepEqual(JSON.parse(body).parents, []); return send(201, { sha: 'c1' }); }
      if (rest === 'git/refs') { branch = true; return send(201); }
      const path = rest.replace(/^contents\//, '');
      if (req.method === 'PUT') { if (!branch) return send(404); files.set(path, Buffer.from(JSON.parse(body).content, 'base64').toString()); return send(201); }
      if (req.method === 'DELETE') { files.delete(path); return send(200); }
      if (files.has(path)) return req.headers.accept?.includes('raw') ? send(200, files.get(path), true) : send(200, { sha: 's' + path.length });
      const kids = [...files.keys()].filter((k) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'));
      return kids.length ? send(200, kids.map((k) => ({ name: k.slice(path.length + 1), type: 'file' }))) : send(404);
    });
  });
  await new Promise<void>((r) => srv.listen(0, r));
  const port = (srv.address() as { port: number }).port;
  process.env.DI_SHARE_API = `http://127.0.0.1:${port}`;
  process.env.DI_SHARE_REPO = 'o/r';
  try {
    const store = await import(`../lib/shareStore?gh=${port}`);
    store.useBackend(store.githubBackend('tok'));
    const m = await store.createShare({ width: 1200, height: null, comments: true }, 'CIPHERTEXT_abc', 'owner-key-123456789');
    assert.ok(m && branch, 'branch made on first write');
    assert.equal((await store.readShare(m.id))?.design, 'CIPHERTEXT_abc');
    assert.ok(await store.addComment(m.id, 'COMMENT_cipher_1'));
    assert.equal((await store.listComments(m.id))[0].cipher, 'COMMENT_cipher_1');
    assert.equal(await store.deleteShare(m.id, 'wrong-owner-key-xx'), 'forbidden');
    assert.equal(await store.deleteShare(m.id, 'owner-key-123456789'), 'ok');
    assert.equal(files.size, 0);
    assert.equal(calls.filter((c) => c.includes('git/refs')).length, 1);
  } finally {
    srv.close();
    delete process.env.DI_SHARE_API;
    delete process.env.DI_SHARE_REPO;
  }
});
