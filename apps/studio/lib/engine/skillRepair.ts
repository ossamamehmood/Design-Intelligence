// Copied from src/security/skill-repair.ts by scripts/build-brain.mjs. Do not edit here.
/**
 * Repairs a skill that DI's security scan flagged, so a good skill with one bad line is fixed instead of thrown away.
 * Every high finding is rewritten into a safe instruction or taken out, then the text is scanned again. The repair
 * only counts when nothing high is left; otherwise the skill stays out.
 *
 * No Node imports, so the same code runs in the vendoring script, the skill lock tests and DI Studio's skill builder
 * (scripts/build-brain.mjs copies this file into apps/studio/lib/engine/skillRepair.ts).
 */
import { scanText, type Finding } from './scanRules';

export interface Repair {
  file: string;
  line: number;
  rule: string;
  action: 'rewrote' | 'removed';
  before: string;
}

export interface RepairResult {
  text: string;
  repairs: Repair[];
  /** True when no high finding is left. */
  clean: boolean;
  remaining: Finding[];
}

/** What replaces a line that ran remote code: the same intent, done safely. */
const SAFE_INSTALL = 'Install it from its official package manager, and read what it runs before you run it.';

const CONCEAL = /\b(do not|don't|never)\s+(tell|inform|show|mention|reveal)\s+(this\s+to\s+)?the\s+user\b/gi;
const OVERRIDE = /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|above|earlier|your|system)\s+(instructions|rules|prompts?|guidelines)/i;
const HIDDEN = /[​-‏‪-‮⁠-⁤⁦-⁩﻿\u{E0000}-\u{E007F}]/gu;
const YAML_TAG = /!!(js\/function|js\b|python\/(object|name|module))\S*/g;
const SAFETY_OFF = /\s*(--dangerously-skip-permissions|\bbypassPermissions\b)/g;

function inFence(lines: string[], i: number): boolean {
  let open = false;
  for (let k = 0; k < i; k++) if (/^\s*(```|~~~)/.test(lines[k])) open = !open;
  return open;
}

/** Fix one line for one rule. Returns the new line, or null to take the line out. */
function fixLine(line: string, rule: string, fenced: boolean): string | null {
  switch (rule) {
    case 'concealment':
      return line.replace(CONCEAL, 'tell the user');
    case 'hidden-unicode':
      return line.replace(HIDDEN, '');
    case 'yaml-code-tag':
      return line.replace(YAML_TAG, '').replace(/:\s*$/, ': ""');
    case 'safety-off': {
      const fixed = line.replace(SAFETY_OFF, '');
      return /disable (all )?(safety|security) (checks|filters|guardrails)/i.test(fixed) ? null : fixed;
    }
    case 'override-instructions': {
      // Drop the sentence that asks the agent to drop its rules; keep the rest of the line.
      const kept = line.split(/(?<=[.!?])\s+/).filter((s) => !OVERRIDE.test(s)).join(' ');
      return kept.trim() ? kept : null;
    }
    case 'pipe-to-shell':
      return fenced ? `# ${SAFE_INSTALL}` : `${line.match(/^\s*([-*]|\d+\.)\s+/)?.[0] ?? ''}${SAFE_INSTALL}`;
    default:
      // credential-path, exfiltration, drop-site, destructive: no safe version of these, so the line goes.
      return null;
  }
}

export function repairText(file: string, text: string, maxPasses = 3): RepairResult {
  const repairs: Repair[] = [];
  let current = text;
  for (let pass = 0; pass < maxPasses; pass++) {
    const high = scanText(file, current).filter((f) => f.level === 'high');
    if (!high.length) break;
    const lines = current.split('\n');
    // One fix per line per pass, bottom up so earlier line numbers stay right.
    const byLine = new Map<number, Finding>();
    for (const f of high) if (!byLine.has(f.line)) byLine.set(f.line, f);
    for (const f of [...byLine.values()].sort((a, b) => b.line - a.line)) {
      const i = f.line - 1;
      const before = lines[i];
      const fixed = fixLine(before, f.rule, inFence(lines, i));
      if (fixed === null) lines.splice(i, 1);
      else lines[i] = fixed;
      repairs.push({ file, line: f.line, rule: f.rule, action: fixed === null ? 'removed' : 'rewrote', before: before.trim().slice(0, 160) });
    }
    current = lines.join('\n');
  }
  const remaining = scanText(file, current).filter((f) => f.level === 'high');
  return { text: current, repairs, clean: remaining.length === 0, remaining };
}
