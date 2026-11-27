import type { EvaluationReport, KnowledgeEntry } from '../types.js';
import type { KnowledgeStore } from './store.js';

export interface LearningRecord {
  taskId: string;
  title: string;
  outcome: 'success' | 'needs_improvement';
  evaluation: EvaluationReport;
  decisions: Array<{ decision: string; worked: boolean; notes: string }>;
}

/**
 * Validated Learning Loop:
 * Records completed project evaluations into `experimental` knowledge first,
 * and promotes to `personal` or `technical` only when evaluation passes (>= 80).
 * Never silently overwrites existing entries (KnowledgeStore preserves version history).
 */
export function recordValidatedLearning(
  store: KnowledgeStore,
  record: LearningRecord
): KnowledgeEntry {
  const passed = record.evaluation.passed && record.evaluation.overallScore >= 80;
  const domain = passed ? 'personal' : 'experimental';

  const worked = record.decisions.filter((d) => d.worked).map((d) => `- [WORKED] ${d.decision}: ${d.notes}`);
  const failed = record.decisions.filter((d) => !d.worked).map((d) => `- [IMPROVE] ${d.decision}: ${d.notes}`);

  const content = [
    `Task: ${record.title} (${record.taskId})`,
    `Evaluation Score: ${record.evaluation.overallScore}/100 (Passed: ${record.evaluation.passed})`,
    '',
    'Validated Decisions:',
    ...(worked.length > 0 ? worked : ['- None recorded']),
    '',
    'Areas for Improvement:',
    ...(failed.length > 0 ? failed : ['- None recorded']),
    '',
    'Evaluation Recommendations:',
    ...record.evaluation.recommendations.map((r) => `- ${r}`),
  ].join('\n');

  return store.upsert({
    id: `learning-${record.taskId}`,
    domain,
    category: 'learning_loop',
    title: `Project Learning: ${record.title}`,
    summary: `Score ${record.evaluation.overallScore}/100 — ${worked.length} validated decisions, ${failed.length} improvements`,
    content,
    tags: ['learning-loop', record.outcome, passed ? 'validated' : 'needs-refinement'],
    source: {
      type: 'evaluation',
      ref: record.evaluation.target,
      confidence: passed ? 'confirmed' : 'experimental',
    },
  });
}
