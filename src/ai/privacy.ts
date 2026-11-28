/**
 * Privacy gate for everything DI sends to an LLM provider or returns to an external agent.
 *
 * - Secrets are redacted (API keys/tokens/private keys, plus any env value whose name looks secret).
 * - The local home directory is replaced with "~" so usernames don't leak through file paths.
 * - Private knowledge (personal profile, previous projects, client data) is only shared with
 *   local models, or with remote providers when DI_LLM_SHARE_PRIVATE=1 / DI_EXPOSE_PRIVATE=1.
 */
import os from 'node:os';

const SECRET_PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{20,}/g,
  /sk-(?:proj-|or-|live-)?[A-Za-z0-9_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9]{30,}/g,
  /github_pat_[A-Za-z0-9_]{40,}/g,
  /figd_[A-Za-z0-9_-]{20,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /AIza[0-9A-Za-z_-]{35}/g,
  /xox[abposr]-[A-Za-z0-9-]{10,}/g,
  /hf_[A-Za-z0-9]{30,}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(?:Bearer|Token)\s+[A-Za-z0-9._~+/-]{24,}=*/gi,
];

function secretEnvValues(env: NodeJS.ProcessEnv): string[] {
  return Object.entries(env)
    .filter(([k, v]) => v && v.length >= 8 && /(KEY|TOKEN|SECRET|PASSWORD|PASS|CREDENTIAL)/i.test(k))
    .map(([, v]) => v as string);
}

export function redactSecrets(text: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const v of secretEnvValues(env)) out = out.split(v).join('[REDACTED]');
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[REDACTED]');
  const home = os.homedir();
  if (home && home.length > 3) {
    out = out.split(home).join('~');
    out = out.split(home.replace(/\\/g, '/')).join('~');
    out = out.split(home.replace(/\\/g, '\\\\')).join('~');
  }
  return out;
}

/** Deep-redacts any JSON-serialisable value. */
export function redactDeep<T>(value: T): T {
  return JSON.parse(redactSecrets(JSON.stringify(value))) as T;
}

export function allowPrivateContextForLLM(local: boolean, env: NodeJS.ProcessEnv = process.env): boolean {
  return local || env.DI_LLM_SHARE_PRIVATE === '1';
}

/** Whether tools may return private knowledge to an external agent (MCP/REST callers). */
export function exposePrivateToAgents(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DI_EXPOSE_PRIVATE === '1';
}
