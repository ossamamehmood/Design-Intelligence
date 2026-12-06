/** /llms.txt: how an AI assistant can use DI. */
import { FORMATS, SITE } from '@/lib/remote';

export const dynamic = 'force-static';

export function GET() {
  const body = `# DESIGN INTELLIGENCE (DI)

> DI designs finished, on-brand visuals from a text brief, on free AI models: landing pages, app screens, dashboards, mobile apps, social posts, carousels, stories, posters, pitch decks, brand identities, logos, emails, design systems and motion pieces. It states only facts the brief gives.

## Use DI from an AI app

- Remote MCP server (no key): ${SITE}/api/mcp  (tools: design, refine_design, list_formats, design_rules)
- HTTP API: POST ${SITE}/api/v1/design  with JSON {"brief": "...", "format": "landing"}  -> {"html": "...", "studio_url": "..."}
- OpenAPI: ${SITE}/api/openapi.json
- Setup for Claude, ChatGPT, Cursor, VS Code, Gemini CLI and more: ${SITE}/connect
- Studio (edit visually, export to Figma, PNG, PDF, PowerPoint): ${SITE}/studio

## Formats

${FORMATS.map((f) => `- ${f.id}: ${f.label} (${f.width}${f.height ? `x${f.height}` : ' wide, responsive'})`).join('\n')}

## Source

- https://github.com/ossamamehmood/Design-Intelligence
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
