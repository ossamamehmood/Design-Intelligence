/**
 * Model Context Protocol server core — dual-era, transport-agnostic, zero dependencies.
 *
 * Modern (2026-07-28): stateless; every request carries _meta["io.modelcontextprotocol/protocolVersion"]
 * and clientCapabilities; server/discover; results carry resultType (+ ttlMs/cacheScope where cacheable).
 * Legacy (2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05): initialize handshake, ping, plain results.
 * Works with Claude (Desktop/Code/claude.ai), ChatGPT developer mode (remote HTTP), OpenAI Codex & Agents SDK,
 * Gemini CLI, Cursor, Windsurf, VS Code/Copilot, Cline, Roo, Continue, Zed, JetBrains, Goose, LM Studio, …
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Caller, DIRuntime } from '../core/runtime.js';
import { invokeTool, toMcpResult } from '../core/invoke.js';
import { toMcpTools, DI_VERSION } from './schemas.js';
import { ARCHETYPES } from '../design/direction/archetypes.js';
import { FONT_PAIRINGS } from '../design/typography/type-system.js';
import { GLOBAL_BRAND_SYSTEMS } from '../research/brand-systems.js';
import { loadSkill } from '../skills/runtime.js';
import { PRECEDENCE, skillTrust } from '../skills/router.js';
import { redactDeep } from '../ai/privacy.js';

export const MODERN_VERSIONS = ['2026-07-28'];
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const META_CAPS = 'io.modelcontextprotocol/clientCapabilities';
const META_SERVER = 'io.modelcontextprotocol/serverInfo';

export const SERVER_INFO = { name: 'design-intelligence', title: 'DESIGN INTELLIGENCE (DI)', version: DI_VERSION };

export const INSTRUCTIONS = `DESIGN INTELLIGENCE (DI) is an autonomous design studio. Use it whenever the user wants something designed or a design checked.
- The user's command is the spec: keep their brand name, colours, fonts, copy, deliverables and constraints intact. Skills and DI defaults improve craft; they never override what the user asked for.
- Simplest path: pass the user's request verbatim to di_do. It detects the job, keeps every value they typed, picks the best skills, runs the right tool and returns the result (or asks for what is missing, e.g. which page to fix).
- To produce work: call di_design_project with the user's brief (it returns real files: brand identity, websites with motion/3D, apps, design systems, social, print, deck, email, MP4 motion graphics, art — rendered and audited). It routes the brief to the best skills automatically and returns them. Pass your own copy in "content" if you have written it.
- For any other design task, start with di_skill_plan(task) to get the right skills and their key rules, load them with di_load_skill (or read di://skills/<name>), then work with the DI tool it names.
- To explore first: di_analyze_brief → di_creative_directions; for parts: di_color_palette, di_type_system, di_design_tokens, di_logo_concepts, di_motion_system, di_spring_easing, di_3d_scene, di_motion_video.
- To check or fix any page: di_audit_design / di_fix_design / di_critique_design.
- Fetch outputs with di_read_file. Ask the user to rate results with di_record_feedback so DI learns their taste.
Copy, metrics and testimonials DI writes are sample content; tell the user to replace them before publishing.`;

const CAPABILITIES = { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false }, completions: {} };

export interface JsonRpcMessage {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown> & { _meta?: Record<string, unknown> };
  result?: unknown;
  error?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: Record<string, unknown>;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpSession {
  legacyVersion?: string;
}

export interface HandleHooks {
  notify?: (message: Record<string, unknown>) => void;
}

export class McpError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data?: unknown
  ) {
    super(message);
  }
}

export function isModern(msg: JsonRpcMessage): boolean {
  return typeof msg.params?._meta?.[META_VERSION] === 'string';
}

export class McpProtocol {
  constructor(
    private rt: DIRuntime,
    private caller: Caller
  ) {}

  /** Returns a JSON-RPC response, or null for notifications. */
  async handle(msg: JsonRpcMessage, session: McpSession, hooks: HandleHooks = {}): Promise<JsonRpcResponse | null> {
    const id = msg.id ?? null;
    const isNotification = msg.id === undefined;
    if (!msg || typeof msg.method !== 'string') {
      if (msg && (msg.result !== undefined || msg.error !== undefined)) return null; // responses from client: ignore
      return isNotification ? null : { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } };
    }
    if (msg.method.startsWith('notifications/')) return null;
    try {
      const modern = isModern(msg);
      if (modern) {
        const v = String(msg.params!._meta![META_VERSION]);
        if (!MODERN_VERSIONS.includes(v)) throw new McpError(-32022, 'Unsupported protocol version', { supported: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], requested: v });
        const caps = msg.params!._meta![META_CAPS];
        if (!caps || typeof caps !== 'object') throw new McpError(-32602, `Missing required _meta field ${META_CAPS}`);
      }
      const { result, cacheable } = await this.dispatch(msg, session, hooks, modern);
      if (isNotification) return null;
      const decorated = modern
        ? { resultType: 'complete', ...result, ...(cacheable ? { ttlMs: cacheable.ttlMs, cacheScope: cacheable.scope } : {}), _meta: { [META_SERVER]: { name: SERVER_INFO.name, version: SERVER_INFO.version } } }
        : result;
      return { jsonrpc: '2.0', id, result: decorated };
    } catch (err) {
      if (isNotification) return null;
      if (err instanceof McpError) return { jsonrpc: '2.0', id, error: { code: err.code, message: err.message, ...(err.data !== undefined ? { data: err.data } : {}) } };
      return { jsonrpc: '2.0', id, error: { code: -32603, message: (err as Error).message } };
    }
  }

  private async dispatch(msg: JsonRpcMessage, session: McpSession, hooks: HandleHooks, modern: boolean): Promise<{ result: Record<string, unknown>; cacheable?: { ttlMs: number; scope: 'public' | 'private' } }> {
    const p = msg.params ?? {};
    switch (msg.method) {
      case 'server/discover':
        return { result: { supportedVersions: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], capabilities: CAPABILITIES, instructions: INSTRUCTIONS, ...(modern ? {} : { serverInfo: SERVER_INFO }) }, cacheable: { ttlMs: 3_600_000, scope: 'public' } };
      case 'initialize': {
        const requested = typeof p.protocolVersion === 'string' ? p.protocolVersion : '';
        const version = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0];
        session.legacyVersion = version;
        return { result: { protocolVersion: version, capabilities: { ...CAPABILITIES, logging: {} }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS } };
      }
      case 'ping':
      case 'logging/setLevel':
        return { result: {} };
      case 'tools/list':
        return { result: { tools: toMcpTools(this.caller) }, cacheable: { ttlMs: 3_600_000, scope: 'public' } };
      case 'tools/call': {
        const name = typeof p.name === 'string' ? p.name : '';
        if (!toMcpTools(this.caller).some((t) => t.name === name)) throw new McpError(-32602, `Unknown tool: ${name}`);
        const progressToken = p._meta?.progressToken as string | number | undefined;
        let step = 0;
        const progress =
          progressToken !== undefined && hooks.notify
            ? (message: string) => hooks.notify!({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken, progress: ++step, message } })
            : undefined;
        const res = await invokeTool(name, p.arguments ?? {}, { rt: this.rt, caller: this.caller, progress });
        return { result: toMcpResult(res) as unknown as Record<string, unknown> };
      }
      case 'resources/list':
        return { result: { resources: this.resources() }, cacheable: { ttlMs: 60_000, scope: 'private' } };
      case 'resources/templates/list':
        return {
          result: {
            resourceTemplates: [
              { uriTemplate: 'di://projects/{taskId}/manifest', name: 'project-manifest', title: 'Project manifest', mimeType: 'application/json', description: 'Everything DI produced for a project, with QA results.' },
              { uriTemplate: 'di://skills/{name}', name: 'skill', title: 'Skill instructions', mimeType: 'text/markdown', description: 'Full SKILL.md for a skill in DI\'s library.' },
            ],
          },
          cacheable: { ttlMs: 3_600_000, scope: 'public' },
        };
      case 'resources/read': {
        const uri = typeof p.uri === 'string' ? p.uri : '';
        return { result: { contents: [this.readResource(uri)] }, cacheable: { ttlMs: 60_000, scope: 'private' } };
      }
      case 'prompts/list':
        return { result: { prompts: PROMPTS.map(({ name, title, description, arguments: args }) => ({ name, title, description, arguments: args })) }, cacheable: { ttlMs: 3_600_000, scope: 'public' } };
      case 'prompts/get': {
        const prompt = PROMPTS.find((x) => x.name === p.name);
        if (!prompt) throw new McpError(-32602, `Unknown prompt: ${String(p.name)}`);
        const args = (p.arguments ?? {}) as Record<string, string>;
        for (const a of prompt.arguments) if (a.required && !args[a.name]) throw new McpError(-32602, `Missing required argument: ${a.name}`);
        if (prompt.name === 'use_skill') {
          // Any skill in the library as a ready prompt: the instruction plus the full SKILL.md as an embedded resource.
          let s: ReturnType<typeof loadSkill>;
          try {
            s = loadSkill(this.rt, args.skill);
          } catch (err) {
            throw new McpError(-32602, (err as Error).message);
          }
          const uri = `di://skills/${encodeURIComponent(s.name)}`;
          const notes = (s as { provenance?: { note?: string } }).provenance?.note;
          return {
            result: {
              description: `${s.name}: ${s.description}`.slice(0, 300),
              messages: [
                { role: 'user', content: { type: 'text', text: prompt.render(args) + (notes ? `\n\nNote: ${notes}` : '') } },
                { role: 'user', content: { type: 'resource', resource: { uri, mimeType: 'text/markdown', text: String(redactDeep(s.instructions)) } } },
              ],
            },
          };
        }
        return { result: { description: prompt.description, messages: [{ role: 'user', content: { type: 'text', text: prompt.render(args) } }] } };
      }
      case 'completion/complete': {
        // Autocomplete skill names for the use_skill prompt and the di://skills/{name} template (DI + vetted first).
        const ref = (p.ref ?? {}) as { type?: string; name?: string; uri?: string };
        const arg = (p.argument ?? {}) as { name?: string; value?: string };
        const wantsSkill = (ref.type === 'ref/prompt' && ref.name === 'use_skill' && arg.name === 'skill') || (ref.type === 'ref/resource' && ref.uri === 'di://skills/{name}' && arg.name === 'name');
        if (!wantsSkill) return { result: { completion: { values: [], hasMore: false } } };
        const q = String(arg.value ?? '').toLowerCase();
        const rank = { di: 0, vetted: 1, local: 2 } as const;
        const names = this.rt.skills
          .loadRegistry()
          .filter((r) => r.securityStatus === 'clean' && r.name.toLowerCase().includes(q))
          .sort((a, b) => rank[skillTrust(this.rt, a)] - rank[skillTrust(this.rt, b)] || (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1) || a.name.localeCompare(b.name))
          .map((r) => r.name);
        return { result: { completion: { values: names.slice(0, 100), total: names.length, hasMore: names.length > 100 } } };
      }
      default:
        throw new McpError(-32601, `Method not found: ${msg.method}`);
    }
  }

  private resources() {
    return [
      { uri: 'di://guide', name: 'guide', title: 'How to use DI', mimeType: 'text/markdown', description: 'Agent guide for DESIGN INTELLIGENCE.' },
      { uri: 'di://archetypes', name: 'archetypes', title: 'Creative direction archetypes', mimeType: 'application/json' },
      { uri: 'di://font-pairings', name: 'font-pairings', title: 'Font pairings (SIL OFL)', mimeType: 'application/json' },
      { uri: 'di://brand-systems', name: 'brand-systems', title: 'Reference design systems', mimeType: 'application/json' },
      { uri: 'di://projects', name: 'projects', title: 'Recent DI projects', mimeType: 'application/json' },
      // DI's own and vetted packs are listed for browsing; every other skill is reachable via di://skills/{name}.
      ...this.rt.skills
        .loadRegistry()
        .filter((r) => r.securityStatus === 'clean' && skillTrust(this.rt, r) !== 'local')
        .sort((a, b) => (skillTrust(this.rt, a) === 'di' ? 0 : 1) - (skillTrust(this.rt, b) === 'di' ? 0 : 1) || a.name.localeCompare(b.name))
        .map((r) => ({ uri: `di://skills/${encodeURIComponent(r.name)}`, name: `skill:${r.name}`, title: `Skill: ${r.name}${skillTrust(this.rt, r) === 'di' ? ' (DI)' : ''}`, mimeType: 'text/markdown', description: r.description.replace(/\s+/g, ' ').slice(0, 200) })),
    ];
  }

  private readResource(uri: string): { uri: string; mimeType: string; text: string } {
    const json = (v: unknown) => ({ uri, mimeType: 'application/json', text: JSON.stringify(redactDeep(v), null, 2) });
    if (uri === 'di://guide') {
      const agents = path.join(this.rt.config.rootDir, 'AGENTS.md');
      return { uri, mimeType: 'text/markdown', text: fs.existsSync(agents) ? fs.readFileSync(agents, 'utf8') : INSTRUCTIONS };
    }
    if (uri === 'di://archetypes') return json(ARCHETYPES);
    if (uri === 'di://font-pairings') return json(FONT_PAIRINGS);
    if (uri === 'di://brand-systems') return json(GLOBAL_BRAND_SYSTEMS);
    if (uri === 'di://projects') {
      const dir = this.rt.config.outputDir;
      const items = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'manifest.json'))).slice(-50) : [];
      return json(items.map((d) => ({ taskId: d, manifest: `di://projects/${d}/manifest` })));
    }
    const proj = uri.match(/^di:\/\/projects\/([A-Za-z0-9._-]+)\/manifest$/);
    if (proj) {
      const p = path.join(this.rt.config.outputDir, proj[1], 'manifest.json');
      if (fs.existsSync(p)) return { uri, mimeType: 'application/json', text: JSON.stringify(redactDeep(JSON.parse(fs.readFileSync(p, 'utf8'))), null, 2) };
    }
    const skill = uri.match(/^di:\/\/skills\/(.+)$/);
    if (skill) {
      try {
        const s = loadSkill(this.rt, decodeURIComponent(skill[1]));
        return { uri, mimeType: 'text/markdown', text: String(redactDeep(s.instructions)) };
      } catch {
        // fall through to not-found
      }
    }
    throw new McpError(-32602, 'Resource not found', { uri });
  }
}

const PROMPTS: Array<{ name: string; title: string; description: string; arguments: Array<{ name: string; description: string; required: boolean }>; render: (a: Record<string, string>) => string }> = [
  {
    name: 'design',
    title: 'Design anything (one line)',
    description: 'Type what you want in plain words; DI works out the job, keeps your values, picks the best skills and does it.',
    arguments: [{ name: 'request', description: 'Anything: "landing page for … with a 3D hero", "make page.html less generic", "a 9:16 launch story video", "palette for …"', required: true }],
    render: (a) => `Call di_do with exactly this request (do not rewrite it): ${JSON.stringify(a.request)}

Then tell me in plain language what DI understood, what it made or changed (with file paths and QA scores), and which skills shaped it. If DI says something is missing, ask me for just that.`,
  },
  {
    name: 'design_project',
    title: 'Design a complete project',
    description: 'Have DI design and produce a full project from a brief.',
    arguments: [{ name: 'brief', description: 'What to design, for whom, tone and deliverables', required: true }],
    render: (a) => `Design this with DESIGN INTELLIGENCE: ${a.brief}\n\nFirst call di_creative_directions and summarise the three directions for me in two lines each. Then call di_design_project with the brief (write sharper copy yourself and pass it in "content" if you can). Report the chosen direction, the deliverables with paths, and QA scores, and remind me which content is sample copy.`,
  },
  {
    name: 'design_review',
    title: 'Review and fix a page',
    description: 'Audit a rendered page for accessibility and craft, then fix it.',
    arguments: [{ name: 'target', description: 'Path to an HTML file', required: true }],
    render: (a) => `Audit ${a.target} with di_audit_design, explain the most important problems in plain language, then run di_fix_design and report before/after scores and anything that still needs a human.`,
  },
  {
    name: 'brand_identity',
    title: 'Create a brand identity',
    description: 'Logo suite, palette, typography, guidelines PDF, business card and icons.',
    arguments: [
      { name: 'brand', description: 'Brand name', required: true },
      { name: 'description', description: 'What the brand does and how it should feel', required: false },
    ],
    render: (a) => `Create a brand identity for "${a.brand}"${a.description ? ` — ${a.description}` : ''}. Use di_design_project with deliverables ["brand-identity"] and show me the logo concept ideas and the guidelines PDF path.`,
  },
  {
    name: 'design_with_skills',
    title: 'Design with the best skills',
    description: 'Plan the right skills for any design task, apply them, and produce or fix the work with DI — keeping the request intact.',
    arguments: [{ name: 'task', description: 'What you want designed, built, reviewed or animated', required: true }],
    render: (a) => `Task: ${a.task}

1. Call di_skill_plan with this task. Tell me in one line which skills you will use and why.
2. Load the top two or three with di_load_skill and follow their guidance.
3. Do the work with the DI tool the plan names (di_design_project to produce, di_audit_design / di_fix_design to review, di_motion_system or di_3d_scene for motion and 3D).
4. Report what you produced or changed, with file paths, QA scores and which skill rules shaped the result.

Precedence:\n${PRECEDENCE.join('\n')}`,
  },
  {
    name: 'use_skill',
    title: 'Use a skill',
    description: 'Apply any skill from DI\'s library to a task. The skill\'s full instructions are attached.',
    arguments: [
      { name: 'skill', description: 'Skill name (e.g. interface-polish, frontend-design, design-engineering-polish, di-motion-design)', required: true },
      { name: 'task', description: 'What to do with it', required: true },
    ],
    render: (a) => `Use the "${a.skill}" skill (attached below) for this task: ${a.task}

Follow the skill's process. Where it calls for producing, rendering or checking design, use DI's tools (di_design_project, di_audit_design, di_fix_design, di_critique_design, di_motion_system, di_3d_scene). The user's request outranks the skill: keep their names, colours, fonts, copy and constraints intact.`,
  },
];
