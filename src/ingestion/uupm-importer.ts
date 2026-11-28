import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (ch === '"' && inQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      if (cell.length > 0 || row.length > 0) {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      }
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

/**
 * Imports structured CSV design intelligence from UI/UX Pro Max (`ui-ux-pro-max/data/*.csv`)
 * directly into DI Brain's `global` knowledge partition.
 */
export function importUupmCsvIntelligence(config: DIConfig, store: KnowledgeStore): number {
  // Prefer the vetted, commit-pinned copy vendored in the repo; fall back to a local install of the skill.
  const dataDir = [path.join(config.rootDir, 'external-skills', 'nextlevelbuilder-ui-ux-pro-max-skill', 'ui-ux-pro-max', 'data'), path.join(config.skillsDir, 'ui-ux-pro-max', 'data')].find((d) => fs.existsSync(d));
  if (!dataDir) return 0;

  const datasets: Array<{ file: string; id: string; title: string; tags: string[] }> = [
    { file: 'styles.csv', id: 'uupm-styles', title: 'UI/UX Pro Max: Visual Styles Matrix', tags: ['uupm', 'styles', 'aesthetics'] },
    { file: 'colors.csv', id: 'uupm-colors', title: 'UI/UX Pro Max: Industry Color Palettes', tags: ['uupm', 'colors', 'palettes'] },
    { file: 'typography.csv', id: 'uupm-typography', title: 'UI/UX Pro Max: Font Pairings & Moods', tags: ['uupm', 'typography', 'fonts'] },
    { file: 'ui-reasoning.csv', id: 'uupm-reasoning', title: 'UI/UX Pro Max: Product UI Reasoning Rules', tags: ['uupm', 'reasoning', 'patterns'] },
    { file: 'ux-guidelines.csv', id: 'uupm-ux-guidelines', title: 'UI/UX Pro Max: Prioritized UX & A11y Rules', tags: ['uupm', 'ux', 'accessibility'] },
  ];

  let count = 0;
  for (const ds of datasets) {
    const fp = path.join(dataDir, ds.file);
    if (!fs.existsSync(fp)) continue;
    const raw = fs.readFileSync(fp, 'utf8');
    const rows = parseCsvRows(raw);
    if (rows.length < 2) continue;

    const headers = rows[0];
    const records = rows.slice(1, 101).map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        if (r[idx]) obj[h] = r[idx];
      });
      return obj;
    });

    store.upsert({
      id: ds.id,
      domain: 'global',
      category: 'uupm_design_intelligence',
      title: ds.title,
      summary: `Imported ${rows.length - 1} structured records from ${ds.file}`,
      content: JSON.stringify(records, null, 2).slice(0, 12000),
      tags: ds.tags,
      source: { type: 'skill', ref: fp, confidence: 'confirmed' },
    });
    count++;
  }
  return count;
}
