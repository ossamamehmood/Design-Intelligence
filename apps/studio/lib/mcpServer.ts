/**
 * The JSON-RPC side of DI's remote MCP server (app/api/mcp). Stateless: initialize is answered but nothing is kept,
 * so any instance can serve any request. Supports the 2024-11-05 through 2025-11-25 protocol versions, and the
 * stateless 2026-07-28 style (protocol version in _meta, no initialize).
 */
import { planReel } from './reelServer';
import { designFacts, totalOf } from './reel';
import pkg from '../package.json';
import { FORMATS, designRules, runDesign, SITE, type DesignArgs } from './remote';
import { STYLES, FAMILIES } from './styles';
import { allowFree } from './freePool';
import { sourceId } from './learnStore';
import { getText, LIBRARY_SIZE, lintSkill, rawSkillUrl, searchLibrary, type SkillReport } from './skillBuilder';
import { runSkillBuild } from './skillRun';
import { makeIcon } from './icon';
import { ANIMATE } from './motionPrompt';
import { LANGS } from './lang';
import { APP_RESOURCES, APP_TOOL_META, appMeta, readAppResource } from './mcpApp';
import { rebuildImage } from './fromImage';
import { loadDesign, saveDesign } from './mcpStore';

export interface Rpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown> & { _meta?: Record<string, unknown> };
}

export const DI_SERVER = { name: 'design-intelligence', title: 'DESIGN INTELLIGENCE (DI)', version: pkg.version };
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MODERN = ['2026-07-28'];
const META_VERSION = 'io.modelcontextprotocol/protocolVersion';

export const INSTRUCTIONS = `DESIGN INTELLIGENCE (DI) designs finished, on-brand visuals from a brief, on free AI models.
- Use "design" whenever the user wants something designed: a landing page or website, web app screen, dashboard, mobile app screens, social post, carousel, story or Shorts cover, video thumbnail, link preview image, podcast or album cover, ad set in five sizes, poster, infographic, App Store screenshots, flyer, business card, pitch deck, brand identity, logo concepts, email, design system or motion piece. Pass the user's brief in their own words, with every name, colour, fact and constraint they gave. It designs in 25 languages, right to left included (set "language" or write the brief in that language).
- It returns a preview link, an edit link and a design_id. Always give the user both links. The page HTML is included when it is small; for a larger one, call "get_design" only if you need the code (to save it or show it as an artifact / canvas). The edit link opens it in DI Studio to edit it visually, export it (Figma, PNG, PDF, print-ready PDF with bleed, PowerPoint) or change parts of it by clicking.
- Use "refine_design" to change a design DI made: pass its design_id (or its HTML) and the change in plain words. It edits that page; it does not start again.
- Use "animate_design" to add motion to a design DI made (CSS animations that export to video, HyperFrames or Lottie in DI Studio).
- Use "plan_reel" for a 15 to 30 second reel or promo storyboard cut from a design DI made (scenes, timings, voice lines, music mood, checked for pacing and time to read). The finished MP4 with music and voice is made in DI Studio.
- Use "image_to_design" to turn a flat picture of a design (screenshot, poster, post) into an editable design with live text and layers.
- Use "make_icon" for one icon as SVG, or a small Lottie animation, from a sentence.
- Use "design_rules" to read DI's design rules for a format when you design something yourself.
- Skills: "find_skills" searches DI's library of security-scanned design skills, "check_skill" checks a SKILL.md (authoring rules plus DI's security scan), and "build_skill" writes a new skill or improves one, learning from scanned open-source skills.
- DI states only the facts the brief gives (no made-up prices, offers, reviews or stats). A design takes 20 seconds to about 3 minutes.`;

const FORMAT_IDS = FORMATS.map((f) => f.id);

const TOOLS = [
  {
    name: 'design',
    _meta: APP_TOOL_META,
    title: 'Design something',
    description:
      'Design a finished visual from a brief with DI: landing page, web app screen, dashboard, mobile app, social post, carousel, story or Shorts cover, video thumbnail, link preview, podcast cover, ad set (five sizes), poster, infographic, App Store screenshots, flyer, business card, pitch deck, brand identity, logo concepts, email, design system or motion piece. Returns one self-contained HTML file plus a link to open it in DI Studio. Takes 20 s to about 3 minutes.',
    inputSchema: {
      type: 'object',
      properties: {
        brief: { type: 'string', description: "What to design, in the user's own words: the brand or product, what it does, who it's for, and any copy, colours, facts or constraints they gave.", maxLength: 8000 },
        format: { type: 'string', enum: FORMAT_IDS, description: 'What kind of design. Default: landing.' },
        brand_color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional brand colour as #RRGGBB.' },
        theme: { type: 'string', enum: ['auto', 'light', 'dark'], description: 'Light or dark. Default: auto (DI picks for the direction).' },
        reference: { type: 'string', description: 'Optional https:// link to a public website to design in the style of.' },
        style: { type: 'string', enum: STYLES.map((s) => s.id), description: 'Optional visual style from DI (see list_styles), like bento, art-deco or y2k. Default: DI reads it from the brief.' },
        language: { type: 'string', enum: LANGS.map((l) => l.code), description: 'Optional language for every word in the design (ar, he, fa and ur are laid out right to left). Default: DI reads it from the brief.' },
      },
      required: ['brief'],
      additionalProperties: false,
    },
    annotations: { title: 'Design something', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'refine_design',
    _meta: APP_TOOL_META,
    title: 'Change a design',
    description: 'Change a design DI made: pass its full HTML and what to change in plain words ("bigger headline", "add a pricing section", "make it dark"). Returns the updated HTML.',
    inputSchema: {
      type: 'object',
      properties: {
        design_id: { type: 'string', description: 'The design_id (or preview link) DI returned. Use this instead of html.', maxLength: 500 },
        html: { type: 'string', description: 'The full HTML of the design to change, when there is no design_id.', maxLength: 400000 },
        instruction: { type: 'string', description: 'What to change, in plain words.', maxLength: 2000 },
        brief: { type: 'string', description: 'The original brief, if you have it. Helps DI keep facts and voice.', maxLength: 8000 },
        format: { type: 'string', enum: FORMAT_IDS, description: 'The format of the design. Default: landing.' },
      },
      required: ['instruction'],
      additionalProperties: false,
    },
    annotations: { title: 'Change a design', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'animate_design',
    _meta: APP_TOOL_META,
    title: 'Animate a design',
    description: "Add purposeful motion to a design DI made: the hero arrives first, the rest follows in reading order and everything settles by 2.5 s, with a reduced-motion fallback. Keeps layout, words and colours. Returns the animated HTML; open it in DI Studio to export a video (.mp4), a HyperFrames project or a Lottie.",
    inputSchema: {
      type: 'object',
      properties: {
        design_id: { type: 'string', description: 'The design_id (or preview link) DI returned. Use this instead of html.', maxLength: 500 },
        html: { type: 'string', description: 'The full HTML of the design to animate, when there is no design_id.', maxLength: 400000 },
        format: { type: 'string', enum: FORMAT_IDS, description: 'The format of the design. Default: landing.' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Animate a design', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'make_icon',
    title: 'Make an icon',
    description: 'One icon from a sentence, on free open models: a clean SVG (24 px line style unless asked for solid), or a small Lottie animation of it. Returns the SVG or Lottie JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'What the icon shows, like "a paper plane" or "a shield with a check".', maxLength: 300 },
        format: { type: 'string', enum: ['svg', 'lottie'], description: 'svg (default) or lottie for an animated icon.' },
        color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional colour as #RRGGBB.' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    annotations: { title: 'Make an icon', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'plan_reel',
    title: 'Plan a reel',
    description: "A 15 to 30 second reel or promo storyboard cut from a design: scenes with on-screen lines, timings, voice-over lines and a music mood. DI's reel critic checks the hook, the time each line needs to be read, voice fit, the ending and stock phrasing, and fixes the timing. Uses only the design's own words. Render it with music and voice in DI Studio (Export, Reel).",
    inputSchema: {
      type: 'object',
      properties: {
        design_id: { type: 'string', description: 'The design_id (or preview link) DI returned. Use this instead of html.', maxLength: 500 },
        html: { type: 'string', description: 'The design as HTML (a design DI made, or any landing page), when there is no design_id.', maxLength: 600000 },
        aspect: { type: 'string', enum: ['9:16', '16:9', '1:1'], description: '9:16 (default) for Reels, Shorts and TikTok; 16:9 for a wide promo.' },
        seconds: { type: 'number', minimum: 15, maximum: 30, description: 'Target length, 15 to 30 seconds (default 20).' },
        voice: { type: 'boolean', description: 'Write voice-over lines (default true).' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Plan a reel', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'image_to_design',
    _meta: APP_TOOL_META,
    title: 'Turn a picture into an editable design',
    description: 'Rebuild a flat picture of a design (a screenshot, a poster, a social post, a thumbnail) as an editable DI design: live text, real fonts and colours, shapes as SVG and named layers. Photos inside it are marked with data-di-crop boxes (percent of the original) so you can cut them from the picture. Returns HTML. Takes 5 to 60 s.',
    inputSchema: {
      type: 'object',
      properties: {
        image: { type: 'string', description: 'The picture as a data URL (PNG, JPEG or WebP, up to about 3 MB).', maxLength: 4500000 },
        width: { type: 'number', minimum: 16, description: 'The picture width in pixels.' },
        height: { type: 'number', minimum: 16, description: 'The picture height in pixels.' },
      },
      required: ['image', 'width', 'height'],
      additionalProperties: false,
    },
    annotations: { title: 'Turn a picture into an editable design', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'get_design',
    title: 'Get a design as HTML',
    description: 'The full HTML of a design DI made, by its design_id or preview link: to save it as a file or show it.',
    inputSchema: { type: 'object', properties: { design_id: { type: 'string', description: 'The design_id or preview link DI returned.', maxLength: 500 } }, required: ['design_id'], additionalProperties: false },
    annotations: { title: 'Get a design as HTML', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_formats',
    title: 'List design formats',
    description: 'The formats DI designs, with their canvas sizes and what each must contain.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'List design formats', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_styles',
    title: 'List design styles',
    description: "DI's 30 visual styles in 6 families (structured, editorial, expressive, soft, luxe, nostalgic), each with its look, type, rules and what to avoid. Pass a style id to design.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'List design styles', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'design_rules',
    title: 'Read DI design rules',
    description: "DI's design rules for a format (composition, type, colour, copy, facts, anti-slop checks). Read them before designing something yourself, so it meets DI's bar.",
    inputSchema: {
      type: 'object',
      properties: { format: { type: 'string', enum: FORMAT_IDS, description: 'Which format. Default: landing.' } },
      additionalProperties: false,
    },
    annotations: { title: 'Read DI design rules', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'find_skills',
    title: 'Find design skills',
    description: `Search DI's library of ${LIBRARY_SIZE} design skills (Agent Skills, SKILL.md), every one scanned by DI's security check. Returns names, descriptions, licences and raw SKILL.md links an agent can read.`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What the skill should help with, e.g. "poster layout", "dark mode colour", "logo design".', maxLength: 300 },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: 'How many to return. Default 8.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { title: 'Find design skills', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'check_skill',
    title: 'Check a skill',
    description: "Check a SKILL.md against the Agent Skills authoring rules (name, description, structure, examples, checklist, length) and DI's security scan (prompt injection, hidden text, remote code, credentials, exfiltration). Pass the file or a GitHub link. Returns a 0-100 score and how to fix each problem.",
    inputSchema: {
      type: 'object',
      properties: {
        skill: { type: 'string', description: 'The full SKILL.md text.', maxLength: 200000 },
        url: { type: 'string', description: 'Or a GitHub link to a SKILL.md, its folder or its repository.', maxLength: 500 },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Check a skill', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'build_skill',
    title: 'Build or improve a skill',
    description: "Write a new Agent Skill (SKILL.md) from a goal, or improve an existing one, on free models. DI learns from its own scanned skill library and from MIT or Apache-2.0 skills on GitHub; every reference is security-scanned before a model reads it, and the draft is checked and scanned before it is returned. Takes 30 seconds to 2 minutes.",
    inputSchema: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: 'What the skill should teach an agent to do, in plain words.', maxLength: 2000 },
        skill: { type: 'string', description: 'Optional: a SKILL.md to improve.', maxLength: 60000 },
        url: { type: 'string', description: 'Optional: a GitHub link to a skill to improve.', maxLength: 500 },
        references: { type: 'array', items: { type: 'string', maxLength: 500 }, maxItems: 3, description: 'Optional GitHub links to skills to learn from.' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Build or improve a skill', readOnlyHint: true, openWorldHint: true },
  },
];

const PROMPTS = [
  { name: 'design_landing_page', title: 'Design a landing page', description: 'Design a landing page with DI from a short description.', arguments: [{ name: 'about', description: 'What the product or business is, and who it is for.', required: true }] },
  { name: 'design_social_post', title: 'Design a social post', description: 'Design an Instagram or LinkedIn post with DI.', arguments: [{ name: 'about', description: 'What the post announces or says.', required: true }] },
];

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string
  ) {
    super(message);
  }
}

const text = (t: string) => ({ type: 'text', text: t });

/** A page up to this size travels in the reply; a larger one stays behind its links (chat apps cut long results). */
const INLINE_HTML = 24_000;
const GONE = 'No saved design has that id. Pass the design HTML instead, or design it again.';

async function callTool(name: string, args: Record<string, unknown>, req: Request, progress?: (m: string) => void) {
  if (name === 'get_design') {
    const d = await loadDesign(String(args.design_id ?? ''));
    return d ? { content: [text(d.html)], structuredContent: { title: d.title, kind: d.kind, html_chars: d.html.length } } : { isError: true, content: [text(GONE)] };
  }
  if (typeof args.design_id === 'string' && args.design_id && !args.html && ['refine_design', 'animate_design', 'plan_reel'].includes(name)) {
    const d = await loadDesign(args.design_id);
    if (!d) return { isError: true, content: [text(GONE)] };
    args = { ...args, html: d.html, format: args.format ?? d.kind };
  }
  if (name === 'list_formats') {
    return { content: [text(FORMATS.map((f) => `- ${f.id}: ${f.label}, ${f.width}${f.height ? `x${f.height}` : ' wide, responsive'}. ${f.what}`).join('\n'))], structuredContent: { formats: FORMATS } };
  }
  if (name === 'list_styles') {
    const out = FAMILIES.map((f) => `${f.name} (${f.blurb}):\n${STYLES.filter((s) => s.family === f.id).map((s) => `- ${s.id}: ${s.name}. ${s.look} Avoid: ${s.avoid.join('; ')}.`).join('\n')}`).join('\n\n');
    return { content: [text(out)], structuredContent: { families: FAMILIES, styles: STYLES.map(({ cues: _c, ...s }) => s) } };
  }
  if (name === 'design_rules') return { content: [text(designRules(typeof args.format === 'string' ? args.format : undefined))] };
  if (name === 'find_skills') {
    const limit = Math.min(20, Math.max(1, Number(args.limit) || 8));
    const found = searchLibrary(String(args.query ?? ''), limit);
    if (!found.length) return { content: [text('No skill in the library matches that. Try other words, or use build_skill to write one.')], structuredContent: { skills: [] } };
    return { content: [text(found.map((r) => `- ${r.name} (${r.license}): ${r.description}\n  ${r.raw}`).join('\n'))], structuredContent: { skills: found } };
  }
  if (name === 'check_skill') {
    let md = typeof args.skill === 'string' ? args.skill : '';
    if (!md && typeof args.url === 'string') {
      const raw = rawSkillUrl(args.url);
      md = raw ? ((await getText(raw, fetch, 10_000)) ?? '') : '';
      if (!md) return { isError: true, content: [text("Couldn't fetch a SKILL.md from that link. Pass the file text instead.")] };
    }
    if (!md.trim()) return { isError: true, content: [text('Pass the SKILL.md text or a GitHub link to it.')] };
    const r = lintSkill(md);
    return { content: [text(skillSummary(r))], structuredContent: { ...r } };
  }
  if (name === 'build_skill') {
    if (!allowFree(sourceId(req))) return { isError: true, content: [text(`Today's free runs are used up. Try again tomorrow, or use the builder in DI Studio with your own key: ${SITE}/skills`)] };
    try {
      const r = await runSkillBuild({ goal: args.goal as string | undefined, skill: args.skill as string | undefined, url: args.url as string | undefined, references: Array.isArray(args.references) ? (args.references as string[]) : [] }, req.signal, progress);
      const used = r.refs.filter((x) => x.used);
      const summary = [
        `${r.before ? `Improved the skill from ${r.before.score} to ${r.report.score}/100` : `Wrote the skill "${r.report.name}", ${r.report.score}/100 on DI's checks`} with ${r.model} in ${r.seconds} s. It passed DI's security scan.`,
        used.length ? `Learned from: ${used.map((x) => `${x.name} (${x.license}, ${x.url})`).join('; ')}.` : 'No reference skills were used.',
        `Save it as ${r.report.name || 'my-skill'}/SKILL.md in your skills folder.`,
      ].join('\n');
      return { content: [text(summary), text(r.skill)], structuredContent: { name: r.report.name, score: r.report.score, before: r.before?.score ?? null, model: r.model, seconds: r.seconds, references: r.refs, checks: r.report.checks } };
    } catch (err) {
      const e = err as Error & { report?: SkillReport };
      return { isError: true, content: [text(`${e.message}${e.report ? `\n\n${skillSummary(e.report)}` : ''}`)] };
    }
  }
  if (name === 'plan_reel') {
    if (typeof args.html !== 'string' || args.html.length < 40) return { isError: true, content: [text('Pass the design HTML to cut a reel from.')] };
    if (!allowFree(sourceId(req))) return { isError: true, content: [text(`Today's free runs are used up. Try again tomorrow: ${SITE}/studio`)] };
    const aspect = args.aspect === '16:9' || args.aspect === '1:1' ? args.aspect : '9:16';
    const secs = typeof args.seconds === 'number' && args.seconds >= 15 && args.seconds <= 30 ? Math.round(args.seconds) : 20;
    const r = await planReel(designFacts(args.html.slice(0, 600_000)), '', aspect, secs, args.voice !== false, AbortSignal.any([req.signal, AbortSignal.timeout(80_000)]));
    const lines = r.plan.scenes.map((sc, i) => `${i + 1}. ${sc.kind}, ${sc.dur} s: "${sc.head}"${sc.sub ? ` / ${sc.sub}` : ''}${sc.voice ? `  (voice: ${sc.voice})` : ''}`);
    const summary = [`Reel storyboard, ${aspect}, ${totalOf(r.plan)} s, music: ${r.plan.music} at ${r.plan.bpm} bpm.`, ...lines, `Reel check: ${r.before.score} before DI's fixes, ${r.after.score}/100 after.${r.after.issues.length ? ` Still to look at: ${r.after.issues.map((i) => i.msg).join(' ')}` : ''}`, `Make the MP4 with music and voice in DI Studio: ${SITE}/studio (Export, Reel).`].join('\n');
    return { content: [text(summary)], structuredContent: { plan: r.plan, before: r.before.score, after: r.after.score, issues: r.after.issues, model: r.model } };
  }
  if (name === 'image_to_design') {
    const image = typeof args.image === 'string' ? args.image : '';
    const w = Number(args.width), h = Number(args.height);
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return { isError: true, content: [text('Pass the picture as a PNG, JPEG or WebP data URL.')] };
    if (image.length > 4_500_000) return { isError: true, content: [text('That picture is too large. Scale it to 1600 px or less.')] };
    if (!(w > 16 && h > 16 && w < 20000 && h < 40000)) return { isError: true, content: [text("Pass the picture's width and height in pixels.")] };
    if (!allowFree(sourceId(req))) return { isError: true, content: [text(`Today's free runs are used up. Try again tomorrow: ${SITE}/studio`)] };
    const r = await rebuildImage(image, w, h, AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]));
    if (!r) return { isError: true, content: [text('No free vision model could rebuild that picture right now. Try again in a minute.')] };
    const summary = `Rebuilt the picture as an editable ${r.kind} design (${r.width}x${r.height ?? 'auto'}) with ${r.model} in ${r.seconds} s.${r.photos ? ` ${r.photos} photo${r.photos > 1 ? 's are' : ' is'} marked with data-di-crop (x,y,w,h in percent of the original): cut them from the picture, or open DI Studio and use Make it editable, which does it for you.` : ''} Edit and export it in DI Studio: ${SITE}/studio`;
    return { _meta: appMeta(r.html, { studioUrl: `${SITE}/studio`, width: r.width, height: r.height, label: FORMATS.find((f) => f.id === r.kind)?.label ?? r.kind }), content: [text(summary), text(r.html)], structuredContent: { kind: r.kind, width: r.width, height: r.height, model: r.model, seconds: r.seconds, photos: r.photos } };
  }
  if (name === 'make_icon') {
    const prompt = typeof args.prompt === 'string' ? args.prompt.trim().slice(0, 300) : '';
    if (prompt.length < 2) return { isError: true, content: [text('Describe the icon in a few words.')] };
    if (!allowFree(sourceId(req))) return { isError: true, content: [text(`Today's free runs are used up. Try again tomorrow: ${SITE}/studio`)] };
    const format = args.format === 'lottie' ? 'lottie' : 'svg';
    const color = typeof args.color === 'string' && /^#[0-9a-f]{6}$/i.test(args.color) ? args.color : null;
    const r = await makeIcon(prompt, format, color, AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]));
    if (!r) return { isError: true, content: [text('The icon models are busy. Try again in a minute.')] };
    const body = r.lottie ? JSON.stringify(r.lottie) : r.svg!;
    const what = r.lottie ? 'Lottie animation (save as .json)' : 'SVG icon (save as .svg)';
    return { content: [text(`${r.note ? `${r.note} ` : ''}Made a ${what} with ${r.source}.`), text(body)], structuredContent: { format: r.lottie ? 'lottie' : 'svg', source: r.source } };
  }
  if (name === 'animate_design') {
    if (typeof args.html !== 'string' || !args.html) return { isError: true, content: [text('Pass the design HTML to animate.')] };
    args = { html: args.html, format: args.format, instruction: ANIMATE, brief: 'Animate this design.' };
    name = 'refine_design';
  }
  if (name !== 'design' && name !== 'refine_design') throw new RpcError(-32602, `Unknown tool: ${name}`);
  const a: DesignArgs =
    name === 'design'
      ? { brief: String(args.brief ?? ''), format: args.format as string | undefined, brand_color: args.brand_color as string | undefined, theme: args.theme as DesignArgs['theme'], reference: args.reference as string | undefined, style: typeof args.style === 'string' ? args.style : undefined, language: typeof args.language === 'string' ? args.language : undefined }
      : { brief: String(args.brief ?? 'Change this design as asked.'), format: args.format as string | undefined, html: String(args.html ?? ''), instruction: String(args.instruction ?? '') };
  if (name === 'refine_design' && (!a.html || !a.instruction)) return { isError: true, content: [text('Pass the design HTML and the change you want.')] };
  try {
    const r = await runDesign(req, a, progress);
    const size = r.height ? `${r.width}x${r.height}` : `${r.width} px wide, responsive`;
    const label = FORMATS.find((f) => f.id === r.format)?.label ?? r.format;
    const saved = await saveDesign(SITE, { title: a.brief.slice(0, 80), kind: r.format, html: r.html }, { width: r.width, height: r.height });
    const inline = !saved || r.html.length <= INLINE_HTML;
    const editUrl = saved?.edit_url ?? r.studioUrl;
    const summary = [
      `${name === 'design' ? 'Designed' : 'Updated'} a ${label.toLowerCase()} (${size})${r.direction ? ` in the "${r.direction}" direction` : ''} with ${r.model} in ${r.seconds} s${r.quality != null ? `, layout check ${r.quality}/100` : ''}.`,
      ...(saved
        ? [`Preview: ${saved.preview_url}`, `Edit and export (Figma, PNG, PDF, PowerPoint, .di): ${saved.edit_url}`, `design_id: ${saved.design_id}  (pass it to refine_design to change this page)`, 'Give the user both links exactly as written, with everything after the #.', ...(inline ? [] : ['The page is too long to repeat here: call get_design with the design_id if you need its HTML.'])]
        : [`Save the HTML below as a .html file (or render it) to view it. Edit and export it in DI Studio: ${r.studioUrl}`]),
      'Photos in the design are generated from their descriptions when the page opens.',
    ].join('\n');
    return { _meta: appMeta(r.html, { studioUrl: editUrl, width: r.width, height: r.height, label }), content: inline ? [text(summary), text(r.html)] : [text(summary)], structuredContent: { format: r.format, width: r.width, height: r.height, model: r.model, quality: r.quality, seconds: r.seconds, direction: r.direction ?? null, studio_url: editUrl, html_chars: r.html.length, ...(saved ?? {}) } };
  } catch (err) {
    return { isError: true, content: [text(`${(err as Error).message} You can also design it in DI Studio: ${SITE}/studio`)] };
  }
}

function skillSummary(r: SkillReport): string {
  const bad = r.checks.filter((c) => !c.ok);
  const high = r.findings.filter((f) => f.level === 'high');
  return [
    `${r.name || 'Unnamed skill'}: ${r.score}/100. ${r.safe ? "Passes DI's security scan." : `FAILS DI's security scan: ${high.map((f) => `line ${f.line} (${f.rule})`).join(', ')}.`}`,
    bad.length ? `To fix:\n${bad.map((c) => `- ${c.label}${c.level === 'must' ? ' (required)' : ''}: ${c.fix}`).join('\n')}` : 'Every check passes.',
  ].join('\n');
}

/** Answers one JSON-RPC message (null for notifications). `notify` sends progress while a tool runs. */
export async function handleRpc(msg: Rpc, req: Request, notify?: (m: unknown) => void): Promise<Record<string, unknown> | null> {
  const id = msg.id ?? null;
  if (!msg || typeof msg.method !== 'string') return msg?.id === undefined ? null : { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } };
  if (msg.id === undefined || msg.method.startsWith('notifications/')) return null;
  const p = msg.params ?? {};
  const modernVersion = typeof p._meta?.[META_VERSION] === 'string' ? String(p._meta[META_VERSION]) : null;
  const ok = (result: Record<string, unknown>) => ({ jsonrpc: '2.0', id, result: modernVersion ? { resultType: 'complete', ...result } : result });
  try {
    if (modernVersion && !MODERN.includes(modernVersion)) throw new RpcError(-32022, 'Unsupported protocol version');
    switch (msg.method) {
      case 'initialize': {
        const asked = typeof p.protocolVersion === 'string' ? p.protocolVersion : '';
        return ok({ protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0], capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } }, serverInfo: DI_SERVER, instructions: INSTRUCTIONS });
      }
      case 'server/discover':
        return ok({ supportedVersions: [...MODERN, ...LEGACY], capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } }, serverInfo: DI_SERVER, instructions: INSTRUCTIONS });
      case 'ping':
      case 'logging/setLevel':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS });
      case 'resources/list':
        return ok({ resources: APP_RESOURCES });
      case 'resources/read': {
        const r = readAppResource(String(p.uri ?? ''));
        if (!r) throw new RpcError(-32002, `Resource not found: ${String(p.uri ?? '')}`);
        return ok(r);
      }
      case 'resources/templates/list':
        return ok({ resourceTemplates: [] });
      case 'prompts/list':
        return ok({ prompts: PROMPTS });
      case 'prompts/get': {
        const name = String(p.name ?? '');
        const about = String((p.arguments as Record<string, unknown> | undefined)?.about ?? '').slice(0, 2000);
        const fmt = name === 'design_social_post' ? 'social' : name === 'design_landing_page' ? 'landing' : null;
        if (!fmt) throw new RpcError(-32602, `Unknown prompt: ${name}`);
        return ok({ messages: [{ role: 'user', content: { type: 'text', text: `Use DI's "design" tool with format "${fmt}" to design this: ${about}` } }] });
      }
      case 'tools/call': {
        const name = String(p.name ?? '');
        if (!TOOLS.some((t) => t.name === name)) throw new RpcError(-32602, `Unknown tool: ${name}`);
        const token = p._meta?.progressToken as string | number | undefined;
        let n = 0;
        const progress = token !== undefined && notify ? (message: string) => notify({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: token, progress: ++n, message } }) : undefined;
        return ok(await callTool(name, (p.arguments as Record<string, unknown>) ?? {}, req, progress));
      }
      default:
        throw new RpcError(-32601, `Method not found: ${msg.method}`);
    }
  } catch (err) {
    const code = err instanceof RpcError ? err.code : -32603;
    return { jsonrpc: '2.0', id, error: { code, message: (err as Error).message } };
  }
}
