/**
 * Share links in the browser: the design is compressed and encrypted here (AES-GCM, a fresh 256-bit key per share),
 * the server stores only ciphertext, and the key rides in the link's #fragment. Comments use the same key.
 * Works in any runtime with WebCrypto and CompressionStream (browsers, Node 20+), so it is tested directly.
 */
export interface SharedDesign {
  v: 1;
  title: string;
  kind: string;
  html: string;
}
export interface SharedComment {
  name: string;
  text: string;
  /** Where on the design it points, in percent, when the commenter pinned it. */
  x?: number;
  y?: number;
}

const b64u = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export const newKey = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
const keyOf = (k: string) => crypto.subtle.importKey('raw', unb64u(k) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function seal(value: unknown, key: string): Promise<string> {
  const plain = await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(key), plain as BufferSource));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return b64u(out);
}

export async function open<T>(cipher: string, key: string): Promise<T> {
  const raw = unb64u(cipher);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) as BufferSource }, await keyOf(key), raw.subarray(12) as BufferSource);
  const text = new TextDecoder().decode(await pipe(new Uint8Array(plain), new DecompressionStream('gzip')));
  return JSON.parse(text) as T;
}

export interface ShareLinks {
  id: string;
  key: string;
  owner: string;
  review: string;
  live: string;
}

export const links = (origin: string, id: string, key: string) => ({ review: `${origin}/s/${id}#k=${key}`, live: `${origin}/p/${id}#k=${key}` });

export async function shareDesign(d: Omit<SharedDesign, 'v'>, size: { width: number; height: number | null }, base = ''): Promise<ShareLinks | { error: string }> {
  const key = newKey();
  const design = await seal({ v: 1, ...d }, key);
  const r = await fetch(`${base}/api/share`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ design, width: size.width, height: size.height, comments: true }) }).catch(() => null);
  const j = r ? ((await r.json().catch(() => ({}))) as { id?: string; owner?: string; error?: string }) : { error: 'DI could not be reached.' };
  if (!r?.ok || !j.id || !j.owner) return { error: j.error ?? 'Sharing failed.' };
  const origin = base || location.origin;
  return { id: j.id, key, owner: j.owner, ...links(origin, j.id, key) };
}

export async function loadShared(id: string, key: string, base = ''): Promise<{ design: SharedDesign; width: number; height: number | null; comments: boolean } | { error: string }> {
  const r = await fetch(`${base}/api/share/${id}`).catch(() => null);
  if (!r) return { error: 'DI could not be reached.' };
  const j = (await r.json().catch(() => ({}))) as { meta?: { width: number; height: number | null; comments: boolean }; design?: string; error?: string };
  if (!r.ok || !j.meta || !j.design) return { error: j.error ?? 'This link was removed or never existed.' };
  try {
    return { design: await open<SharedDesign>(j.design, key), width: j.meta.width, height: j.meta.height, comments: j.meta.comments };
  } catch {
    return { error: 'This link is missing part of its key. Ask for the full link again.' };
  }
}

export async function postComment(id: string, key: string, c: SharedComment, base = ''): Promise<{ id: string } | { error: string }> {
  const clean: SharedComment = { name: c.name.trim().slice(0, 60) || 'Someone', text: c.text.trim().slice(0, 2000) };
  if (typeof c.x === 'number' && typeof c.y === 'number') Object.assign(clean, { x: Math.max(0, Math.min(100, c.x)), y: Math.max(0, Math.min(100, c.y)) });
  if (!clean.text) return { error: 'Write something first.' };
  const r = await fetch(`${base}/api/share/${id}/comments`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ comment: await seal(clean, key) }) }).catch(() => null);
  const j = r ? ((await r.json().catch(() => ({}))) as { id?: string; error?: string }) : { error: 'DI could not be reached.' };
  return r?.ok && j.id ? { id: j.id } : { error: j.error ?? 'Could not post that.' };
}

export async function loadComments(id: string, key: string, base = ''): Promise<Array<SharedComment & { id: string; at: number }>> {
  const r = await fetch(`${base}/api/share/${id}/comments`).catch(() => null);
  if (!r?.ok) return [];
  const j = (await r.json()) as { comments?: Array<{ id: string; at: number; cipher: string }> };
  const out: Array<SharedComment & { id: string; at: number }> = [];
  for (const c of j.comments ?? []) {
    try {
      const v = await open<SharedComment>(c.cipher, key);
      if (typeof v?.text === 'string') out.push({ id: c.id, at: c.at, name: String(v.name ?? 'Someone').slice(0, 60), text: v.text.slice(0, 2000), x: typeof v.x === 'number' ? v.x : undefined, y: typeof v.y === 'number' ? v.y : undefined });
    } catch {
      /* not readable with this key: skip */
    }
  }
  return out;
}

export async function unshare(id: string, owner: string, base = ''): Promise<boolean> {
  const r = await fetch(`${base}/api/share/${id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ owner }) }).catch(() => null);
  return !!r?.ok;
}

/** The key from a link's fragment (#k=...). */
export const keyFromHash = (hash: string) => /(?:^#|&)k=([A-Za-z0-9_-]{43})/.exec(hash)?.[1] ?? null;
