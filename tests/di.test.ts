import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { KnowledgeStore } from '../src/knowledge/store.js';
import { seedGlobalKnowledge } from '../src/knowledge/seed-global.js';
import { seedPersonalAndProjectKnowledge } from '../src/knowledge/seed-personal.js';
import { searchKnowledge } from '../src/knowledge/search.js';
import { SkillDiscoveryEngine } from '../src/ingestion/skill-discovery.js';
import { DIOrchestrator, listAllSpecialists } from '../src/orchestrator/orchestrator.js';
import { produceDeliverable } from '../src/production/scaffold-generator.js';
import { evaluateDeliverable } from '../src/evaluation/evaluator.js';
import { contrastRatio } from '../src/evaluation/contrast.js';
import { recordValidatedLearning } from '../src/knowledge/learning-loop.js';

function createTempConfig() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'di-test-'));
  const cfg = loadConfig(tmp);
  return { tmp, cfg };
}

test('KnowledgeStore separates public/private domains and preserves versions', () => {
  const { tmp, cfg } = createTempConfig();
  const store = new KnowledgeStore(cfg);
  try {
    const v1 = store.upsert({
      id: 'test-entry',
      domain: 'personal',
      category: 'test',
      title: 'Initial Preference',
      summary: 'v1',
      content: 'First version',
      tags: ['test'],
      source: { type: 'user_feedback', ref: 'unit-test', confidence: 'confirmed' },
    });
    assert.equal(v1.version, 1);

    const v2 = store.upsert({
      id: 'test-entry',
      domain: 'personal',
      category: 'test',
      title: 'Updated Preference',
      summary: 'v2',
      content: 'Second version',
      tags: ['test'],
      source: { type: 'user_feedback', ref: 'unit-test', confidence: 'confirmed' },
    });
    assert.equal(v2.version, 2);
    assert.equal(fs.existsSync(path.join(cfg.privateDataDir, 'knowledge.sqlite')), true);
  } finally {
    store.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('WCAG 2.2 contrast calculation is mathematically accurate', () => {
  assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
  assert.equal(contrastRatio('#0F172A', '#F8FAFC') > 15, true);
  assert.equal(contrastRatio('#777777', '#888888') < 4.5, true);
});

test('End-to-end DI workflow: seed -> search -> orchestrate -> produce -> evaluate -> learn', () => {
  const { tmp, cfg } = createTempConfig();
  const store = new KnowledgeStore(cfg);
  try {
    const gCount = seedGlobalKnowledge(store);
    const pCount = seedPersonalAndProjectKnowledge(cfg, store);
    assert.ok(gCount >= 7);
    assert.ok(pCount >= 6);

    const hits = searchKnowledge(store, 'LeadPure Nexora dark mode typography');
    assert.ok(hits.length > 0);

    assert.equal(listAllSpecialists().length, 25);

    const skills = new SkillDiscoveryEngine(cfg);
    const orchestrator = new DIOrchestrator(store, skills);

    const plan = orchestrator.plan({
      title: 'Enterprise Fintech Analytics Dashboard',
      description: 'Clean, accessible B2B SaaS dashboard with high-contrast data tables and keyboard navigation.',
      platform: 'web',
    });

    assert.ok(plan.selectedSpecialists.length >= 4);
    assert.equal(plan.creativeDirection.recommendedStyle, 'Swiss Grid + Calibrated Light Precision');

    const produced = produceDeliverable(cfg, plan);
    assert.equal(fs.existsSync(produced.htmlPath), true);
    assert.equal(fs.existsSync(produced.tokensJsonPath), true);
    assert.equal(fs.existsSync(produced.svgPath), true);

    const evaluation = evaluateDeliverable({
      target: produced.htmlPath,
      html: produced.html,
      css: produced.css,
      colorPairs: produced.colorPairs,
    });

    assert.equal(evaluation.passed, true);
    assert.ok(evaluation.overallScore >= 90);
    assert.ok(evaluation.categories.accessibility.contrastChecks.every((c) => c.passesAA));

    const learning = recordValidatedLearning(store, {
      taskId: plan.taskId,
      title: plan.brief.title,
      outcome: 'success',
      evaluation,
      decisions: [{ decision: 'Swiss Grid Light', worked: true, notes: 'High contrast passed AA' }],
    });
    assert.equal(learning.domain, 'personal');
  } finally {
    store.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
