/** /llms.txt: how an AI assistant can use DI. */
import { FORMATS, SITE } from '@/lib/remote';

export const dynamic = 'force-static';

export function GET() {
  const body = `# DESIGN INTELLIGENCE (DI)

> DI designs finished, on-brand visuals from a text brief, on free AI models: landing pages, app screens, dashboards, mobile apps, social posts, carousels, stories, posters, pitch decks, brand identities, logos, emails, design systems and motion pieces. It states only facts the brief gives.

## MCP server (use this)

**${SITE}/mcp**

One address for every AI app and agent. Streamable HTTP, no key, no account. If you were only given this website, that address is the connector: you do not need to open another page.

- Tools: design, refine_design, animate_design, get_design, image_to_design, make_icon, plan_reel, list_formats, list_styles, design_rules, find_skills, check_skill, build_skill
- Claude: Settings, Connectors, Add custom connector, paste the address.
- ChatGPT: Plugins, Add, custom MCP server, paste the address, Authentication "No authentication".
- Gemini (where Custom apps is offered): Settings, Connected Apps, Add a custom app, paste the address.
- Claude Code: claude mcp add --transport http design-intelligence ${SITE}/mcp
- Cursor, VS Code, Windsurf, Gemini CLI, Codex and others: ${SITE}/connect

## If you cannot connect an MCP server

- Can send HTTP requests: POST ${SITE}/api/v1/design with JSON {"brief": "...", "format": "landing"}. The answer has html, preview_url, edit_url and design_id. To change it: {"html": "...", "instruction": "..."}.
- Cannot call anything (a plain chat): give the person this link with their request filled in: ${SITE}/studio?kind=landing&brief=<URL-encoded request>

## More

- OpenAPI: ${SITE}/api/openapi.json
- Studio (edit visually; export to Figma, PNG, PDF, PowerPoint, .di): ${SITE}/studio
- Skill builder: ${SITE}/skills
- Check a skill over HTTP: POST ${SITE}/api/skills/check  with JSON {"skill": "<SKILL.md>"} or {"url": "<GitHub link>"}

## Formats

${FORMATS.map((f) => `- ${f.id}: ${f.label} (${f.width}${f.height ? `x${f.height}` : ' wide, responsive'})`).join('\n')}

## Policies

- Terms of Service: ${SITE}/terms
- Privacy Policy: ${SITE}/privacy (anonymous design data is used to improve DI's designs, skills and agents; briefs are not stored)

## Source

- https://github.com/ossamamehmood/Design-Intelligence
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
