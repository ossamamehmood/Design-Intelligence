'use client';
import { useEffect, useRef, useState } from 'react';
import type { KeyConfig } from '@/lib/providers';
import { loadSettings, saveSettings, uid } from '@/lib/client/store';

interface ProviderInfo {
  id: string;
  name: string;
  free: string | null;
  keyUrl: string;
}

interface Props {
  open: boolean;
  keys: KeyConfig[];
  providers: ProviderInfo[];
  onChange: (keys: KeyConfig[]) => void;
  onClose: () => void;
  cooldown: Record<string, number>;
}

/** A saved key as people see it: three stars and its last three characters, never more. */
const mask = (k: KeyConfig) => (k.sealed || k.key ? `***${k.tail ?? k.key.slice(-3)}` : 'no key');

export default function KeysDialog({ open, keys, providers, onChange, onClose, cooldown }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState('');
  const [provider, setProvider] = useState('auto');
  const [baseUrl, setBaseUrl] = useState('http://localhost:11434/v1');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [useFree, setUseFree] = useState(true);
  useEffect(() => setUseFree(loadSettings().useFree !== false), [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const verify = async (k: { key?: string; sealed?: string }, p?: string, url?: string) => {
    const res = await fetch('/api/models', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...k, provider: p, baseUrl: url }) });
    return (await res.json()) as { ok: boolean; sealed?: string; tail?: string; provider?: string; providerName?: string; models?: string[]; error?: string; free?: string | null; warning?: string };
  };

  const add = async () => {
    if (!key.trim() && provider !== 'custom') return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await verify({ key: key.trim() }, provider === 'auto' ? undefined : provider, provider === 'custom' ? baseUrl : undefined);
      if (!r.ok || !r.provider) {
        setMsg({ ok: false, text: r.error ?? 'Could not verify this key.' });
        return;
      }
      // Only the sealed key is saved: the plain key leaves this browser once, to be checked and sealed, and is forgotten.
      const cfg: KeyConfig = { id: uid(), key: '', ...(r.sealed ? { sealed: r.sealed, tail: r.tail } : {}), provider: r.provider, models: r.models, ...(r.provider === 'custom' ? { baseUrl } : {}) };
      onChange([...keys, cfg]);
      setKey('');
      setMsg({ ok: true, text: `${r.providerName} connected. Best model: ${r.models?.[0] ?? 'default'}.${r.free ? ` ${r.free}.` : ''}${r.warning ? ` ${r.warning}` : ''}` });
    } catch {
      setMsg({ ok: false, text: 'Network error while checking the key.' });
    } finally {
      setBusy(false);
    }
  };

  const update = (id: string, patch: Partial<KeyConfig>) => onChange(keys.map((k) => (k.id === id ? { ...k, ...patch } : k)));
  const recheck = async (k: KeyConfig) => {
    const r = await verify(k.sealed ? { sealed: k.sealed } : { key: k.key }, k.provider, k.baseUrl);
    if (r.ok) update(k.id, { models: r.models });
    setMsg({ ok: r.ok, text: r.ok ? `${r.providerName}: ${r.models?.length ?? 0} models ranked.` : r.error ?? 'Key failed.' });
  };

  const name = (id: string) => providers.find((p) => p.id === id)?.name ?? id;
  const freebies = providers.filter((p) => p.free && p.keyUrl);

  return (
    <dialog ref={ref} className="dlg" onClose={onClose} aria-labelledby="keys-title">
      <div className="dlg-head">
        <div>
          <h2 id="keys-title">AI keys</h2>
          <p>DI works free out of the box with its built-in pool of free models. Add your own keys (one or many) for priority and premium models: DI ranks every model for design work, uses the best, and rotates the moment one is rate limited or out of credit.</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>

      <label className="toggle free-toggle">
        <input
          type="checkbox"
          checked={useFree}
          onChange={(e) => {
            setUseFree(e.target.checked);
            saveSettings({ ...loadSettings(), useFree: e.target.checked });
          }}
        />
        <span>
          <b>Use DI free models</b>
          <small>Built in, no key and no sign-up. DI picks the best free model for each job (Kilo Gateway, OVHcloud, Pollinations, Hugging Face and more), switches when one is busy or slow, and a model that stops mid-design hands its work to the next. Your own keys, if you add any, go first and the free pool backs them up.</small>
        </span>
      </label>

      <form
        className="key-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="fld grow">
          <span>API key</span>
          <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder={provider === 'custom' ? 'Optional for local models' : 'Paste any key: sk-ant-…, AIza…, gsk_…, sk-or-…'} />
        </label>
        <label className="fld">
          <span>Provider</span>
          <select value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="auto">Detect automatically</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        {provider === 'custom' && (
          <label className="fld grow">
            <span>Base URL</span>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://localhost:11434/v1" />
          </label>
        )}
        <button className="btn btn-signal" type="submit" disabled={busy || (!key.trim() && provider !== 'custom')}>
          {busy ? 'Checking…' : 'Add key'}
        </button>
      </form>
      {msg && <p className={`key-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</p>}

      {keys.length > 0 ? (
        <ul className="key-list">
          {keys.map((k, i) => {
            const cooling = (cooldown[k.id] ?? 0) > Date.now();
            return (
              <li key={k.id} className={k.disabled ? 'off' : ''}>
                <span className={`led ${k.disabled ? '' : cooling ? 'warn' : 'ok'}`} aria-hidden="true" />
                <div className="key-meta">
                  <b>{name(k.provider)}</b>
                  <small className="mono">{mask(k)}{cooling ? ' · cooling down' : ''}{i === 0 ? '' : ''}</small>
                </div>
                <label className="fld compact">
                  <span className="sr-only">Model for {name(k.provider)}</span>
                  <select value={k.pinnedModel ?? ''} onChange={(e) => update(k.id, { pinnedModel: e.target.value || undefined })}>
                    <option value="">Auto: {k.models?.[0] ?? 'default'}</option>
                    {(k.models ?? []).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => recheck(k)}>Re-check</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => update(k.id, { disabled: !k.disabled })} aria-pressed={!k.disabled}>
                  {k.disabled ? 'Enable' : 'Disable'}
                </button>
                <button type="button" className="icon-btn" onClick={() => onChange(keys.filter((x) => x.id !== k.id))} aria-label={`Remove ${name(k.provider)} key`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="key-empty">
          <b>No keys needed.</b> For higher limits, get a free key from any of these:
          <ul>
            {freebies.map((p) => (
              <li key={p.id}>
                <a href={p.keyUrl} target="_blank" rel="noreferrer noopener">{p.name}</a> <small>{p.free}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="key-privacy mono">
        Keys are write-only. DI checks a key once, seals it with a server-only secret and keeps just the sealed copy in this browser, so nobody (you included) can read it back here: you see its last three characters and can remove it. The server opens it only for the request that uses it and never stores or logs it.{' '}
        <a href="/privacy" target="_blank" rel="noopener">Privacy</a> · <a href="/terms" target="_blank" rel="noopener">Terms</a>
      </p>
    </dialog>
  );
}
