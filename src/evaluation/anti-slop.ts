/**
 * Anti-AI-Slop Detector:
 * Flags generic AI writing clichés and unfinished placeholder copy so DI deliverables
 * stay grounded and specific. Checks visible text only (HTML tags/attributes are stripped),
 * so legitimate markup like <input placeholder="…"> is not penalised.
 */

export const BANNED_AI_PHRASES = [
  'delve into',
  'tapestry of',
  'elevate your',
  'unlock the power',
  'unleash',
  'supercharge',
  'game-changing',
  'game changer',
  'revolutionize your',
  'revolutionary',
  'seamless experience',
  'seamlessly integrate',
  'next-generation',
  'next-level',
  'cutting-edge solution',
  'harness the power',
  'in today\'s fast-paced',
  'in the realm of',
  'embark on a journey',
  'look no further',
  'empower you to',
  'lorem ipsum',
];

export interface AntiSlopReport {
  clean: boolean;
  penaltyPoints: number;
  findings: string[];
}

function visibleText(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');
}

export function auditAntiSlop(text: string): AntiSlopReport {
  const visible = visibleText(text);
  const lower = visible.toLowerCase();
  const findings: string[] = [];

  for (const phrase of BANNED_AI_PHRASES) {
    if (lower.includes(phrase)) findings.push(`AI-slop phrase detected: "${phrase}"`);
  }

  if (/\b(TODO|TBD|FIXME)\b/.test(visible) || /placeholder text|your text here|insert [a-z ]{1,20} here/i.test(visible)) {
    findings.push('Unfinished placeholder text (TODO/TBD/placeholder) detected.');
  }

  const penaltyPoints = Math.min(40, findings.length * 10);
  return { clean: findings.length === 0, penaltyPoints, findings };
}
