/**
 * Review board: the client-facing presentation of a DI project — brief, the three concepts
 * explored, the chosen system, every deliverable with previews, QA scorecard and next steps.
 */
import type { DesignSystemBundle } from '../design/system.js';
import type { PageContent } from '../design/compose/content.js';
import { esc } from '../design/compose/web.js';
import type { ProjectResult } from './types.js';

export function renderReviewBoard(b: DesignSystemBundle, conceptSystems: DesignSystemBundle[], r: ProjectResult, c: PageContent): string {
  const fonts = [...new Set(conceptSystems.map((s) => s.type.fontsUrl))];
  const chip = (t: string) => `<li class="chip">${esc(t)}</li>`;
  const concepts = conceptSystems
    .map((s, i) => {
      const meta = r.concepts[i];
      const chosen = meta.id === r.chosen.id;
      const swatches = [s.colors.themes[s.mode].canvas, s.colors.themes[s.mode].surface, s.colors.scales.brand[200], s.theme.accent, s.colors.scales.secondary[500], s.colors.themes[s.mode].textPrimary];
      return `<article class="concept${chosen ? ' is-chosen' : ''}" aria-labelledby="c-${meta.id}">
  <div class="concept-preview" style="background:${s.theme.canvas};color:${s.theme.textPrimary};border-radius:${s.foundations.radius.lg}px">
    <p style="font-family:${esc(s.type.stacks.display)};font-weight:${s.type.pairing.headingWeight};font-size:2rem;line-height:1.05;margin:0;text-transform:${s.type.pairing.displayCase === 'uppercase' ? 'uppercase' : 'none'}">${esc(c.heroHeadline)}</p>
    <p style="font-family:${esc(s.type.stacks.body)};font-size:.95rem;margin:.75rem 0 1.25rem;color:${s.theme.textSecondary}">${esc(c.tagline)}.</p>
    <span style="display:inline-block;padding:.6rem 1.1rem;border-radius:${s.archetype.radius === 'round' ? 999 : s.foundations.radius.md}px;background:${s.theme.accent};color:${s.theme.onAccent};font-family:${esc(s.type.stacks.body)};font-weight:600;font-size:.875rem">${esc(c.primaryCta)}</span>
  </div>
  <ol class="swatches" aria-label="Palette">${swatches.map((h) => `<li style="background:${h}" title="${h}"><span class="sr-only">${h}</span></li>`).join('')}</ol>
  <div class="stack" style="--stack:var(--space-3)">
    <div class="cluster" style="justify-content:space-between"><h3 id="c-${meta.id}">Concept ${meta.id} — ${esc(meta.title)}</h3>${chosen ? '<span class="badge badge-success">Chosen</span>' : `<span class="badge badge-neutral">Score ${meta.score}</span>`}</div>
    <p class="small muted">${esc(meta.fonts)} · ${esc(meta.mode)} · accent ${esc(meta.accent)}</p>
    <p class="small">${esc(meta.tagline)}</p>
  </div>
</article>`;
    })
    .join('\n');

  const gallery = r.deliverables
    .filter((d) => d.previews.length > 0)
    .map((d) => {
      const img = d.previews.find((p) => /desktop\.png$/.test(p)) ?? d.previews[0];
      const link = d.files.find((f) => /\.(html|pdf)$/.test(f)) ?? d.files[0];
      const mp4 = d.files.find((f) => /\.mp4$/.test(f));
      // Videos never autoplay on the board: poster frame + native controls (user-initiated motion).
      const media = mp4
        ? `<video src="${esc(mp4)}" poster="${esc(img)}" controls muted loop playsinline preload="none" aria-label="${esc(d.title)}"></video>`
        : `<a href="${esc(link)}"><img src="${esc(img)}" alt="${esc(d.title)} preview" width="1440" height="900" loading="lazy"></a>`;
      return `<figure class="shot">${media}<figcaption><strong>${esc(d.title)}</strong>${d.qa ? ` <span class="badge ${d.qa.passed ? 'badge-success' : 'badge-warning'}">QA ${d.qa.finalScore}</span>` : ''}</figcaption></figure>`;
    })
    .join('\n');

  const qaRows = r.deliverables
    .filter((d) => d.qa)
    .map((d) => `<tr><td><a href="${esc(d.qa!.file)}">${esc(d.qa!.file)}</a></td><td class="num">${d.qa!.initialScore}</td><td class="num"><strong>${d.qa!.finalScore}</strong></td><td>${d.qa!.passed ? '<span class="badge badge-success">Pass</span>' : '<span class="badge badge-warning">Review</span>'}</td><td class="num">${d.qa!.fixesApplied.length}</td><td>${esc(d.qa!.manualFollowUps[0] ?? '—')}</td></tr>`)
    .join('');

  const files = r.deliverables
    .map((d) => `<li><strong>${esc(d.title)}</strong><ul>${d.files.slice(0, 12).map((f) => `<li><a href="${esc(f)}">${esc(f)}</a></li>`).join('')}${d.files.length > 12 ? `<li class="muted">+${d.files.length - 12} more</li>` : ''}</ul>${d.notes.length ? `<p class="small muted">${esc(d.notes[0])}</p>` : ''}</li>`)
    .join('');

  const css = `body{background:var(--color-canvas)}
.board{display:grid;gap:var(--space-12);padding-block:var(--space-11)}
.board h2{font-size:var(--text-3xl);margin-bottom:var(--space-6)}
.chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:var(--space-2)}
.chip{padding:.35em .8em;border-radius:999px;background:var(--color-surface-sunken);font-size:var(--text-sm);color:var(--color-text-secondary)}
.concepts{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))}
.concept{display:grid;gap:var(--space-4);padding:var(--space-5);border:1px solid var(--color-border-subtle);border-radius:var(--radius-xl);background:var(--color-surface)}
.concept.is-chosen{border-color:var(--color-accent);box-shadow:0 0 0 2px var(--color-accent)}
.concept h3{font-size:var(--text-lg)}
.concept-preview{padding:var(--space-7);min-height:15rem;border:1px solid var(--color-border-subtle)}
.swatches{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);height:36px;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--color-border-subtle)}
.gallery{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))}
.shot{margin:0;display:grid;gap:var(--space-3)}
.shot a{display:block;border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--color-border-subtle);aspect-ratio:16/10;background:var(--color-surface-sunken)}
.shot img{width:100%;height:100%;object-fit:cover;object-position:top}
.shot video{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;border-radius:var(--radius-lg);border:1px solid var(--color-border-subtle);background:var(--color-surface-sunken)}
.files{columns:2 22rem;column-gap:var(--space-9)}
.files > li{break-inside:avoid;margin-bottom:var(--space-6)}
.files ul{margin:var(--space-2) 0;padding-inline-start:1.1rem;font-size:var(--text-sm)}
.files a{word-break:break-all}
.notice{padding:var(--space-6);border-radius:var(--radius-lg);background:var(--color-warning-subtle);color:var(--color-text);border-inline-start:4px solid var(--color-warning)}`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(r.spec.brandName)} — DI review board</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>${fonts.map((f) => `<link rel="stylesheet" href="${esc(f)}">`).join('')}
<link rel="stylesheet" href="assets/tokens.css"><link rel="stylesheet" href="assets/styles.css"><style>${css}</style></head>
<body><a class="skip-link" href="#main">Skip to content</a>
<header class="site-header"><div class="container nav"><span class="brand">${esc(r.spec.brandName)}</span><span class="small muted mono">${esc(r.taskId)}</span></div></header>
<main id="main" class="container board">
<section class="stack" style="--stack:var(--space-5)"><span class="eyebrow">DESIGN INTELLIGENCE · Review board</span><h1>${esc(r.spec.brandName)}: ${esc(r.chosen.title)}</h1><p class="lead">${esc(r.spec.raw)}</p>
<ul class="chips">${[r.spec.industry, ...r.spec.tone.slice(0, 4), ...r.spec.deliverables, r.spec.contrastLevel === 'AAA' ? 'WCAG AAA' : 'WCAG AA'].map(chip).join('')}</ul></section>
<section aria-labelledby="concepts-h"><h2 id="concepts-h">Three directions explored</h2><div class="concepts">${concepts}</div>
<div class="stack" style="--stack:var(--space-3);margin-top:var(--space-7)"><h3 style="font-size:var(--text-xl)">Why concept ${esc(r.chosen.id)}</h3><ul>${r.chosen.rationale.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></section>
<section aria-labelledby="del-h"><h2 id="del-h">Deliverables</h2><div class="gallery">${gallery || '<p class="muted">Previews appear when a browser is available.</p>'}</div></section>
${qaRows ? `<section aria-labelledby="qa-h"><h2 id="qa-h">Quality assurance</h2><p class="muted" style="margin-bottom:var(--space-5)">Rendered in ${'a real headless browser'} at 390, 820 and 1440 px: contrast on computed colors, target sizes, names, structure, focus, reduced motion and overflow. Failures were fixed automatically where safe.</p><div class="table-wrap"><table><caption class="sr-only">QA results per page</caption><thead><tr><th scope="col">Page</th><th scope="col" class="num">Before</th><th scope="col" class="num">After</th><th scope="col">Status</th><th scope="col" class="num">Auto-fixes</th><th scope="col">Follow-up</th></tr></thead><tbody>${qaRows}</tbody></table></div></section>` : ''}
${r.skills?.applied.length ? `<section aria-labelledby="skills-h"><h2 id="skills-h">Skills applied</h2><p class="muted">Your brief always takes precedence; these skills guided craft where they did not conflict with it.</p><ul class="files">${r.skills.applied.map((s) => `<li><strong>${esc(s.name)}</strong> <span class="badge ${s.trust === 'local' ? 'badge-warning' : 'badge-success'}">${s.trust === 'di' ? 'DI pack' : s.trust === 'vetted' ? 'Vetted' : 'Local'}</span> — ${esc(s.topics.join(', '))}. <span class="muted">Enforced by ${esc(s.enforcedBy)}.</span></li>`).join('')}</ul></section>` : ''}
${r.critique ? `<section aria-labelledby="crit-h"><h2 id="crit-h">AI vision critique</h2><p>${esc(r.critique.summary)}</p><ul>${r.critique.issues.slice(0, 6).map((i) => `<li><strong>${esc(i.area)}</strong> (${esc(i.severity)}): ${esc(i.description)}</li>`).join('')}</ul><p class="small muted">Applied ${r.critique.appliedPatches.length} patch(es); reverted ${r.critique.rejectedPatches.length} that lowered QA.</p></section>` : ''}
<section aria-labelledby="files-h"><h2 id="files-h">Files</h2><ul class="files">${files}</ul></section>
<section class="notice" aria-label="Content notice"><p><strong>Before publishing:</strong> copy, metrics, testimonials and partner names are sample content generated from the brief. Replace them with real, verified material.${r.warnings.length ? ` Warnings: ${esc(r.warnings.slice(0, 3).join(' · '))}` : ''}</p></section>
</main></body></html>`;
}
