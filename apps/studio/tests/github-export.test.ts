// Export to a new GitHub repository: the calls DI makes with the visitor's token, against a stand-in GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportToGitHub, repoName } from '../lib/client/github';

function fakeGitHub(opts: { exists?: boolean; badToken?: boolean } = {}) {
  const calls: Array<{ method: string; path: string; body?: any; auth?: string }> = [];
  const files = new Map<string, string>();
  const f = (async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname;
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body, auth: (init.headers as Record<string, string>)?.authorization });
    const res = (s: number, v: unknown = {}) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json' } });
    if (opts.badToken) return res(401, { message: 'Bad credentials' });
    if (path === '/user') return res(200, { login: 'mara' });
    if (path === '/user/repos') return opts.exists ? res(422, { message: 'Repository creation failed.', errors: [{ message: 'name already exists on this account' }] }) : res(201, { full_name: `mara/${body.name}`, html_url: `https://github.com/mara/${body.name}`, default_branch: 'main' });
    const m = /\/repos\/mara\/[^/]+\/contents\/(.+)$/.exec(path);
    if (m && method === 'GET') return files.has(m[1]) ? res(200, { sha: 'abc' }) : res(404);
    if (m && method === 'PUT') return files.set(m[1], Buffer.from(body.content, 'base64').toString()), res(201);
    if (path.endsWith('/pages')) return res(201);
    return res(404);
  }) as unknown as typeof fetch;
  return { f, calls, files };
}

test('creates the repo, writes the design and a README, and turns on Pages', async () => {
  const gh = fakeGitHub();
  const r = await exportToGitHub({ token: ' ghp_x ', name: 'Halden Ceramics!', title: 'Halden', kind: 'Landing page', html: '<h1>Café ☕</h1>', isPrivate: false, pages: true }, gh.f);
  assert.deepEqual(r, { repo: 'mara/halden-ceramics', url: 'https://github.com/mara/halden-ceramics', pages: 'https://mara.github.io/halden-ceramics/' });
  assert.equal(gh.files.get('index.html'), '<h1>Café ☕</h1>', 'unicode survives');
  assert.match(gh.files.get('README.md')!, /# Halden/);
  assert.ok(gh.calls.every((c) => c.auth === 'Bearer ghp_x'));
  assert.deepEqual(gh.calls.find((c) => c.path.endsWith('/pages'))!.body, { source: { branch: 'main', path: '/' } });
});

test('private repos skip Pages, and GitHub errors come back in plain words', async () => {
  const gh = fakeGitHub();
  const r = await exportToGitHub({ token: 't', name: 'x', title: 'X', kind: 'Poster', html: '<p>x</p>', isPrivate: true, pages: true }, gh.f);
  assert.equal('pages' in r && r.pages, null);
  assert.ok(!gh.calls.some((c) => c.path.endsWith('/pages')));
  assert.match((await exportToGitHub({ token: 't', name: 'x', title: 'X', kind: 'Poster', html: 'x', isPrivate: false, pages: true }, fakeGitHub({ exists: true }).f) as any).error, /already have a repository/);
  assert.match((await exportToGitHub({ token: 't', name: 'x', title: 'X', kind: 'Poster', html: 'x', isPrivate: false, pages: true }, fakeGitHub({ badToken: true }).f) as any).error, /did not accept/);
  assert.equal(repoName('..Mara Okafor / Studio..'), 'mara-okafor-studio');
  assert.equal(repoName('!!!'), 'di-design');
});
