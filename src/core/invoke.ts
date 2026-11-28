/**
 * Shared tool invocation: input validation, privacy redaction, error capture and
 * conversion into transport-specific shapes (MCP content blocks, REST JSON, LLM tool results).
 */
import fs from 'node:fs';
import path from 'node:path';
import { validateInput } from './schema.js';
import { getTool, type ToolContext, type ToolResult } from './tools.js';
import { redactDeep, redactSecrets } from '../ai/privacy.js';

export async function invokeTool(name: string, input: unknown, ctx: ToolContext): Promise<ToolResult> {
  const tool = getTool(name);
  if (!tool) return { summary: `Unknown tool "${name}".`, data: { error: 'unknown_tool' }, isError: true };
  if (tool.localOnly && ctx.caller.remote) return { summary: `${name} is only available to local callers.`, data: { error: 'local_only' }, isError: true };
  const v = validateInput(input, tool.inputSchema);
  if (!v.ok) return { summary: `Invalid input for ${name}: ${v.errors.join('; ')}`, data: { error: 'invalid_input', details: v.errors }, isError: true };
  try {
    const res = await tool.handler(v.value, ctx);
    return { ...res, summary: redactSecrets(res.summary), data: redactDeep(res.data) };
  } catch (err) {
    return { summary: `${name} failed: ${redactSecrets((err as Error).message)}`, data: { error: 'tool_failed', message: redactSecrets((err as Error).message) }, isError: true };
  }
}

export type McpContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string };

const MAX_IMAGE_BYTES = 1_500_000;

/** MCP tools/call result: human summary + JSON text (back-compat) + structuredContent + small images. */
export function toMcpResult(res: ToolResult, opts: { withImages?: boolean } = {}): { content: McpContent[]; structuredContent: Record<string, unknown>; isError: boolean } {
  const content: McpContent[] = [{ type: 'text', text: res.summary }, { type: 'text', text: JSON.stringify(res.data, null, 2).slice(0, 120_000) }];
  if (opts.withImages !== false) {
    for (const img of res.images ?? []) {
      try {
        const size = fs.statSync(img.path).size;
        if (size > MAX_IMAGE_BYTES) continue;
        const ext = path.extname(img.path).toLowerCase();
        content.push({ type: 'image', data: fs.readFileSync(img.path).toString('base64'), mimeType: ext === '.png' ? 'image/png' : 'image/jpeg' });
      } catch {
        // skip unreadable previews
      }
    }
  }
  const structured = res.data && typeof res.data === 'object' && !Array.isArray(res.data) ? (res.data as Record<string, unknown>) : { result: res.data };
  return { content, structuredContent: structured, isError: Boolean(res.isError) };
}

/** Compact JSON string for LLM tool results (keeps agent context small). */
export function toLlmToolText(res: ToolResult, maxChars = 7000): string {
  const text = JSON.stringify({ summary: res.summary, ...(res.isError ? { error: true } : {}), data: res.data });
  return text.length > maxChars ? `${text.slice(0, maxChars)}…(truncated)` : text;
}
