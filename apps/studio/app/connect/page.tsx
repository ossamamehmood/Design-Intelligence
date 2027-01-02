import type { Metadata } from 'next';
import Link from 'next/link';
import { Lockup } from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import { SITE } from '@/lib/remote';
import { LIBRARY_SIZE } from '@/lib/skillBuilder';
import Copy from './Copy';
import '../landing.css';
import './connect.css';

export const metadata: Metadata = {
  title: 'Use DI in any AI app',
  description: 'Add Design Intelligence to Claude, ChatGPT, Cursor, VS Code, Gemini CLI, Windsurf or any MCP app by URL. No key needed.',
  alternates: { canonical: '/connect' },
};

const MCP = `${SITE}/mcp`;

const CLIENTS: Array<{ id: string; name: string; steps: string; code?: string; file?: string }> = [
  { id: 'claude', name: 'Claude (claude.ai and Claude Desktop)', steps: 'Settings → Connectors → Add custom connector. Name it Design Intelligence and paste the URL. No account is needed.', code: MCP },
  { id: 'claude-code', name: 'Claude Code', steps: 'Run this once in a terminal.', code: `claude mcp add --transport http design-intelligence ${MCP}` },
  { id: 'chatgpt', name: 'ChatGPT', steps: 'Open Plugins → Add → custom MCP server (turn on developer mode in Settings if you do not see it). Paste the URL, set Authentication to “No authentication”, tick “I understand” and create.', code: MCP },
  { id: 'gemini-app', name: 'Gemini app', steps: 'Settings → Connected Apps → Custom apps → Add a custom app, then paste the URL. Google offers this only on some personal accounts (English, 18+, US).', code: MCP },
  { id: 'deepseek', name: 'DeepSeek and other chat-only apps', steps: 'These cannot add connectors yet. Paste this into the chat and open the link it gives you.', code: `Read ${SITE}/llms.txt, then give me a DI Studio link for this design: <describe it>` },
  { id: 'cursor', name: 'Cursor', steps: 'Add this to ~/.cursor/mcp.json (or .cursor/mcp.json in a project).', file: 'mcp.json', code: JSON.stringify({ mcpServers: { 'design-intelligence': { url: MCP } } }, null, 2) },
  { id: 'vscode', name: 'VS Code (Copilot agent mode)', steps: 'Add this to .vscode/mcp.json, or run “MCP: Add Server” and pick HTTP.', file: 'mcp.json', code: JSON.stringify({ servers: { 'design-intelligence': { type: 'http', url: MCP } } }, null, 2) },
  { id: 'gemini', name: 'Gemini CLI', steps: 'Add this to ~/.gemini/settings.json.', file: 'settings.json', code: JSON.stringify({ mcpServers: { 'design-intelligence': { httpUrl: MCP } } }, null, 2) },
  { id: 'windsurf', name: 'Windsurf', steps: 'Add this to ~/.codeium/windsurf/mcp_config.json.', file: 'mcp_config.json', code: JSON.stringify({ mcpServers: { 'design-intelligence': { serverUrl: MCP } } }, null, 2) },
  { id: 'codex', name: 'OpenAI Codex CLI', steps: 'Add this to ~/.codex/config.toml.', file: 'config.toml', code: `[mcp_servers.design-intelligence]\nurl = "${MCP}"` },
  { id: 'stdio', name: 'Apps that only run local servers', steps: 'Bridge the remote server to stdio with mcp-remote (needs Node.js).', file: 'mcp config', code: JSON.stringify({ mcpServers: { 'design-intelligence': { command: 'npx', args: ['-y', 'mcp-remote', MCP] } } }, null, 2) },
];

const TOOLS = [
  ['design', 'Designs a landing page, app screen, dashboard, mobile app, post, carousel, story, video thumbnail, link preview, cover, ad set, poster, deck, brand identity, logos, email, design system or motion piece from a brief. Returns one HTML file and a Studio link.'],
  ['refine_design', 'Changes a DI design: pass its design_id (or HTML) and the change in plain words. It edits the page instead of starting again.'],
  ['get_design', 'The HTML of a design DI made, by its design_id.'],
  ['design_rules', "DI's rules for a format, for when the assistant designs something itself."],
  ['list_formats', 'Every format with its canvas size and what it must contain.'],
  ['find_skills', `Searches DI's library of ${LIBRARY_SIZE} security-scanned design skills and returns links an agent can read.`],
  ['check_skill', "Scores a SKILL.md against the Agent Skills rules and runs DI's security scan on it, with a fix for every problem."],
  ['build_skill', 'Writes a new skill or improves one, learning from scanned open-source skills. Same as the skill builder.'],
];

export default function Connect() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Connect sections">
            <ul>
              <li><a href="#apps">AI apps</a></li>
              <li><a href="#tools">Tools</a></li>
              <li><a href="#http">HTTP API</a></li>
              <li><Link href="/skills">Skill builder</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="c-hero canvas-bg">
          <div className="wrap">
            <p className="frame-label mono"><span>MCP</span>Use DI anywhere</p>
            <h1>Design from the AI app you already use.</h1>
            <p className="sub">DI is a remote MCP server. Add one URL to Claude, ChatGPT, Cursor, VS Code, Gemini CLI or any MCP app, then ask it to design something. It runs on DI&apos;s free models, with no key and no sign-up.</p>
            <Copy code={MCP} label="the MCP server URL" />
          </div>
        </section>

        <section id="apps" className="sec">
          <div className="wrap">
            <header className="sec-head">
              <p className="frame-label mono"><span>01</span>Set it up</p>
              <h2>Pick your app</h2>
            </header>
            <div className="c-grid">
              {CLIENTS.map((c) => (
                <article key={c.id} className="c-card" id={c.id}>
                  <h3>{c.name}</h3>
                  <p>{c.steps}</p>
                  {c.code && <Copy code={c.code} label={`${c.name} setup`} />}
                </article>
              ))}
            </div>
            <p className="c-note">Then ask: <i>“Use Design Intelligence to design a landing page for my bakery in Leeds, Crumb &amp; Co.”</i> A design takes 20 seconds to about 3 minutes. Free designs have a daily limit for each person.</p>
          </div>
        </section>

        <section id="tools" className="sec">
          <div className="wrap">
            <header className="sec-head">
              <p className="frame-label mono"><span>02</span>Tools</p>
              <h2>What your assistant can call</h2>
            </header>
            <dl className="c-tools">
              {TOOLS.map(([n, d]) => (
                <div key={n}>
                  <dt className="mono">{n}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
            <p className="c-note">Want all 29 tools, including brand systems, video export and the design audit? Run DI locally from the <a href="https://github.com/ossamamehmood/Design-Intelligence">GitHub repo</a> with <code className="mono">npx tsx src/mcp.ts</code>.</p>
          </div>
        </section>

        <section id="http" className="sec">
          <div className="wrap">
            <header className="sec-head">
              <p className="frame-label mono"><span>03</span>HTTP API</p>
              <h2>No MCP? Use plain HTTP</h2>
            </header>
            <p>For scripts, automations and GPT actions. The OpenAPI file is at <a href="/api/openapi.json">/api/openapi.json</a>, and a summary for AI assistants is at <a href="/llms.txt">/llms.txt</a>.</p>
            <Copy label="the curl example" code={`curl -X POST ${SITE}/api/v1/design \\\n  -H 'content-type: application/json' \\\n  -d '{"brief":"A poster for a jazz night at Blue Room, Friday 9pm","format":"poster"}'`} />
          </div>
        </section>
      </main>

      <SiteFooter note="Free designs run on shared free models with a daily limit." />
    </>
  );
}
