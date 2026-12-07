/**
 * Paid API keys are write-only. When someone adds a key, the server checks it and seals it (AES-256-GCM with a
 * server-only secret); the browser keeps only the sealed text and the key's last three characters. Nothing in the
 * browser can turn the sealed text back into the key, so the Studio can show "***abc" and offer Remove, never Show.
 * The server opens a sealed key only for the request that uses it, and never logs or returns it.
 *
 * The secret is DI_KEY_SECRET when set, otherwise one derived from the server's other private settings, so a
 * deployment works without new configuration. Changing it makes saved keys unreadable: people add them again.
 */
import crypto from 'node:crypto';

const PREFIX = 'dik1.';
let fallback: Buffer | undefined;

function secret(): Buffer {
  const own = process.env.DI_KEY_SECRET;
  const material = own || [process.env.DI_LEARN_GITHUB_TOKEN, process.env.DI_SHARE_GITHUB_TOKEN, process.env.DI_LEARN_SALT, process.env.HF_TOKEN, process.env.HUGGINGFACE_API_KEY].filter(Boolean).join('|');
  if (material) return Buffer.from(crypto.hkdfSync('sha256', material, 'di-key-seal', 'di paid api keys v1', 32));
  // A server with no private settings at all (a laptop): a random secret for this run. Keys sealed now must be added
  // again after a restart, which is safer than a fixed, guessable secret.
  fallback ??= crypto.randomBytes(32);
  return fallback;
}

/** The last characters people see to tell their keys apart. */
export const keyTail = (key: string) => key.trim().slice(-3);

export function sealKey(key: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', secret(), iv);
  const body = Buffer.concat([c.update(key.trim(), 'utf8'), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

/** The key inside a sealed text, or null when it was not sealed by this server (or was changed). */
export function unsealKey(sealed: unknown): string | null {
  if (typeof sealed !== 'string' || !sealed.startsWith(PREFIX) || sealed.length > 2000) return null;
  try {
    const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64url');
    if (raw.length < 29) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', secret(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
