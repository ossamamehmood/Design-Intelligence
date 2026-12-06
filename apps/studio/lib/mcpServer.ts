/**
 * The JSON-RPC side of DI's remote MCP server (app/api/mcp). Stateless: initialize is answered but nothing is kept,
 * so any instance can serve any request. Supports the 2024-11-05 through 2025-11-25 protocol versions, and the
 * stateless 2026-07-28 style (protocol version in _meta, no initialize).
 */
import pkg from '../package.json';
import { FORMATS, designRules, runDesign, SITE, type DesignArgs } from './remote';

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
- Use "design" whenever the user wants something designed: a landing page or website, web app screen, dashboard, mobile app screens, social post, carousel, story, poster, pitch deck, brand identity, logo concepts, email, design system or motion piece. Pass the user's brief in their own words, with every name, colour, fact and constraint they gave.
- It returns one self-contained HTML file. Show or save it as an .html file (or render it as an artifact / canvas) and give the user the Studio link to edit it visually, export it (Figma, PNG, PDF, PowerPoint) or change parts of it by clicking.
- Use "refine_design" to change a design DI made: pass its HTML and the change in plain words.
- Use "design_rules" to read DI's design rules for a format when you design something yourself.
- DI states only the facts the brief gives (no made-up prices, offers, reviews or stats). A design takes 20 seconds to about 3 minutes.`;

const FORMAT_IDS = FORMATS.map((f) => f.id);

const TOOLS = [
  {
    name: 'design',
    title: 'Design something',
    description:
      'Design a finished visual from a brief with DI: landing page, web app screen, dashboard, mobile app, social post, carousel, story, poster, pitch deck, brand identity, logo concepts, email, design system or motion piece. Returns one self-contained HTML file plus a link to open it in DI Studio. Takes 20 s to about 3 minutes.',
    inputSchema: {
      type: 'object',
      properties: {
        brief: { type: 'string', description: "What to design, in the user's own words: the brand or product, what it does, who it's for, and any copy, colours, facts or constraints they gave.", maxLength: 8000 },
        format: { type: 'string', enum: FORMAT_IDS, description: 'What kind of design. Default: landing.' },
        brand_color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional brand colour as #RRGGBB.' },
        theme: { type: 'string', enum: ['auto', 'light', 'dark'], description: 'Light or dark. Default: auto (DI picks for the direction).' },
        reference: { type: 'string', description: 'Optional https:// link to a public website to design in the style of.' },
      },
      required: ['brief'],
      additionalProperties: false,
    },
    annotations: { title: 'Design something', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'refine_design',
    title: 'Change a design',
    description: 'Change a design DI made: pass its full HTML and what to change in plain words ("bigger headline", "add a pricing section", "make it dark"). Returns the updated HTML.',
    inputSchema: {
      type: 'object',
      properties: {
        html: { type: 'string', description: 'The full HTML of the design to change.', maxLength: 400000 },
        instruction: { type: 'string', description: 'What to change, in plain words.', maxLength: 2000 },
        brief: { type: 'string', description: 'The original brief, if you have it. Helps DI keep facts and voice.', maxLength: 8000 },
        format: { type: 'string', enum: FORMAT_IDS, description: 'The format of the design. Default: landing.' },
      },
      required: ['html', 'instruction'],
      additionalProperties: false,
    },
    annotations: { title: 'Change a design', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'list_formats',
    title: 'List design formats',
    description: 'The formats DI designs, with their canvas sizes and what each must contain.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'List design formats', readOnlyHint: true, openWorldHint: false },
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

async function callTool(name: string, args: Record<string, unknown>, req: Request, progress?: (m: string) => void) {
  if (name === 'list_formats') {
    return { content: [text(FORMATS.map((f) => `- ${f.id}: ${f.label}, ${f.width}${f.height ? `x${f.height}` : ' wide, responsive'}. ${f.what}`).join('\n'))], structuredContent: { formats: FORMATS } };
  }
  if (name === 'design_rules') return { content: [text(designRules(typeof args.format === 'string' ? args.format : undefined))] };
  if (name !== 'design' && name !== 'refine_design') throw new RpcError(-32602, `Unknown tool: ${name}`);
  const a: DesignArgs =
    name === 'design'
      ? { brief: String(args.brief ?? ''), format: args.format as string | undefined, brand_color: args.brand_color as string | undefined, theme: args.theme as DesignArgs['theme'], reference: args.reference as string | undefined }
      : { brief: String(args.brief ?? 'Change this design as asked.'), format: args.format as string | undefined, html: String(args.html ?? ''), instruction: String(args.instruction ?? '') };
  if (name === 'refine_design' && (!a.html || !a.instruction)) return { isError: true, content: [text('Pass the design HTML and the change you want.')] };
  try {
    const r = await runDesign(req, a, progress);
    const size = r.height ? `${r.width}x${r.height}` : `${r.width} px wide, responsive`;
    const summary = [
      `${name === 'design' ? 'Designed' : 'Updated'} a ${FORMATS.find((f) => f.id === r.format)?.label.toLowerCase() ?? r.format} (${size})${r.direction ? ` in the "${r.direction}" direction` : ''} with ${r.model} in ${r.seconds} s${r.quality != null ? `, layout check ${r.quality}/100` : ''}.`,
      `Save the HTML below as a .html file (or render it) to view it. Edit it visually, export to Figma, PNG, PDF or PowerPoint, or click any part to change it in DI Studio: ${r.studioUrl}`,
      'Photos in the design are generated from their descriptions when the page opens.',
    ].join('\n');
    return { content: [text(summary), text(r.html)], structuredContent: { format: r.format, width: r.width, height: r.height, model: r.model, quality: r.quality, seconds: r.seconds, direction: r.direction ?? null, studio_url: r.studioUrl, html_chars: r.html.length } };
  } catch (err) {
    return { isError: true, content: [text(`${(err as Error).message} You can also design it in DI Studio: ${SITE}/studio`)] };
  }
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
        return ok({ resources: [] });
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
