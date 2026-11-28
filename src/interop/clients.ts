/**
 * Ready-to-paste connection configs for AI clients. `di connect <client>` prints them with the real
 * local paths; `di interop export` writes path-neutral templates into integrations/ for the repo.
 */
import path from 'node:path';

export interface ClientConfig {
  id: string;
  name: string;
  how: string;
  file?: string;
  content: string;
  notes?: string;
}

export function clientConfigs(root: string, opts: { serverUrl?: string; neutral?: boolean } = {}): ClientConfig[] {
  const entry = opts.neutral ? '<DI_HOME>/dist/mcp.js' : path.join(root, 'dist', 'mcp.js').replace(/\\/g, '/');
  const url = opts.serverUrl ?? 'http://127.0.0.1:4173';
  const mcpServers = JSON.stringify({ mcpServers: { 'design-intelligence': { command: 'node', args: [entry] } } }, null, 2);
  return [
    { id: 'claude-desktop', name: 'Claude Desktop', how: 'Settings → Developer → Edit Config, then restart Claude.', file: 'Windows: %APPDATA%\\Claude\\claude_desktop_config.json · macOS: ~/Library/Application Support/Claude/claude_desktop_config.json', content: mcpServers },
    { id: 'claude-code', name: 'Claude Code', how: 'Run once in a terminal (user scope = available in every project):', content: `claude mcp add design-intelligence --scope user -- node "${entry}"`, notes: 'Or commit a project-scoped .mcp.json with the same "mcpServers" block.' },
    { id: 'cursor', name: 'Cursor', how: 'Settings → MCP → Add, or edit the file:', file: '~/.cursor/mcp.json (global) or .cursor/mcp.json (project)', content: mcpServers },
    { id: 'vscode', name: 'VS Code (GitHub Copilot agent mode)', how: 'Create the file, then start the server from the MCP view:', file: '.vscode/mcp.json', content: JSON.stringify({ servers: { 'design-intelligence': { type: 'stdio', command: 'node', args: [entry] } } }, null, 2) },
    { id: 'windsurf', name: 'Windsurf', how: 'Cascade → MCP servers → View raw config:', file: '~/.codeium/windsurf/mcp_config.json', content: mcpServers },
    { id: 'codex', name: 'OpenAI Codex CLI / IDE', how: 'Add to your Codex config:', file: '~/.codex/config.toml', content: `[mcp_servers.design-intelligence]\ncommand = "node"\nargs = ["${entry}"]\n` },
    { id: 'gemini-cli', name: 'Gemini CLI', how: 'Add to settings:', file: '~/.gemini/settings.json', content: mcpServers },
    { id: 'cline', name: 'Cline / Roo Code', how: 'MCP Servers → Configure → edit settings:', file: 'cline_mcp_settings.json', content: mcpServers },
    { id: 'continue', name: 'Continue', how: 'Add to config:', file: '~/.continue/config.yaml', content: `mcpServers:\n  - name: design-intelligence\n    command: node\n    args:\n      - "${entry}"\n` },
    { id: 'lmstudio', name: 'LM Studio', how: 'Program → Install → Edit mcp.json:', file: 'mcp.json', content: mcpServers, notes: 'Pair with any local model that supports tool use.' },
    { id: 'goose', name: 'Goose', how: 'goose configure → Add extension → Command-line, or edit:', file: '~/.config/goose/config.yaml', content: `extensions:\n  design-intelligence:\n    type: stdio\n    cmd: node\n    args:\n      - "${entry}"\n    enabled: true\n` },
    { id: 'opencode', name: 'opencode', how: 'Add to config:', file: 'opencode.json', content: JSON.stringify({ mcp: { 'design-intelligence': { type: 'local', command: ['node', entry], enabled: true } } }, null, 2) },
    { id: 'zed', name: 'Zed', how: 'Agent panel → Settings → Add custom server (Zed settings format changes between versions — check its docs if this is rejected):', file: '~/.config/zed/settings.json', content: JSON.stringify({ context_servers: { 'design-intelligence': { command: 'node', args: [entry] } } }, null, 2) },
    {
      id: 'chatgpt',
      name: 'ChatGPT (developer mode connector)',
      how: 'ChatGPT needs a remote HTTPS MCP URL:',
      content: `1. Set a long random token:   DI_API_TOKEN=<random-40-chars>
2. Start DI:                    npm run serve        (listens on 127.0.0.1:4173)
3. Expose it over HTTPS with a tunnel you trust, e.g.  cloudflared tunnel --url http://127.0.0.1:4173
4. ChatGPT → Settings → Apps & Connectors → Advanced → Developer mode → Create connector
   URL: https://<your-tunnel-host>/t/<token>/mcp      Authentication: none (the token is in the URL)`,
      notes: 'Anyone with that URL can use your DI server while the tunnel runs: keep the token secret and stop the tunnel when done. Private knowledge is never exposed over HTTP.',
    },
    { id: 'custom-gpt', name: 'ChatGPT custom GPT (Actions)', how: 'GPT editor → Configure → Actions → Import from URL:', content: `${url}/openapi.json\nAuthentication: API Key → Bearer → <DI_API_TOKEN>`, notes: 'Use the public HTTPS tunnel URL instead of localhost.' },
    { id: 'openai-agents', name: 'OpenAI Agents SDK (Python)', how: 'Use DI as an MCP tool server:', content: `from agents import Agent, Runner\nfrom agents.mcp import MCPServerStdio\n\nasync with MCPServerStdio(params={"command": "node", "args": ["${entry}"]}) as di:\n    agent = Agent(name="Designer", instructions="Use DESIGN INTELLIGENCE tools for all design work.", mcp_servers=[di])\n    result = await Runner.run(agent, "Design a brand identity and landing page for Pulse, an AI bookkeeping assistant.")\n    print(result.final_output)\n` },
    { id: 'langchain', name: 'LangChain / LangGraph', how: 'Load DI tools via langchain-mcp-adapters:', content: `from langchain_mcp_adapters.client import MultiServerMCPClient\nclient = MultiServerMCPClient({"design-intelligence": {"command": "node", "args": ["${entry}"], "transport": "stdio"}})\ntools = await client.get_tools()\n` },
    { id: 'function-calling', name: 'Any model API with function calling (DeepSeek, GLM, Qwen, Kimi, Mistral, Groq, Ollama…)', how: 'Export the tool schemas and execute calls through DI:', content: `di tools --format openai    > di-tools.openai.json     # OpenAI-compatible APIs\ndi tools --format anthropic > di-tools.anthropic.json  # Claude\ndi tools --format gemini    > di-tools.gemini.json     # Gemini\n# Execute a tool call your model made:\ndi call di_design_project '{"brief":"…"}'        # or POST ${url}/api/tools/di_design_project` },
    { id: 'di-agent', name: 'DI\'s own agent with any provider', how: 'Let DI drive itself with the model of your choice:', content: `DI_LLM_PROVIDER=deepseek DEEPSEEK_API_KEY=… di agent "Design a poster and social set for a jazz night"\n# providers: anthropic, openai, google, deepseek, zai, zhipu, qwen, moonshot, minimax, mistral, xai, groq,\n# openrouter, together, fireworks, ollama, lmstudio, vllm, … or custom (any OpenAI/Anthropic-compatible URL)` },
  ];
}
