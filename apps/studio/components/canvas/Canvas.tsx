'use client';
/**
 * The canvas: every piece of a campaign (or a set of product screens) side by side on one board you can pan and
 * zoom. Campaign mode designs the lead piece first, then pins its direction for the rest so the set matches.
 * The board lives in this browser; each piece opens in the Studio as its own project.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { generate } from '@/lib/client/stream';
import { loadCooldown, loadKeys, loadSettings, saveProject, uid, type PlanInfo } from '@/lib/client/store';
import { PRESETS, layout, pinned } from '@/lib/campaign';
import { wireframe } from '@/lib/wireframe';
import { LANGS } from '@/lib/lang';
import VoiceButton from '@/components/VoiceButton';

export type KindInfo = { id: string; label: string; width: number; height: number | null };
type Status = 'waiting' | 'designing' | 'done' | 'failed';
interface Item {
  id: string;
  kind: string;
  label: string;
  w: number;
  h: number;
  x: number;
  y: number;
  html: string;
  status: Status;
  note?: string;
  model?: string;
  projectId?: string;
}
interface Board {
  brief: string;
  items: Item[];
  plan?: PlanInfo | null;
}

const KEY = 'di-canvas';
const SLIDES: Record<string, number> = { carousel: 5, appstore: 5, card: 2 };
const RESPONSIVE_H = 1100; // how much of a scrolling page the board shows

function frameSize(k: KindInfo) {
  return { w: k.width, h: (k.height ?? RESPONSIVE_H) * (SLIDES[k.id] ?? 1) };
}

export default function Canvas({ kinds }: { kinds: KindInfo[] }) {
  const [board, setBoard] = useState<Board>({ brief: '', items: [] });
  const [brief, setBrief] = useState('');
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [lang, setLang] = useState('');
  const [busy, setBusy] = useState(false);
  const [wire, setWire] = useState(false);
  const [view, setView] = useState({ x: 40, y: 40, k: 0.18 });
  const [msg, setMsg] = useState('');
  const vp = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Board | null;
      if (b?.items) {
        setBoard({ ...b, items: b.items.map((i) => (i.status === 'designing' || i.status === 'waiting' ? { ...i, status: i.html ? 'done' : 'failed', note: i.html ? i.note : 'Stopped' } : i)) });
        setBrief(b.brief);
      }
    } catch {
      /* a fresh board */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(board));
    } catch {
      /* too large for storage: the board still works this session */
    }
  }, [board]);

  const fit = useCallback((items = board.items) => {
    const el = vp.current;
    if (!el || !items.length) return;
    const W = Math.max(...items.map((i) => i.x + i.w)), H = Math.max(...items.map((i) => i.y + i.h + 60));
    const k = Math.min((el.clientWidth - 80) / W, (el.clientHeight - 80) / H, 1);
    setView({ k, x: (el.clientWidth - W * k) / 2, y: 40 });
  }, [board.items]);

  const patch = (id: string, p: Partial<Item>) => setBoard((b) => ({ ...b, items: b.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }));

  const designOne = (item: Item, extra: Record<string, unknown>, onPlan?: (p: PlanInfo) => void) =>
    new Promise<PlanInfo | null>((resolve) => {
      let plan: PlanInfo | null = null;
      patch(item.id, { status: 'designing', note: 'Designing…' });
      const settings = loadSettings();
      void generate(
        { mode: 'generate', brief, kind: item.kind, concept: 0, theme: 'auto', keys: loadKeys(), cooldown: loadCooldown(), useFree: settings.useFree !== false, best: true, ...(lang ? { lang } : {}), ...extra },
        {
          plan: (p) => {
            plan = p;
            onPlan?.(p);
          },
          draft: (html) => patch(item.id, { html }),
          done: (d) => {
            patch(item.id, { html: d.html, status: 'done', note: undefined, model: `${d.provider} · ${d.model}` });
            resolve(plan);
          },
          error: (m) => {
            patch(item.id, { status: 'failed', note: m });
            resolve(plan);
          },
        },
        stop.current?.signal
      ).catch(() => {
        patch(item.id, { status: 'failed', note: 'Stopped' });
        resolve(plan);
      });
    });

  const run = async () => {
    const p = PRESETS.find((x) => x.id === preset) ?? PRESETS[0];
    if (brief.trim().length < 8) return setMsg('Describe the campaign first: who it is for, what it says, how it should feel.');
    const list = p.kinds.map((id) => kinds.find((k) => k.id === id)).filter((k): k is KindInfo => !!k);
    const placed = layout(list.map((k) => ({ id: uid(), ...frameSize(k) })), 4600, 240);
    const items: Item[] = placed.map((pl, i) => ({ ...pl, kind: list[i].id, label: list[i].label, html: '', status: 'waiting' }));
    setBoard({ brief, items, plan: null });
    setMsg('');
    setBusy(true);
    stop.current = new AbortController();
    requestAnimationFrame(() => fit(items));
    // The lead sets the direction; the rest follow it two at a time.
    const lead = await designOne(items[0], {}, (plan) => setBoard((b) => ({ ...b, plan })));
    const follow = lead ? { concept: 0, ...pinned(lead.concept) } : {};
    const rest = items.slice(1);
    let next = 0;
    const worker = async () => {
      while (next < rest.length && !stop.current?.signal.aborted) await designOne(rest[next++], follow);
    };
    await Promise.all([worker(), worker()]);
    setBusy(false);
    setMsg(stop.current?.signal.aborted ? 'Stopped.' : 'The set is ready. Open any piece in the Studio to refine or export it.');
  };

  const openInStudio = (item: Item) => {
    const id = item.projectId ?? uid();
    saveProject({ id, title: board.plan?.brandName ?? (board.brief.slice(0, 40) || 'Campaign'), brief: board.brief, kind: item.kind, concept: 0, theme: 'auto', plan: board.plan ?? undefined, versions: [{ id: uid(), at: Date.now(), html: item.html, note: 'From the canvas', model: item.model }], updatedAt: Date.now() });
    patch(item.id, { projectId: id });
    window.open(`/studio?project=${id}`, '_blank', 'noopener');
  };

  const download = (item: Item) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([wire ? wireframe(item.html) : item.html], { type: 'text/html' }));
    a.download = `${(board.plan?.brandName ?? 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${item.kind}${wire ? '-wireframe' : ''}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onWheel = (e: React.WheelEvent) => {
    const el = vp.current!;
    const r = el.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const k = Math.min(1.5, Math.max(0.04, view.k * Math.exp(-e.deltaY * 0.0015)));
      setView({ k, x: mx - ((mx - view.x) * k) / view.k, y: my - ((my - view.y) * k) / view.k });
    }
  };

  const zoom = (f: number) => {
    const el = vp.current!;
    const cx = el.clientWidth / 2, cy = el.clientHeight / 2;
    const k = Math.min(1.5, Math.max(0.04, view.k * f));
    setView({ k, x: cx - ((cx - view.x) * k) / view.k, y: cy - ((cy - view.y) * k) / view.k });
  };

  const done = board.items.filter((i) => i.status === 'done').length;

  return (
    <div className="cv">
      <header className="cv-top">
        <a className="cv-brand" href="/studio">← DI Studio</a>
        <h1>Canvas</h1>
        <div className="cv-tools">
          <button type="button" className={wire ? 'on' : ''} onClick={() => setWire((v) => !v)} aria-pressed={wire} title="Structure only: no colour, photos or brand fonts">Wireframe</button>
          <button type="button" onClick={() => zoom(1 / 1.25)} aria-label="Zoom out">−</button>
          <span className="mono">{Math.round(view.k * 100)}%</span>
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => fit()}>Fit</button>
        </div>
      </header>
      <div className="cv-body">
        <aside className="cv-side">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void run();
            }}
          >
            <label className="cv-fld">
              <span>Campaign brief</span>
              <textarea rows={6} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Halden Ceramics launches its autumn glaze collection: handmade stoneware mugs, warm and earthy, shop online." />
            </label>
            <VoiceButton lang={lang || undefined} onText={(t) => setBrief((b) => (b.trim() ? `${b.trim()} ${t}` : t))} />
            <fieldset className="cv-presets">
              <legend>Set</legend>
              {PRESETS.map((p) => (
                <label key={p.id} className={preset === p.id ? 'on' : ''}>
                  <input type="radio" name="preset" value={p.id} checked={preset === p.id} onChange={() => setPreset(p.id)} />
                  <b>{p.label}</b>
                  <small>{p.what}</small>
                </label>
              ))}
            </fieldset>
            <label className="cv-fld">
              <span>Language</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="">From the brief</option>
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>{l.native === l.name ? l.name : `${l.name} · ${l.native}`}</option>
                ))}
              </select>
            </label>
            {busy ? (
              <button type="button" className="cv-go" onClick={() => stop.current?.abort()}>Stop ({done}/{board.items.length} done)</button>
            ) : (
              <button type="submit" className="cv-go">Design the set</button>
            )}
          </form>
          {msg && <p className="cv-msg" role="status">{msg}</p>}
          <p className="cv-fine">The first piece sets the direction. The rest keep its colours, type and mood. Each piece counts as one free design.</p>
          {board.plan && (
            <div className="cv-dir">
              <span className="cv-sw" style={{ background: board.plan.concept.palette.accent }} />
              <div>
                <b>{board.plan.concept.title}</b>
                <small>{board.plan.concept.fonts.display} + {board.plan.concept.fonts.body}</small>
              </div>
            </div>
          )}
        </aside>
        <div
          ref={vp}
          className="cv-vp"
          onWheel={onWheel}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('.cv-frame-bar')) return;
            drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {!board.items.length && <p className="cv-empty">Write a brief and pick a set. The pieces appear here side by side as they are designed.</p>}
          <div className="cv-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            {board.items.map((it) => (
              <div key={it.id} className={`cv-frame ${it.status}`} style={{ left: it.x, top: it.y, width: it.w }}>
                <div className="cv-frame-bar" style={{ fontSize: Math.min(13 / Math.max(view.k, 0.06), it.w / 16) }}>
                  <b>{it.label}</b>
                  <span>{it.status === 'done' ? `${it.w}×${it.h / (SLIDES[it.kind] ?? 1)}` : it.status === 'failed' ? it.note ?? 'Failed' : it.status === 'designing' ? 'Designing…' : 'Waiting'}</span>
                  {it.status === 'done' && (
                    <>
                      <button type="button" onClick={() => openInStudio(it)}>Open in Studio</button>
                      <button type="button" onClick={() => download(it)}>HTML</button>
                    </>
                  )}
                </div>
                <div className="cv-frame-art" style={{ height: it.h }}>
                  {it.html ? <iframe title={it.label} sandbox="allow-scripts" srcDoc={wire ? wireframe(it.html) : it.html} style={{ width: it.w, height: it.h }} tabIndex={-1} /> : <div className="cv-wait" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
