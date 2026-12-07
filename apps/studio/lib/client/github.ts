/**
 * Export to a new GitHub repository, straight from the browser with the visitor's own token: it never reaches DI's
 * server and is not saved. Creates the repo, adds the design as index.html with a README, and turns on GitHub Pages
 * so the design is live at <user>.github.io/<repo> a minute later.
 */
const API = 'https://api.github.com';

export const repoName = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 90) || 'di-design';

const b64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

export interface RepoResult {
  repo: string;
  url: string;
  pages: string | null;
}

export function readme(title: string, kind: string, made: string) {
  return `# ${title}\n\nA ${kind.toLowerCase()} designed with [Design Intelligence](https://di-studio.vercel.app) on ${made}.\n\nOpen \`index.html\` in a browser, or see it live on GitHub Pages once the first build finishes.\n`;
}

export async function exportToGitHub(o: { token: string; name: string; title: string; kind: string; html: string; isPrivate: boolean; pages: boolean }, f: typeof fetch = fetch): Promise<RepoResult | { error: string }> {
  const h = { authorization: `Bearer ${o.token.trim()}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' };
  const why = async (r: Response, what: string) => {
    const j = (await r.json().catch(() => ({}))) as { message?: string; errors?: Array<{ message?: string }> };
    if (r.status === 401) return 'GitHub did not accept that token.';
    if (r.status === 403) return `That token can't ${what}. Use a classic token with the public_repo (or repo) scope, or a fine-grained one with Administration, Contents and Pages set to write.`;
    if (r.status === 422 && /exists/i.test(JSON.stringify(j))) return 'You already have a repository with that name. Pick another.';
    return `GitHub said: ${j.errors?.[0]?.message ?? j.message ?? r.status}`;
  };
  const me = await f(`${API}/user`, { headers: h }).catch(() => null);
  if (!me) return { error: 'GitHub could not be reached.' };
  if (!me.ok) return { error: await why(me, 'read your account') };
  const login = ((await me.json()) as { login: string }).login;
  const name = repoName(o.name);
  const made = await f(`${API}/user/repos`, { method: 'POST', headers: h, body: JSON.stringify({ name, description: `${o.title}: designed with Design Intelligence`, private: o.isPrivate, auto_init: true, homepage: o.pages && !o.isPrivate ? `https://${login}.github.io/${name}/` : undefined }) });
  if (!made.ok) return { error: await why(made, 'create repositories') };
  const repo = (await made.json()) as { full_name: string; html_url: string; default_branch?: string };
  const branch = repo.default_branch ?? 'main';
  const put = async (path: string, text: string) => {
    const at = `${API}/repos/${repo.full_name}/contents/${path}`;
    const old = await f(`${at}?ref=${branch}`, { headers: h });
    const sha = old.ok ? ((await old.json()) as { sha?: string }).sha : undefined;
    return f(at, { method: 'PUT', headers: h, body: JSON.stringify({ message: `Add ${path}`, content: b64(text), branch, ...(sha ? { sha } : {}) }) });
  };
  const idx = await put('index.html', o.html);
  if (!idx.ok) return { error: await why(idx, 'write files') };
  await put('README.md', readme(o.title, o.kind, new Date().toISOString().slice(0, 10)));
  let pages: string | null = null;
  if (o.pages && !o.isPrivate) {
    const p = await f(`${API}/repos/${repo.full_name}/pages`, { method: 'POST', headers: h, body: JSON.stringify({ source: { branch, path: '/' } }) });
    if (p.ok || p.status === 409) pages = `https://${login}.github.io/${name}/`;
  }
  return { repo: repo.full_name, url: repo.html_url, pages };
}
