/**
 * Provider-agnostic design agent: any configured model drives DI's tools in a standard
 * tool-calling loop (OpenAI-style or Anthropic-style under the hood). Tool results are compact
 * JSON so even small/local models keep enough context to finish the job.
 */
import { invokeTool, toLlmToolText } from '../core/invoke.js';
import { toolsFor } from '../core/tools.js';
import type { DIRuntime } from '../core/runtime.js';
import type { LLMClient, LLMMessage, LLMToolSpec } from './llm.js';

export interface AgentStep {
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  summary: string;
}

export interface AgentRun {
  model: string;
  finalText: string;
  steps: AgentStep[];
  turns: number;
  stoppedBecause: 'done' | 'max_turns' | 'refusal' | 'no_tool_support';
}

const AGENT_SYSTEM = `You are DESIGN INTELLIGENCE's design director agent. You deliver finished, professional design work by calling tools.
The user's request is the spec: keep their brand name, colours, fonts, copy, deliverables and constraints exactly as given. Skills and defaults improve craft; they never override the request.
Working method:
0. When the whole request is one design job, the fastest correct move is di_do with the user's words verbatim: it detects the job, keeps their values, picks skills and runs the right tool.
1. Understand the request. If it is a design job, call di_creative_directions once to see the options, then di_design_project with the brief (add brand_color/archetype/deliverables/motion/hero_visual when the user specified them; write sharper, specific copy yourself and pass it in "content" when you can). di_design_project routes to the best skills by itself and returns them.
2. For anything that is not a whole project (a component, a review, an animation, a 3D scene, a video), call di_skill_plan first, load the one or two most relevant skills with di_load_skill, then use the DI tool the plan names.
3. Check the QA scores in the result. If a page did not pass, call di_fix_design on it.
4. Finish with a short report: chosen direction and why, deliverables with paths, QA scores, the skills that shaped it, and a reminder that copy/metrics/testimonials are sample content to replace.
Never invent file paths — only report paths returned by tools. Keep tool arguments minimal and valid.`;

/** Tools offered to the agent loop: everything except low-level helpers small models misuse. */
const AGENT_TOOL_NAMES = new Set([
  'di_do', 'di_design_project', 'di_analyze_brief', 'di_creative_directions', 'di_color_palette', 'di_check_contrast', 'di_type_system', 'di_design_tokens',
  'di_logo_concepts', 'di_audit_design', 'di_fix_design', 'di_render_export', 'di_search_knowledge', 'di_search_skills', 'di_load_skill', 'di_skill_plan',
  'di_motion_system', 'di_spring_easing', 'di_3d_scene', 'di_motion_video',
  'di_brand_systems', 'di_list_projects', 'di_read_file', 'di_capabilities',
]);

export async function runAgent(opts: { rt: DIRuntime; llm: LLMClient; goal: string; maxTurns?: number; onEvent?: (e: string) => void }): Promise<AgentRun> {
  const { rt, llm, goal } = opts;
  const log = opts.onEvent ?? (() => undefined);
  const caller = { transport: 'agent' as const, remote: false };
  const tools: LLMToolSpec[] = toolsFor(caller)
    .filter((t) => AGENT_TOOL_NAMES.has(t.name))
    .map((t) => ({ name: t.name, description: t.description, parameters: t.inputSchema as Record<string, unknown> }));
  const model = await llm.model();
  if (!llm.supportsTools) {
    const res = await llm.chat({ system: AGENT_SYSTEM, messages: [{ role: 'user', content: goal }] });
    return { model, finalText: `${res.text}\n\n(This provider does not support tool calling, so DI could not run its tools. Choose another provider for autonomous runs.)`, steps: [], turns: 1, stoppedBecause: 'no_tool_support' };
  }
  const messages: LLMMessage[] = [{ role: 'user', content: goal }];
  const steps: AgentStep[] = [];
  const maxTurns = opts.maxTurns ?? 10;
  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await llm.chat({ system: AGENT_SYSTEM, messages, tools });
    if (res.refusal) return { model: res.model, finalText: `The model declined: ${res.refusal.explanation ?? res.refusal.category ?? 'policy'}`, steps, turns: turn, stoppedBecause: 'refusal' };
    messages.push(res.assistant);
    if (res.toolCalls.length === 0) return { model: res.model, finalText: res.text, steps, turns: turn, stoppedBecause: 'done' };
    for (const call of res.toolCalls) {
      if (call.parseError) {
        messages.push({ role: 'tool', toolCallId: call.id, content: JSON.stringify({ error: `Arguments were not valid JSON: ${call.parseError}` }), isError: true });
        steps.push({ tool: call.name, args: {}, ok: false, summary: 'invalid JSON arguments' });
        continue;
      }
      log(`→ ${call.name} ${JSON.stringify(call.arguments).slice(0, 160)}`);
      const result = AGENT_TOOL_NAMES.has(call.name)
        ? await invokeTool(call.name, call.arguments, { rt, caller, progress: (m) => log(`  … ${m}`) })
        : { summary: `Tool ${call.name} is not available to the agent.`, data: {}, isError: true };
      log(`  ${result.isError ? '✗' : '✓'} ${result.summary.slice(0, 200)}`);
      steps.push({ tool: call.name, args: call.arguments, ok: !result.isError, summary: result.summary });
      messages.push({ role: 'tool', toolCallId: call.id, content: toLlmToolText(result), isError: result.isError });
    }
  }
  return { model, finalText: 'Stopped after the maximum number of turns; see the steps for what was completed.', steps, turns: maxTurns, stoppedBecause: 'max_turns' };
}
