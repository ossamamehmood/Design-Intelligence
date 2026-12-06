'use client';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { withBridge } from '@/lib/client/bridge';
import { loadImage } from '@/lib/client/images';
import type { LayerDoc } from '@/lib/client/layers';

export interface AuditResult {
  score: number;
  issues: Array<{ sev: 'serious' | 'moderate' | 'minor'; rule: string; msg: string }>;
}
/** One element the user selected in the preview (select and regenerate). */
export interface Picked {
  path: number[] | null;
  tag: string;
  text: string;
  html: string;
  doc: string;
  outline: string;
  size: number;
  canWiden: boolean;
  img: { photo: string; src: string; path: number[] | null; w: number; h: number } | null;
}
export interface PreviewHandle {
  audit(): Promise<AuditResult>;
  a11yFix(): Promise<{ css: string; count: number }>;
  capture(opts: { format: 'png' | 'jpeg'; scale?: number; selector?: string; index?: number; maxHeight?: number; quality?: number; waitImages?: number }): Promise<{ url: string; width: number; height: number; pendingImages?: number }>;
  layers(opts?: { selector?: string; index?: number }): Promise<LayerDoc>;
  setEditing(on: boolean): void;
  setPicking(on: boolean): void;
  pickUp(): void;
  count(selector: string): number;
  /** The motion critic: checks the animation at several moments, not just the end. */
  motion(frame?: MotionFrame): Promise<MotionScan>;
  motionInfo(frame?: MotionFrame): Promise<{ span: number; frame: MotionFrame; count: number }>;
  /** The design held still at t seconds, drawn at width x height. */
  motionFrame(t: number, width: number, height: number, frame?: MotionFrame): Promise<ImageBitmap>;
  motionEnd(): Promise<void>;
}

export interface MotionFrame {
  w: number;
  h: number;
}
export interface MotionScan {
  span: number;
  count: number;
  loops: number;
  reduced: boolean;
  score: number;
  frame: MotionFrame;
  issues: Array<{ sev: 'serious' | 'moderate' | 'minor'; rule: string; msg: string }>;
}

interface Props {
  html: string;
  width: number;
  height: number | null; // fixed canvas height, or null for responsive pages
  fit?: 'width' | 'contain';
  interactive?: boolean;
  onReady?: (info: { height: number; width: number }) => void;
  onEdited?: (html: string) => void;
  onPicked?: (p: Picked) => void;
  title?: string;
}

let seq = 0;

const Preview = forwardRef<PreviewHandle, Props>(function Preview({ html, width, height, fit = 'contain', interactive = true, onReady, onEdited, onPicked, title = 'Design preview' }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const pending = useRef(new Map<string, (m: any) => void>());
  const [box_, setBox] = useState({ w: 0, h: 0 });
  const [contentH, setContentH] = useState<number | null>(null);
  const [origin, setOrigin] = useState('');
  const slides = useRef(0);

  useEffect(() => setOrigin(window.location.origin), []);
  const doc = useMemo(() => (origin ? withBridge(html, origin) : ''), [html, origin]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.__di) return;
      const m = e.data;
      if (m.type === 'ready') {
        setContentH(m.height);
        onReady?.(m);
      } else if (m.type === 'edited') onEdited?.(m.html);
      else if (m.type === 'picked') onPicked?.(m as Picked);
      else if (m.type === 'img' && typeof m.url === 'string') {
        // DI's image loader inside the page asks here, so all previews share one prioritised queue.
        const win = e.source as Window;
        win.postMessage({ __di: 1, type: 'img-ack' }, '*');
        void loadImage(m.url, interactive ? 0 : 1).then((blob) => blob && win.postMessage({ __di: 1, type: 'img', url: m.url, blob }, '*'));
      }
      else if (m.type === 'audit') pending.current.get('audit')?.(m);
      else if (m.id && pending.current.has(m.id)) pending.current.get(m.id)!(m);
    };
    addEventListener('message', onMsg);
    return () => removeEventListener('message', onMsg);
  }, [onReady, onEdited, onPicked, interactive]);

  const ask = useCallback(<T,>(msg: Record<string, unknown>, key?: string, timeout = 45_000) => {
    return new Promise<T>((resolve, reject) => {
      const id = key ?? `m${++seq}`;
      const t = setTimeout(() => {
        pending.current.delete(id);
        reject(new Error('The preview did not respond.'));
      }, timeout);
      pending.current.set(id, (m) => {
        clearTimeout(t);
        pending.current.delete(id);
        if (m.error) reject(new Error(m.error));
        else resolve(m as T);
      });
      frame.current?.contentWindow?.postMessage({ __di: 1, id, ...msg }, '*');
    });
  }, []);

  useImperativeHandle(ref, () => ({
    audit: () => ask<AuditResult>({ type: 'audit' }, 'audit', 15_000),
    a11yFix: () => ask<{ css: string; count: number }>({ type: 'a11yfix' }, undefined, 15_000),
    capture: (o) => ask({ type: 'capture', ...o }, undefined, 45_000 + (o.waitImages ?? 0)),
    layers: (o = {}) => ask({ type: 'layers', ...o }, undefined, 90_000),
    setEditing: (on) => frame.current?.contentWindow?.postMessage({ __di: 1, type: 'edit', on }, '*'),
    setPicking: (on) => frame.current?.contentWindow?.postMessage({ __di: 1, type: 'pick', on }, '*'),
    pickUp: () => frame.current?.contentWindow?.postMessage({ __di: 1, type: 'pick-up' }, '*'),
    count: (selector) => (selector === '.di-slide' ? slides.current : 0),
    motion: (f) => ask<MotionScan>({ type: 'motion', frame: f }, undefined, 30_000),
    motionInfo: (f) => ask({ type: 'motion-info', frame: f }, undefined, 15_000),
    motionFrame: (t, width, height, f) => ask<{ bitmap: ImageBitmap }>({ type: 'motion-frame', t, width, height, frame: f }, undefined, 30_000).then((r) => r.bitmap),
    motionEnd: () => ask({ type: 'motion-end' }, undefined, 5_000).then(() => undefined),
  }), [ask]);

  useEffect(() => {
    slides.current = (html.match(/class="[^"]*\bdi-slide\b/g) ?? []).length;
  }, [html]);

  // Fixed canvases render at their true size and scale to fit; responsive pages fill the box at a device width.
  const naturalH = height ? Math.max(height, contentH && slides.current > 1 ? contentH : height) : null;
  // A box with no real height yet (mid-layout) must not drive the scale: fit to width until it has one.
  const fitH = fit === 'contain' && naturalH && box_.h > 80 ? (box_.h - 2) / Math.min(naturalH, height ?? naturalH) : 1;
  const scale = box_.w > 40 ? Math.max(0.05, Math.min(1, (box_.w - 2) / width, fitH)) : 0.5;
  const frameH = naturalH ?? (box_.h > 80 ? box_.h / scale : 900);

  return (
    <div ref={box} className={`pv ${height ? 'pv-fixed' : 'pv-fluid'}`}>
      <div className="pv-stage" style={{ width: width * scale, height: (naturalH ?? frameH) * scale }}>
        {doc && (
          <iframe
            ref={frame}
            title={title}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            srcDoc={doc}
            style={{ width, height: naturalH ?? frameH, transform: `scale(${scale})`, pointerEvents: interactive ? 'auto' : 'none' }}
            tabIndex={interactive ? 0 : -1}
          />
        )}
      </div>
    </div>
  );
});

export default Preview;
