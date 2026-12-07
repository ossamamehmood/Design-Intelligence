/**
 * Where share links live: one folder per share on the repo's `di-shares` branch (GitHub contents API, the same
 * DI_LEARN_GITHUB_TOKEN the learning store uses), or in memory when no token is set (local development and tests).
 * Only ciphertext and sizes are stored. Comments are one file each, so two people commenting never collide.
 */
import crypto from 'node:crypto';
import { COMMENT_ID, MAX_COMMENTS, type ShareMeta } from './share';

const REPO = process.env.DI_SHARE_REPO ?? process.env.DI_LEARN_REPO ?? 'ossamamehmood/Design-Intelligence';
const BRANCH = process.env.DI_SHARE_BRANCH ?? 'di-shares';
const API = (process.env.DI_SHARE_API ?? 'https://api.github.com').replace(/\/$/, '');
const token = () => process.env.DI_SHARE_GITHUB_TOKEN ?? process.env.DI_LEARN_GITHUB_TOKEN ?? '';

export interface Backend {
  read(path: string): Promise<string | null>;
  write(path: string, text: string, message: string): Promise<boolean>;
  remove(path: string, message: string): Promise<boolean>;
  list(dir: string): Promise<string[]>;
}

export function memoryBackend(): Backend {
  const files = new Map<string, string>();
  return {
    read: async (p) => files.get(p) ?? null,
    write: async (p, t) => (files.set(p, t), true),
    remove: async (p) => files.delete(p),
    list: async (d) => [...files.keys()].filter((k) => k.startsWith(`${d}/`) && !k.slice(d.length + 1).includes('/')).map((k) => k.slice(d.length + 1)),
  };
}

const gh = (t: string) => ({ authorization: `Bearer ${t}`, accept: 'application/vnd.github+json', 'user-agent': 'di-studio', 'x-github-api-version': '2022-11-28' });

export function githubBackend(t: string): Backend {
  const url = (p: string) => `${API}/repos/${REPO}/contents/${p}`;
  let ready: Promise<boolean> | null = null;
  // The branch is created on first use as an orphan holding only a vercel.json that turns off builds for it.
  const ensure = () =>
    (ready ??= (async () => {
      const has = await fetch(`${API}/repos/${REPO}/branches/${BRANCH}`, { headers: gh(t), signal: AbortSignal.timeout(6000) });
      if (has.ok) return true;
      if (has.status !== 404) return false;
      const blob = { path: 'apps/studio/vercel.json', mode: '100644', type: 'blob', content: '{ "git": { "deploymentEnabled": false } }\n' };
      const tree = await (await fetch(`${API}/repos/${REPO}/git/trees`, { method: 'POST', headers: gh(t), body: JSON.stringify({ tree: [blob] }) })).json();
      const commit = await (await fetch(`${API}/repos/${REPO}/git/commits`, { method: 'POST', headers: gh(t), body: JSON.stringify({ message: 'Share store for DI links (ciphertext only)', tree: tree.sha, parents: [] }) })).json();
      const ref = await fetch(`${API}/repos/${REPO}/git/refs`, { method: 'POST', headers: gh(t), body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: commit.sha }) });
      return ref.ok || ref.status === 422;
    })().catch(() => {
      ready = null;
      return false;
    }));
  const sha = async (p: string) => {
    const r = await fetch(`${url(p)}?ref=${BRANCH}`, { headers: gh(t), signal: AbortSignal.timeout(6000) });
    return r.ok ? ((await r.json()) as { sha?: string }).sha ?? null : null;
  };
  return {
    async read(p) {
      const r = await fetch(`${url(p)}?ref=${BRANCH}`, { headers: { ...gh(t), accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
      return r.ok ? r.text() : null;
    },
    async write(p, text, message) {
      if (!(await ensure())) return false;
      const r = await fetch(url(p), { method: 'PUT', headers: gh(t), body: JSON.stringify({ message, content: Buffer.from(text).toString('base64'), branch: BRANCH }), signal: AbortSignal.timeout(10000) });
      return r.ok;
    },
    async remove(p, message) {
      const s = await sha(p);
      if (!s) return false;
      const r = await fetch(url(p), { method: 'DELETE', headers: gh(t), body: JSON.stringify({ message, sha: s, branch: BRANCH }), signal: AbortSignal.timeout(10000) });
      return r.ok;
    },
    async list(dir) {
      const r = await fetch(`${url(dir)}?ref=${BRANCH}`, { headers: gh(t), signal: AbortSignal.timeout(8000), cache: 'no-store' });
      if (!r.ok) return [];
      const items = (await r.json()) as Array<{ name: string; type: string }>;
      return Array.isArray(items) ? items.filter((i) => i.type === 'file').map((i) => i.name) : [];
    },
  };
}

let backend: Backend | null = null;
export const shareBackend = (): Backend => (backend ??= token() ? githubBackend(token()) : process.env.VERCEL ? offBackend : memoryBackend());
/** On the live site without a token there is nowhere safe to keep shares: say so rather than lose them. */
const offBackend: Backend = { read: async () => null, write: async () => false, remove: async () => false, list: async () => [] };
export const shareEnabled = () => shareBackend() !== offBackend;
export const useBackend = (b: Backend | null) => void (backend = b);

export const newId = () => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(12), (b) => abc[b % abc.length]).join('');
};
export const hashKey = (k: string) => crypto.createHash('sha256').update(k).digest('hex');

const dir = (id: string) => `s/${id.slice(0, 2)}/${id}`;

export async function createShare(meta: Omit<ShareMeta, 'v' | 'id' | 'at' | 'owner'>, design: string, ownerKey: string): Promise<ShareMeta | null> {
  const b = shareBackend();
  const id = newId();
  const m: ShareMeta = { v: 1, id, at: Date.now(), owner: hashKey(ownerKey), ...meta };
  if (!(await b.write(`${dir(id)}/design.txt`, design, `share ${id}`))) return null;
  if (!(await b.write(`${dir(id)}/meta.json`, JSON.stringify(m), `share ${id} meta`))) return null;
  return m;
}

export async function readShare(id: string): Promise<{ meta: ShareMeta; design: string } | null> {
  const b = shareBackend();
  const [m, design] = await Promise.all([b.read(`${dir(id)}/meta.json`), b.read(`${dir(id)}/design.txt`)]);
  if (!m || !design) return null;
  try {
    return { meta: JSON.parse(m) as ShareMeta, design };
  } catch {
    return null;
  }
}

export async function deleteShare(id: string, ownerKey: string): Promise<'ok' | 'missing' | 'forbidden' | 'error'> {
  const b = shareBackend();
  const got = await readShare(id);
  if (!got) return 'missing';
  if (got.meta.owner !== hashKey(ownerKey)) return 'forbidden';
  const comments = await b.list(`${dir(id)}/c`);
  for (const c of comments) await b.remove(`${dir(id)}/c/${c}`, `unshare ${id}`);
  const a = await b.remove(`${dir(id)}/design.txt`, `unshare ${id}`);
  const m = await b.remove(`${dir(id)}/meta.json`, `unshare ${id}`);
  return a && m ? 'ok' : 'error';
}

export async function addComment(id: string, cipher: string): Promise<string | null | 'full'> {
  const b = shareBackend();
  const have = await b.list(`${dir(id)}/c`);
  if (have.length >= MAX_COMMENTS) return 'full';
  const cid = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  return (await b.write(`${dir(id)}/c/${cid}.txt`, cipher, `comment on ${id}`)) ? cid : null;
}

export async function listComments(id: string): Promise<Array<{ id: string; at: number; cipher: string }>> {
  const b = shareBackend();
  const names = (await b.list(`${dir(id)}/c`)).map((n) => n.replace(/\.txt$/, '')).filter((n) => COMMENT_ID.test(n)).sort().slice(-MAX_COMMENTS);
  const out = await Promise.all(names.map(async (n) => ({ id: n, at: Number(n.slice(0, 13)), cipher: (await b.read(`${dir(id)}/c/${n}.txt`)) ?? '' })));
  return out.filter((c) => c.cipher);
}
