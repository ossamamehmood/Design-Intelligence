'use client';
import { useState } from 'react';
import { Logo } from '@/components/Logo';

type Mark = { id: string; name: string };

/** Apps DI runs inside today (see /connect), and the models it can design with: free by default, or your own key. */
const APPS: Mark[] = [
  { id: 'openai', name: 'ChatGPT' },
  { id: 'claude', name: 'Claude' },
  { id: 'claudecode', name: 'Claude Code' },
  { id: 'geminicli', name: 'Gemini CLI' },
  { id: 'codex', name: 'Codex' },
  { id: 'cursor', name: 'Cursor' },
  { id: 'githubcopilot', name: 'GitHub Copilot' },
  { id: 'windsurf', name: 'Windsurf' },
  { id: 'cline', name: 'Cline' },
  { id: 'ollama', name: 'Ollama' },
  { id: 'lmstudio', name: 'LM Studio' },
];
const MODELS: Mark[] = [
  { id: 'claude', name: 'Claude' },
  { id: 'openai', name: 'GPT' },
  { id: 'gemini', name: 'Gemini' },
  { id: 'grok', name: 'Grok' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'qwen', name: 'Qwen' },
  { id: 'kimi', name: 'Kimi' },
  { id: 'zhipu', name: 'GLM' },
  { id: 'meta', name: 'Llama' },
  { id: 'mistral', name: 'Mistral' },
  { id: 'nvidia', name: 'Nemotron' },
  { id: 'minimax', name: 'MiniMax' },
  { id: 'wenxin', name: 'ERNIE' },
  { id: 'gemma', name: 'Gemma' },
  { id: 'perplexity', name: 'Perplexity' },
  { id: 'openrouter', name: 'OpenRouter' },
  { id: 'huggingface', name: 'Hugging Face' },
];

function Row({ marks, dir, label }: { marks: Mark[]; dir: 'l' | 'r'; label: string }) {
  const set = (hidden: boolean) => (
    <ul className="lr-set" aria-hidden={hidden || undefined} aria-label={hidden ? undefined : label}>
      {marks.map((m) => (
        <li key={m.id + m.name} className="lr-chip">
          <span className="lr-icon">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/logos/${m.id}.svg`} alt="" width={26} height={26} loading="lazy" decoding="async" />
          </span>
          {m.name}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`lr-row lr-${dir}`}>
      <div className="lr-track">{set(false)}{set(true)}</div>
    </div>
  );
}

/** "Works with": two rows of logos stream into the DI mark from both sides. Pauses on hover, on its button, and for reduced motion. */
export default function LogoRail() {
  const [paused, setPaused] = useState(false);
  return (
    <div className={`lr ${paused ? 'paused' : ''}`}>
      <div className="lr-labels mono" aria-hidden="true">
        <span>Top · apps it works inside</span>
        <span>Bottom · models it designs with</span>
      </div>
      <div className="lr-stage">
        <Row marks={APPS} dir="l" label="Apps DI works inside" />
        <Row marks={MODELS} dir="r" label="Models DI designs with" />
        <div className="lr-core" aria-hidden="true">
          <span className="lr-ring" />
          <span className="lr-ring lr-ring-2" />
          <span className="lr-badge"><Logo size={34} /></span>
        </div>
      </div>
      <button type="button" className="lr-pause mono" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
        {paused ? 'Play logos' : 'Pause logos'}
      </button>
    </div>
  );
}
