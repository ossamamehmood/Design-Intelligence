import fs from 'node:fs';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import { recordValidatedLearning } from '../knowledge/learning-loop.js';
import type { DIOrchestrator } from '../orchestrator/orchestrator.js';
import { executeWorkflow, type WorkflowKind, type WorkflowOutput } from '../production/multi-discipline.js';
import { evaluateDeliverable } from '../evaluation/evaluator.js';
import { renderInHeadlessBrowser, type BrowserRenderResult } from '../evaluation/browser-renderer.js';
import type { EvaluationReport, OrchestrationPlan, TaskBrief } from '../types.js';

export interface AutonomousRunResult {
  plan: OrchestrationPlan;
  output: WorkflowOutput;
  initialEvaluation: EvaluationReport;
  finalEvaluation: EvaluationReport;
  remediationsApplied: string[];
  browserRender?: BrowserRenderResult;
  learningEntryId: string;
}

/**
 * Self-Healing Autonomous Execution Loop:
 * Understand -> Research & Plan -> Produce -> Evaluate -> Auto-Remediate Defects ->
 * Re-Evaluate -> Render Desktop/Mobile in Headless Browser -> Record Validated Learning.
 */
export async function executeAutonomousProject(params: {
  config: DIConfig;
  store: KnowledgeStore;
  orchestrator: DIOrchestrator;
  brief: TaskBrief;
  workflow: WorkflowKind;
  renderInBrowser?: boolean;
}): Promise<AutonomousRunResult> {
  const { config, store, orchestrator, brief, workflow, renderInBrowser = true } = params;

  const plan = orchestrator.plan(brief);
  const output = executeWorkflow(config, plan, workflow);

  const initialEvaluation = evaluateDeliverable({
    target: output.htmlPath,
    html: output.html,
    css: output.css,
    colorPairs: output.colorPairs,
  });

  let finalEvaluation = initialEvaluation;
  const remediationsApplied: string[] = [];

  // Iterative quality self-healing loop if any checks failed or score < 95
  if (!initialEvaluation.passed || initialEvaluation.overallScore < 95) {
    let patchedHtml = output.html;
    let patchedCss = output.css;

    if (!/:focus-visible/i.test(`${patchedHtml}\n${patchedCss}`)) {
      patchedCss += `\n:focus-visible { outline: 2px solid var(--di-accent-primary); outline-offset: 3px; }\n`;
      remediationsApplied.push('Injected :focus-visible keyboard indicator');
    }
    if (!/prefers-reduced-motion/i.test(`${patchedHtml}\n${patchedCss}`)) {
      patchedCss += `\n@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }\n`;
      remediationsApplied.push('Injected prefers-reduced-motion fallback');
    }
    if (!/<main[\s>]/i.test(patchedHtml)) {
      patchedHtml = patchedHtml.replace('<body>', '<body><main>').replace('</body>', '</main></body>');
      remediationsApplied.push('Wrapped body content in semantic <main> landmark');
    }

    if (remediationsApplied.length > 0) {
      fs.writeFileSync(output.htmlPath, patchedHtml, 'utf8');
      fs.writeFileSync(output.tokensCssPath, patchedCss, 'utf8');
      output.html = patchedHtml;
      output.css = patchedCss;
      finalEvaluation = evaluateDeliverable({
        target: output.htmlPath,
        html: patchedHtml,
        css: patchedCss,
        colorPairs: output.colorPairs,
      });
    }
  }

  const browserRender = renderInBrowser ? await renderInHeadlessBrowser(output.htmlPath) : undefined;

  const learning = recordValidatedLearning(store, {
    taskId: plan.taskId,
    title: `${workflow}: ${brief.title}`,
    outcome: finalEvaluation.passed ? 'success' : 'needs_improvement',
    evaluation: finalEvaluation,
    decisions: [
      {
        decision: `${plan.creativeDirection.recommendedStyle} (${workflow})`,
        worked: finalEvaluation.passed,
        notes: `Score ${finalEvaluation.overallScore}/100, remediations: ${remediationsApplied.length}`,
      },
    ],
  });

  return {
    plan,
    output,
    initialEvaluation,
    finalEvaluation,
    remediationsApplied,
    browserRender,
    learningEntryId: learning.id,
  };
}
