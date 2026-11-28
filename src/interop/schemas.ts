/**
 * Tool schema exporters: one registry -> every function-calling dialect + OpenAPI 3.1.
 *   OpenAI-style   : OpenAI, DeepSeek, GLM, Qwen, Kimi, Mistral, Groq, xAI, OpenRouter, Ollama, LM Studio,
 *                    vLLM, LangChain, LlamaIndex, CrewAI, AutoGen, Vercel AI SDK (jsonSchema), …
 *   Anthropic-style: Claude Messages API, Claude Agent SDK custom tools
 *   Gemini-style   : Gemini API functionDeclarations, Google ADK
 *   MCP            : any MCP client
 *   OpenAPI 3.1    : ChatGPT custom GPT Actions, Dify, Coze, n8n, Zapier, LangChain OpenAPI toolkits
 */
import type { JsonSchema } from '../core/schema.js';
import { TOOLS, toolsFor, type DITool } from '../core/tools.js';
import type { Caller } from '../core/runtime.js';

export const DI_VERSION = '0.4.0';

export function toOpenAITools(tools: DITool[] = TOOLS) {
  return tools.map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
}

export function toAnthropicTools(tools: DITool[] = TOOLS) {
  return tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
}

/** Gemini function declarations use an OpenAPI-subset Schema: drop keywords it doesn't accept. */
function geminiSchema(s: JsonSchema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (s.type) out.type = s.type;
  if (s.description) out.description = s.description;
  if (s.enum) out.enum = s.enum.map(String);
  if (s.minimum !== undefined) out.minimum = s.minimum;
  if (s.maximum !== undefined) out.maximum = s.maximum;
  if (s.minItems !== undefined) out.minItems = s.minItems;
  if (s.maxItems !== undefined) out.maxItems = s.maxItems;
  if (s.items) out.items = geminiSchema(s.items);
  if (s.properties) out.properties = Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, geminiSchema(v)]));
  if (s.required?.length) out.required = s.required;
  return out;
}

export function toGeminiTools(tools: DITool[] = TOOLS) {
  return [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: geminiSchema(t.inputSchema) })) }];
}

export function toMcpTools(caller: Caller) {
  return toolsFor(caller).map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: t.inputSchema,
    annotations: { title: t.title, ...t.annotations },
  }));
}

export function toOpenAPI(serverUrl: string, opts: { auth: boolean; caller: Caller }) {
  const paths: Record<string, unknown> = {};
  for (const t of toolsFor(opts.caller)) {
    paths[`/api/tools/${t.name}`] = {
      post: {
        operationId: t.name,
        summary: t.title,
        description: t.description.slice(0, 300),
        'x-openai-isConsequential': !t.annotations.readOnlyHint,
        requestBody: { required: true, content: { 'application/json': { schema: t.inputSchema } } },
        responses: {
          '200': { description: 'Tool result', content: { 'application/json': { schema: { $ref: '#/components/schemas/ToolResult' } } } },
          '400': { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/ToolResult' } } } },
          '401': { description: 'Missing or invalid bearer token' },
        },
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'DESIGN INTELLIGENCE (DI) API',
      version: DI_VERSION,
      description: 'Autonomous design studio: briefs in; brand identities, websites, apps, design systems, social, print, motion out — rendered, accessibility-audited and auto-fixed. Files are downloadable from /files/{taskId}/{path}.',
    },
    servers: [{ url: serverUrl }],
    paths,
    components: {
      schemas: {
        ToolResult: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            summary: { type: 'string' },
            data: { type: 'object', additionalProperties: true },
            files: { type: 'array', items: { type: 'string', description: 'Download URL' } },
            images: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, caption: { type: 'string' } } } },
          },
          required: ['ok', 'summary'],
        },
      },
      ...(opts.auth ? { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } } : {}),
    },
    ...(opts.auth ? { security: [{ bearerAuth: [] }] } : {}),
  };
}
