/**
 * Anti-AI-Slop Detector:
 * Flags generic AI writing clichés and lazy UI patterns so DI deliverables
 * stay grounded, specific, and craftsman-grade.
 */

const BANNED_AI_PHRASES = [
  'delve into',
  'tapestry of',
  'elevate your',
  'unlock the power',
  'game-changing',
  'revolutionize your',
  'seamless experience',
  'next-generation',
  'cutting-edge solution',
  'in today\'s fast-paced',
  'embark on a journey',
  'lorem ipsum',
];

export interface AntiSlopReport {
  clean: boolean;
  penaltyPoints: number;
  findings: string[];
}

export function auditAntiSlop(text: string): AntiSlopReport {
  const lower = text.toLowerCase();
  const findings: string[] = [];

  for (const phrase of BANNED_AI_PHRASES) {
    if (lower.includes(phrase)) {
      findings.push(`AI-slop phrase detected: "${phrase}"`);
    }
  }

  if (/placeholder|todo|tbd/i.test(text)) {
    findings.push('Unfinished placeholder text (TODO/TBD/placeholder) detected.');
  }

  const penaltyPoints = Math.min(40, findings.length * 10);
  return {
    clean: findings.length === 0,
    penaltyPoints,
    findings,
  };
}
