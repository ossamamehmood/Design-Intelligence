'use client';
import { useCallback, useEffect, useState } from 'react';

type Health = {
  status: 'up' | 'degraded' | 'down';
  version: string;
  models: number;
  providers: string[];
  resting: { provider: string; trips: number; restingFor: number }[];
  pings?: { provider: string; model: string; ok: boolean; ms: number }[];
  checkedAt?: string;
};

const WORD = { up: 'All systems working', degraded: 'Working, with a few models not answering', down: 'Down: no free model answered', unreachable: 'Can’t reach DI right now' } as const;

/** The live half of /status: asks /api/health on load (a real model ping, cached on the server for two minutes) and then every minute. */
export default function StatusLive({ total, working }: { total: number; working: number }) {
  const [h, setH] = useState<Health | null>(null);
  const [state, setState] = useState<keyof typeof WORD | 'checking'>('checking');
  const [at, setAt] = useState<Date | null>(null);

  const check = useCallback(async (deep: boolean) => {
    try {
      const r = await fetch(`/api/health${deep ? '?deep=1' : ''}`, { cache: 'no-store' });
      const j = (await r.json()) as Health;
      // A plain check has no pings; keep the last deep result so the provider list doesn't flicker away.
      setH((prev) => (deep || !prev?.pings ? j : { ...j, pings: prev.pings, checkedAt: prev.checkedAt }));
      setState(j.status);
    } catch {
      setState('unreachable');
    }
    setAt(new Date());
  }, []);

  useEffect(() => {
    check(true);
    const t = setInterval(() => document.visibilityState === 'visible' && check(false), 60_000);
    return () => clearInterval(t);
  }, [check]);

  return (
    <section className={`status-now s-${state}`} aria-live="polite" aria-labelledby="now-h">
      <div className="status-banner">
        <span className="pulse" aria-hidden />
        <div>
          <h2 id="now-h">{state === 'checking' ? 'Checking…' : WORD[state]}</h2>
          <p className="mono">{at ? `Checked ${at.toLocaleTimeString()} · refreshes every minute` : 'Asking a few free models for a reply'}{h?.version ? ` · v${h.version}` : ''}</p>
        </div>
      </div>
      <dl className="status-stats">
        <div><dt className="mono">Models in the pool now</dt><dd>{h ? h.models : '–'}</dd></div>
        <div><dt className="mono">Providers</dt><dd>{h ? h.providers.length : '–'}</dd></div>
        <div><dt className="mono">Resting after an outage</dt><dd>{h ? h.resting.length : '–'}</dd></div>
        <div><dt className="mono">Passed the last test</dt><dd>{working}<small>/{total}</small></dd></div>
      </dl>
      {h?.pings?.length ? (
        <ul className="status-pings" aria-label="Live replies">
          {h.pings.map((p) => (
            <li key={p.provider + p.model} className={p.ok ? 'ok' : 'off'}>
              <span className="dot" aria-hidden />
              <span>{p.model}</span>
              <span className="mono">{p.ok ? `answered in ${(p.ms / 1000).toFixed(1)} s` : 'no answer'}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {h?.resting.length ? (
        <p className="status-resting">
          Resting: {h.resting.map((r) => `${r.provider} (back in ${Math.max(1, Math.round(r.restingFor / 60))} min)`).join(', ')}. DI routes around them until they recover.
        </p>
      ) : null}
    </section>
  );
}
