#!/usr/bin/env node
import { loadConfig } from './config.js';
import { KnowledgeStore } from './knowledge/store.js';
import { searchKnowledge } from './knowledge/search.js';
import { recordValidatedLearning } from './knowledge/learning-loop.js';
import { syncUnifiedBrain } from './brain/brain-sync.js';
import { FigmaConnector } from './connectors/figma-connector.js';
import { SkillDiscoveryEngine } from './ingestion/skill-discovery.js';
import { DIOrchestrator, listAllSpecialists } from './orchestrator/orchestrator.js';
import { executeAutonomousProject } from './orchestrator/autonomous-runner.js';
import { produceDeliverable } from './production/scaffold-generator.js';
import { type WorkflowKind } from './production/multi-discipline.js';
import { evaluateDeliverable } from './evaluation/evaluator.js';
import { SourceIntelligenceEngine } from './research/source-registry.js';
import { buildHonestDashboard } from './capabilities/capability-matrix.js';

function bootstrap() {
  const config = loadConfig();
  const store = new KnowledgeStore(config);
  const figma = new FigmaConnector(config);
  const skills = new SkillDiscoveryEngine(config);
  const orchestrator = new DIOrchestrator(store, skills);
  return { config, store, figma, skills, orchestrator };
}

async function main() {
  const [, , cmd, ...args] = process.argv;
  const { config, store, figma, skills, orchestrator } = bootstrap();

  try {
    if (!cmd || cmd === 'help' || cmd === '--help') {
      console.log(`DESIGN INTELLIGENCE (DI) CLI

Commands:
  init                    Seed global + personal/project knowledge, sync skills, init Figma tracker
  status                  Show knowledge base stats, Figma tracker status, specialists, and skills count
  search <query>          Semantic search across knowledge base
  skills sync             Scan and index Antigravity skills from DI_SKILLS_DIR
  figma sync              Discover Figma portfolio via REST API (requires FIGMA_ACCESS_TOKEN)
  figma ingest <fileKey>  Ingest a specific Figma file by key
  plan "<title>" "<desc>" Run multi-agent orchestration plan for a design brief
  produce "<title>" "<desc>" Produce deliverable, evaluate WCAG/UX/technical quality, and record learning
  evaluate <htmlPath>     Run quality & accessibility evaluation on an HTML file
`);
      return;
    }

    if (cmd === 'init' || (cmd === 'brain' && args[0] === 'sync')) {
      const syncFigmaOnline = args.includes('--online');
      const syncExternalOnline = args.includes('--external');
      const summary = await syncUnifiedBrain({ config, store, skills, figma, syncFigmaOnline, syncExternalOnline });
      console.log(JSON.stringify(summary, null, 2));
      return;
    }

    if (cmd === 'status') {
      const tracker = figma.loadTracker();
      const reg = skills.loadRegistry();
      console.log(JSON.stringify({
        knowledgeStats: store.stats(),
        specialistsCount: listAllSpecialists().length,
        skillsIndexed: reg.length,
        activeDesignSkills: reg.filter((s) => s.integrationStatus === 'active').length,
        figma: {
          account: tracker.account.handle,
          teams: tracker.account.teams.map((t) => t.name),
          discoveryMode: tracker.discoveryMode,
          counts: tracker.counts,
          blocker: tracker.blocker ?? null,
        },
      }, null, 2));
      return;
    }

    if (cmd === 'search') {
      const query = args.join(' ');
      const results = searchKnowledge(store, query, { limit: 6 });
      console.log(JSON.stringify(results.map((r) => ({
        id: r.entry.id,
        domain: r.entry.domain,
        title: r.entry.title,
        score: r.score,
        matchedTerms: r.matchedTerms,
        summary: r.entry.summary,
      })), null, 2));
      return;
    }

    if (cmd === 'skills' && args[0] === 'sync') {
      const reg = skills.syncRegistry(store);
      console.log(JSON.stringify({
        total: reg.length,
        activeDesignSkills: reg.filter((s) => s.integrationStatus === 'active').length,
        securityReviewNeeded: reg.filter((s) => s.securityStatus === 'review_needed').length,
      }, null, 2));
      return;
    }

    if (cmd === 'figma') {
      if (args[0] === 'sync') {
        const tracker = await figma.syncPortfolio();
        console.log(JSON.stringify(tracker, null, 2));
        return;
      }
      if (args[0] === 'ingest-all') {
        const batchSize = Number(args[1] || 10);
        const results = await figma.ingestPendingBatch(store, batchSize);
        console.log(JSON.stringify({ processed: results.length, results }, null, 2));
        return;
      }
      if (args[0] === 'ingest' && args[1]) {
        const res = await figma.ingestFile(args[1], store);
        console.log(JSON.stringify(res, null, 2));
        return;
      }
    }

    if (cmd === 'plan' || cmd === 'produce') {
      const title = args[0] || 'Design Intelligence Task';
      const description = args[1] || title;
      const plan = orchestrator.plan({ title, description });
      if (cmd === 'plan') {
        console.log(JSON.stringify({
          taskId: plan.taskId,
          creativeDirection: plan.creativeDirection,
          selectedSpecialists: plan.selectedSpecialists.map((s) => s.name),
          matchedSkills: plan.matchedSkills.map((s) => `${s.name} [${s.securityStatus}]`),
          appliedSkillRules: plan.appliedSkillRules,
          retrievedKnowledge: plan.retrievedKnowledge.map((k) => ({ title: k.entry.title, domain: k.entry.domain, score: k.score })),
          steps: plan.steps,
        }, null, 2));
        return;
      }

      const produced = produceDeliverable(config, plan);
      const evaluation = evaluateDeliverable({
        target: produced.htmlPath,
        html: produced.html,
        css: produced.css,
        colorPairs: produced.colorPairs,
      });
      const learning = recordValidatedLearning(store, {
        taskId: plan.taskId,
        title: plan.brief.title,
        outcome: evaluation.passed ? 'success' : 'needs_improvement',
        evaluation,
        decisions: [
          {
            decision: `Style: ${plan.creativeDirection.recommendedStyle}`,
            worked: evaluation.passed,
            notes: `Overall score ${evaluation.overallScore}/100`,
          },
        ],
      });

      console.log(JSON.stringify({
        taskId: plan.taskId,
        outputDir: produced.outputDir,
        files: [produced.htmlPath, produced.tokensJsonPath, produced.tokensCssPath, produced.svgPath],
        evaluation: {
          passed: evaluation.passed,
          overallScore: evaluation.overallScore,
          contrastChecks: evaluation.categories.accessibility.contrastChecks,
        },
        learningRecorded: learning.id,
      }, null, 2));
      return;
    }

    if (cmd === 'matrix') {
      const sources = new SourceIntelligenceEngine(config);
      const dashboard = buildHonestDashboard({ config, store, skills, sources, figma });
      console.log(JSON.stringify(dashboard, null, 2));
      return;
    }

    if (cmd === 'research') {
      const sources = new SourceIntelligenceEngine(config);
      console.log(JSON.stringify(sources.syncSources(store), null, 2));
      return;
    }

    if (cmd === 'workflow' && args[0]) {
      const kind = args[0] as WorkflowKind;
      const title = args[1] || `DI ${kind}`;
      const description = args[2] || `Professional ${kind} deliverable`;
      const result = await executeAutonomousProject({
        config,
        store,
        orchestrator,
        brief: { title, description },
        workflow: kind,
        renderInBrowser: !args.includes('--no-render'),
      });
      console.log(JSON.stringify({
        taskId: result.plan.taskId,
        workflow: kind,
        outputDir: result.output.outputDir,
        files: [result.output.htmlPath, result.output.tokensJsonPath, result.output.tokensCssPath, result.output.svgPath, ...result.output.extraFiles],
        remediationsApplied: result.remediationsApplied,
        evaluation: { passed: result.finalEvaluation.passed, overallScore: result.finalEvaluation.overallScore },
        browserRender: result.browserRender,
        learningEntryId: result.learningEntryId,
      }, null, 2));
      return;
    }

    if (cmd === 'evaluate' && args[0]) {
      const report = evaluateDeliverable({ target: args[0] });
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    console.error(`Unknown command: ${cmd}`);
    process.exitCode = 1;
  } finally {
    store.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
