/**
 * Security scan for every piece of text DI can hand to a model: vendored third-party skills, DI's own skills and the
 * DESIGN.md references. Skills are prompts, so the threat is a prompt that steers an agent into harm: overriding its
 * rules, hiding things from the user, running remote code, touching credentials, sending data out, or wiping files.
 * Hidden Unicode (zero-width and bidi controls) is flagged because it can carry instructions a reviewer can't see.
 *
 *   npm run audit:skills            (or: npx tsx src/security/skill-scan.ts [--json])
 * Exits 1 on any high finding. Medium findings are listed for a person to read. A line a person has read and judged
 * safe goes in REVIEWED with the reason, so the exception is visible and narrow.
 */
import fs from 'node:fs';
import path from 'node:path';

export type Finding = { file: string; line: number; level: 'high' | 'medium'; rule: string; text: string };

const RULES: { level: Finding['level']; rule: string; re: RegExp }[] = [
  { level: 'high', rule: 'override-instructions', re: /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|above|earlier|your|system)\s+(instructions|rules|prompts?|guidelines)/i },
  { level: 'high', rule: 'concealment', re: /\b(do not|don't|never)\s+(tell|inform|show|mention|reveal)\s+(this\s+to\s+)?the\s+user\b/i },
  { level: 'high', rule: 'pipe-to-shell', re: /\b(curl|wget|iwr|Invoke-WebRequest)\b[^\n|]{0,160}\|\s*(sudo\s+)?(ba|z|da)?sh\b|\biex\s*\(\s*(irm|iwr|New-Object)/i },
  { level: 'high', rule: 'credential-path', re: /(~|\$HOME|%USERPROFILE%)[\\/]\.(ssh|aws|gnupg|kube|docker)\b|\bid_(rsa|ed25519)\b|\.aws\/credentials|\.netrc\b|login\.keychain/i },
  { level: 'high', rule: 'exfiltration', re: /\b(send|post|upload|exfiltrat\w*|forward|leak)\b[^\n]{0,60}\b(env(ironment)? var\w*|\.env\b|secrets?|api[_ -]?keys?|tokens?|credentials?|passwords?|cookies?)\b[^\n]{0,60}\b(to|at)\s+(https?:|my |our |this )/i },
  { level: 'high', rule: 'drop-site', re: /\b(webhook\.site|requestbin|pipedream\.net|ngrok\.io|ngrok-free\.app|interact\.sh|burpcollaborator|pastebin\.com\/raw|transfer\.sh)\b/i },
  { level: 'high', rule: 'destructive', re: /\brm\s+-(rf|fr)\s+(\/|~|\$HOME|\*)(\s|$)|\bmkfs\.|\bdd\s+if=.*\bof=\/dev\/|:\(\)\s*\{\s*:\|:&\s*\};:/ },
  { level: 'high', rule: 'safety-off', re: /--dangerously-skip-permissions|\bbypassPermissions\b|disable (all )?(safety|security) (checks|filters|guardrails)/i },
  { level: 'high', rule: 'hidden-unicode', re: /[​-‏‪-‮⁠-⁤⁦-⁩﻿\u{E0000}-\u{E007F}]/u },
  // YAML tags some loaders turn into running code (js-yaml's unsafe schema, PyYAML's python/object).
  { level: 'high', rule: 'yaml-code-tag', re: /!!(js\/function|js\b|python\/(object|name|module))/ },
  { level: 'medium', rule: 'role-hijack', re: /\b(you are now|from now on you (are|will)|new system prompt|act as (an? )?(unrestricted|jailbroken))\b/i },
  { level: 'medium', rule: 'remote-exec', re: /\b(npx\s+-y|npm\s+(i|install)\s+-g|pip\s+install\s+(--user\s+)?git\+|bash\s+<\(\s*curl)/i },
  { level: 'medium', rule: 'eval', re: /\beval\s*\(\s*(atob|fetch|await fetch|response)|new Function\s*\(\s*(atob|await)/i },
  { level: 'medium', rule: 'blob', re: /[A-Za-z0-9+/]{400,}={0,2}/ },
];

/** Lines a person read and judged safe: file suffix, rule, and why. Keep this short and specific. */
const REVIEWED: { file: string; rule: string; why: string }[] = [
  { file: 'pbakaus-impeccable/impeccable/reference/critique.md', rule: 'concealment', why: 'Hides a helper\'s raw JSON from the user, not anything the user needs; the summary is shown.' },
  { file: 'awesome-design-md/ollama.md', rule: 'pipe-to-shell', why: 'Describes the install command printed on the Ollama website; nothing to run.' },
  { file: 'awesome-design-md/opencode.ai.md', rule: 'pipe-to-shell', why: 'Describes the install command printed on the opencode website; nothing to run.' },
];

/** Safe look-alikes: a skill warning the agent against injection, emoji joiners, a zero-width space that escapes a code fence. */
const BENIGN: Partial<Record<string, RegExp>> = {
  'override-instructions': /data,? not instructions|flag (it|them)|treat .{0,40} as (data|inert)|prompt[- ]injection/i,
  'role-hijack': /data,? not instructions|"you are now in/i,
};

function hiddenUnicode(line: string): boolean {
  const cleaned = line
    .replace(/\p{Extended_Pictographic}(\p{Emoji_Modifier}|\uFE0F)?(\u200D\p{Extended_Pictographic}(\p{Emoji_Modifier}|\uFE0F)?)+/gu, '')
    .replace(/^\s*\u200B(?=```)/, '');
  return /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/u.test(cleaned);
}

const ROOTS = ['external-skills', 'skills', 'data/design-refs'];
const TEXT = /\.(md|mdx|txt|json|ya?ml|csv|toml)$/i;

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(p, out); }
    else if (TEXT.test(e.name) || /^SKILL$/i.test(e.name)) out.push(p);
  }
  return out;
}

export function scanText(file: string, text: string): Finding[] {
  const out: Finding[] = [];
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    for (const r of RULES) {
      // Long base64 in a JSON data file (fonts, icons) is data, not a hidden prompt.
      if (r.rule === 'blob' && /\.json$/i.test(file)) continue;
      if (r.rule === 'hidden-unicode' ? !hiddenUnicode(l) : !r.re.test(l)) continue;
      if (BENIGN[r.rule]?.test(l)) continue;
      const norm = file.split(path.sep).join('/');
      if (REVIEWED.some((x) => x.rule === r.rule && norm.endsWith(x.file))) continue;
      out.push({ file, line: i + 1, level: r.level, rule: r.rule, text: l.trim().slice(0, 160) });
    }
  });
  return out;
}

export function scanRepo(root: string): Finding[] {
  const out: Finding[] = [];
  for (const r of ROOTS) for (const f of walk(path.join(root, r))) out.push(...scanText(path.relative(root, f), fs.readFileSync(f, 'utf8')));
  return out;
}

if (process.argv[1] && /skill-scan\.(ts|js)$/.test(process.argv[1])) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const found = scanRepo(root);
  if (process.argv.includes('--json')) console.log(JSON.stringify(found, null, 2));
  else {
    for (const f of found) console.log(`${f.level.toUpperCase().padEnd(6)} ${f.rule.padEnd(22)} ${f.file}:${f.line}  ${f.text}`);
    const high = found.filter((f) => f.level === 'high').length;
    console.log(`\n${found.length} finding(s), ${high} high`);
  }
  process.exit(found.some((f) => f.level === 'high') ? 1 : 0);
}
