'use client';
import { useEffect, useRef, useState } from 'react';
import { lintSkill, type SkillReport } from '@/lib/skillLint';
import { playFail, playReady, playStep, unlockSound } from '@/lib/client/sound';

type Mode = 'new' | 'improve' | 'check';
interface Ref { name: string; description: string; source: 'di' | 'github'; url: string; license: string; stars?: number; blocked?: string; repaired?: number; used: boolean }
interface Done { skill: string; report: SkillReport; before?: SkillReport; refs: Ref[]; model: string; seconds: number }

const EXAMPLES = [
  'Lay out event posters on a strict grid with one dominant element, for gigs, club nights and exhibitions.',
  'Review a landing page for conversion: hierarchy, one clear call to action, proof, and copy that says what the product does.',
  'Pick accessible colour palettes for dark mode, with exact contrast ratios and role tokens.',
];

const MODES: Array<[Mode, string]> = [
  ['new', 'Write a new skill'],
  ['improve', 'Improve a skill'],
  ['check', 'Check a skill'],
];

/** The builder: goal or skill in, progress while it works, then the skill with its checks and references. */
export default function SkillBuilder({ librarySize }: { librarySize: number }) {
  const [mode, setMode] = useState<Mode>('new');
  const [goal, setGoal] = useState('');
  const [source, setSource] = useState(''); // pasted SKILL.md or a GitHub link
  const [extra, setExtra] = useState('');
  const [github, setGithub] = useState(true);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<{ message: string; report?: SkillReport } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [draft, setDraft] = useState('');
  const [checked, setChecked] = useState<SkillReport | null>(null);
  const [copied, setCopied] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const t0 = useRef(0);

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0.current) / 1000)), 500);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => () => abort.current?.abort(), []);

  const isLink = /^https?:\/\/\S+$/.test(source.trim());
  const live = draft ? lintSkill(draft) : null; // re-checked as the user edits the result

  async function check() {
    setError(null);
    setDone(null);
    setDraft('');
    if (!source.trim()) return setError({ message: 'Paste a SKILL.md or a GitHub link to one.' });
    if (!isLink) return setChecked(lintSkill(source));
    setBusy(true);
    t0.current = Date.now();
    setSteps(['Reading the skill from GitHub']);
    try {
      const r = await fetch('/api/skills/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: source.trim() }) });
      const j = await r.json();
      if (!r.ok) setError({ message: j.error ?? 'That did not work. Try again.' });
      else setChecked(j as SkillReport);
    } catch {
      setError({ message: 'Network error. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function build() {
    unlockSound();
    setError(null);
    setDone(null);
    setChecked(null);
    setDraft('');
    if (mode === 'new' && goal.trim().length < 8) return setError({ message: 'Say what the skill should teach, in a sentence or two.' });
    if (mode === 'improve' && !source.trim()) return setError({ message: 'Paste the SKILL.md to improve, or a GitHub link to it.' });
    const body = {
      goal: goal.trim() || undefined,
      ...(mode === 'improve' ? (isLink ? { url: source.trim() } : { skill: source }) : {}),
      references: extra.split(/\s+/).filter((u) => /^https:\/\/(github\.com|raw\.githubusercontent\.com)\//.test(u)).slice(0, 3),
      github,
    };
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setBusy(true);
    setSteps([]);
    setElapsed(0);
    t0.current = Date.now();
    try {
      const r = await fetch('/api/skills/build', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw Object.assign(new Error(j.error ?? 'That did not work. Try again.'), { report: undefined });
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const msg = JSON.parse(line) as { type: string; message?: string; error?: string; report?: SkillReport } & Partial<Done>;
          if (msg.type === 'step' && msg.message) {
            setSteps((s) => [...s, msg.message!]);
            playStep();
          } else if (msg.type === 'done') {
            setDone(msg as Done);
            setDraft(msg.skill ?? '');
            playReady();
          } else if (msg.type === 'error') {
            setError({ message: msg.error ?? 'That did not work. Try again.', report: msg.report });
            playFail();
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError({ message: (err as Error).message || 'Network error. Try again.' });
        playFail();
      }
    } finally {
      setBusy(false);
    }
  }

  const fileName = `${live?.name || done?.report.name || 'my-skill'}-SKILL.md`;
  function download() {
    const url = URL.createObjectURL(new Blob([draft], { type: 'text/markdown' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="sk">
      <div className="sk-tabs" role="tablist" aria-label="What to do">
        {MODES.map(([m, label]) => (
          <button key={m} role="tab" type="button" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setError(null); setChecked(null); }} disabled={busy}>
            {label}
          </button>
        ))}
      </div>

      <form
        className="sk-form"
        onSubmit={(e) => {
          e.preventDefault();
          void (mode === 'check' ? check() : build());
        }}
      >
        {mode === 'new' && (
          <>
            <label htmlFor="sk-goal">What should the skill teach an agent to do?</label>
            <textarea id="sk-goal" rows={4} value={goal} maxLength={2000} onChange={(e) => setGoal(e.target.value)} placeholder="For example: lay out event posters on a strict grid with one dominant element." />
            <div className="sk-examples">
              <span className="mono">Try</span>
              {EXAMPLES.map((x) => (
                <button key={x} type="button" className="sk-chip" onClick={() => setGoal(x)}>{x.split(',')[0].split(':')[0]}</button>
              ))}
            </div>
          </>
        )}
        {mode !== 'new' && (
          <>
            <label htmlFor="sk-source">{mode === 'improve' ? 'The skill to improve' : 'The skill to check'}: paste its SKILL.md, or a GitHub link</label>
            <textarea id="sk-source" className="mono" rows={mode === 'check' ? 12 : 9} value={source} onChange={(e) => setSource(e.target.value)} placeholder={'---\nname: my-skill\ndescription: ...\n---\n\nor https://github.com/owner/repo/tree/main/skills/my-skill'} spellCheck={false} />
          </>
        )}
        {mode === 'improve' && (
          <>
            <label htmlFor="sk-goal2">What should get better? <span className="sk-opt">optional</span></label>
            <input id="sk-goal2" value={goal} maxLength={2000} onChange={(e) => setGoal(e.target.value)} placeholder="For example: more concrete rules for mobile, and a checklist at the end." />
          </>
        )}
        {mode !== 'check' && (
          <details className="sk-more">
            <summary>References</summary>
            <label className="sk-check">
              <input type="checkbox" checked={github} onChange={(e) => setGithub(e.target.checked)} /> Search GitHub for open-source skills (MIT and Apache-2.0 only)
            </label>
            <label htmlFor="sk-extra">Skills to learn from: up to 3 GitHub links <span className="sk-opt">optional</span></label>
            <input id="sk-extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="https://github.com/owner/repo/tree/main/skills/some-skill" />
            <p className="sk-hint">DI always searches its own library of {librarySize} scanned skills first. Every reference is security-scanned before a model reads it.</p>
          </details>
        )}
        <div className="sk-go">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Working…' : mode === 'new' ? 'Build the skill' : mode === 'improve' ? 'Improve the skill' : 'Check it'}
          </button>
          {busy && mode !== 'check' && (
            <button type="button" className="btn btn-ghost" onClick={() => abort.current?.abort()}>Stop</button>
          )}
          <span className="sk-free mono">{mode === 'check' ? 'Instant, no model' : 'Free models · 30 s to 2 min'}</span>
        </div>
      </form>

      {busy && (
        <div className="sk-progress" aria-live="polite">
          <div className="sk-bar"><i style={{ width: `${Math.min(96, 8 + (1 - Math.exp(-elapsed / 35)) * 88)}%` }} /></div>
          <ol>
            {steps.map((s, i) => (
              <li key={i} className={i === steps.length - 1 ? 'now' : 'done'}>{s}</li>
            ))}
          </ol>
          <p className="mono sk-time">{elapsed} s</p>
        </div>
      )}

      {error && (
        <div className="sk-error" role="alert">
          <p>{error.message}</p>
          {error.report && <Report r={error.report} />}
        </div>
      )}

      {checked && !busy && <Report r={checked} />}

      {done && live && (
        <div className="sk-result">
          <div className="sk-score-row">
            <Score value={live.score} label={live.name || 'Your skill'} />
            {done.before && (
              <p className="sk-delta">
                From <b>{done.before.score}</b> to <b>{live.score}</b>/100
              </p>
            )}
            <p className={`sk-safe ${live.safe ? 'ok' : 'bad'}`}>{live.safe ? "Passes DI's security scan" : "Fails DI's security scan"}</p>
            <p className="sk-meta mono">{done.model} · {done.seconds} s</p>
          </div>

          <div className="sk-cols">
            <div className="sk-file">
              <div className="sk-file-head">
                <span className="mono">{fileName.replace(/-SKILL\.md$/, '/SKILL.md')}</span>
                <div>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => void navigator.clipboard?.writeText(draft).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })}>{copied ? 'Copied' : 'Copy'}</button>
                  <button type="button" className="btn btn-sm btn-primary" onClick={download}>Download</button>
                </div>
              </div>
              <textarea className="mono" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} aria-label="The skill. Edit it here; the checks update as you type." />
              <p className="sk-hint">Edit it here and the checks update as you type. Save it as <span className="mono">SKILL.md</span> in a folder named after the skill, inside your agent&apos;s skills folder.</p>
            </div>
            <div className="sk-side">
              <Checks r={live} />
              <Refs refs={done.refs} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Score({ value, label }: { value: number; label: string }) {
  const tone = value >= 85 ? 'ok' : value >= 60 ? 'warn' : 'bad';
  return (
    <div className={`sk-score ${tone}`} style={{ ['--v' as string]: value }}>
      <span className="sk-ring" aria-hidden="true" />
      <b>{value}</b>
      <span className="sk-score-label">{label}</span>
    </div>
  );
}

function Checks({ r }: { r: SkillReport }) {
  const sorted = [...r.checks].sort((a, b) => Number(a.ok) - Number(b.ok) || (a.level === 'must' ? -1 : 1));
  return (
    <div className="sk-checks">
      <h3>Checks</h3>
      <ul>
        {sorted.map((c) => (
          <li key={c.id} className={c.ok ? 'ok' : c.level === 'must' ? 'bad' : 'warn'}>
            <span aria-hidden="true">{c.ok ? '✓' : '✕'}</span>
            <div>
              <p>{c.label}{!c.ok && c.level === 'must' ? <em> required</em> : null}</p>
              {!c.ok && c.fix && <p className="sk-fix">{c.fix}</p>}
            </div>
          </li>
        ))}
      </ul>
      {r.findings.length > 0 && (
        <>
          <h3>Security scan</h3>
          <ul>
            {r.findings.map((f, i) => (
              <li key={i} className={f.level === 'high' ? 'bad' : 'warn'}>
                <span aria-hidden="true">!</span>
                <div>
                  <p>Line {f.line}: {f.rule.replace(/-/g, ' ')}{f.level === 'high' ? <em> blocks the skill</em> : null}</p>
                  <p className="sk-fix mono">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Report({ r }: { r: SkillReport }) {
  return (
    <div className="sk-result">
      <div className="sk-score-row">
        <Score value={r.score} label={r.name || 'Unnamed skill'} />
        <p className={`sk-safe ${r.safe ? 'ok' : 'bad'}`}>{r.safe ? "Passes DI's security scan" : "Fails DI's security scan"}</p>
        <p className="sk-meta mono">{r.lines} lines</p>
      </div>
      <Checks r={r} />
    </div>
  );
}

function Refs({ refs }: { refs: Ref[] }) {
  if (!refs.length) return null;
  return (
    <div className="sk-refs">
      <h3>Learned from</h3>
      <ul>
        {refs.map((x) => (
          <li key={x.url} className={x.used ? '' : 'off'}>
            <a href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a>
            <span className="mono">{x.source === 'di' ? 'DI library' : 'GitHub'} · {x.license}{x.stars ? ` · ★ ${x.stars}` : ''}</span>
            {x.blocked && <p>{x.blocked}</p>}
            {!!x.repaired && <p>DI repaired {x.repaired} unsafe line{x.repaired === 1 ? '' : 's'} before using it.</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
