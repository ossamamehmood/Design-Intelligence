'use client';
/**
 * The design as it is being written: the model's HTML streams in and this frame shows what exists so far, a few
 * times a second, without reloading (no flicker, fonts stay loaded). Scripts never run here, unfinished tags are cut,
 * and reveal animations that would wait for a script are shown at once. The finished page replaces it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PlanInfo } from '@/lib/client/store';

/** Head styles and body so far, or null while the model is still writing the head. */
export function livePieces(code: string): { css: string; body: string } | null {
  const s = code.search(/<!doctype html|<html/i);
  if (s < 0) return null;
  let t = code.slice(s).replace(/<[^>]*$/, ''); // an unfinished tag at the very end
  t = t.replace(/<script\b[\s\S]*?(<\/script>|$)/gi, '');
  const b = t.search(/<body\b[^>]*>/i);
  if (b < 0) return null;
  const head = t.slice(0, b);
  const css = [...head.matchAll(/<style\b[^>]*>([\s\S]*?)(<\/style>|$)/gi)].map((m) => m[1]).join('\n');
  let body = t.slice(b).replace(/^<body\b[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
  // A <style> inside the body that is still being written would swallow the rest: close it.
  if (/<style\b[^>]*>(?![\s\S]*<\/style>)/i.test(body)) body += '</style>';
  return body.replace(/\s/g, '').length > 20 ? { css, body } : null;
}

const HOST = (plan: PlanInfo) => `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${plan.concept.fonts.url}"><style>${plan.css}
html{background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body)}img[data-di-photo]{color:transparent;background:linear-gradient(135deg,var(--color-accent-subtle,#ddd),var(--color-surface-sunken,#eee));content:url(data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBRAA7)}</style><style id="live"></style><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head><body><script>(function(){var live=document.getElementById('live'),last='';function reveal(){[].forEach.call(document.querySelectorAll('body *'),function(el){var cs=getComputedStyle(el);if(cs.opacity!=='0'||cs.position==='fixed'||cs.pointerEvents==='none')return;el.style.setProperty('opacity','1','important');if(/^matrix\\(1, 0, 0, 1,/.test(cs.transform))el.style.setProperty('transform','none','important')})}addEventListener('message',function(e){var d=e.data;if(!d||!d.__di||d.type!=='live')return;if(d.css!==last){live.textContent=d.css;last=d.css}var host=document.getElementById('di-live-body');if(!host){host=document.createElement('div');host.id='di-live-body';host.style.display='contents';document.body.appendChild(host)}host.innerHTML=d.body;reveal();if(d.follow){var h=document.documentElement.scrollHeight;if(h>innerHeight)window.scrollTo({top:h-innerHeight,behavior:'smooth'})}})})();</script></body></html>`;

export default function LivePreview({ code, plan, width, height }: { code: string; plan: PlanInfo; width: number; height: number | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(code);
  latest.current = code;
  const doc = useMemo(() => HOST(plan), [plan]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A few frames a second is enough to watch it build, and keeps the main thread free for the stream.
  useEffect(() => {
    if (!loaded) return;
    let sent = '';
    const tick = () => {
      const p = livePieces(latest.current);
      if (!p) return;
      const key = `${p.css.length}:${p.body.length}`;
      if (key === sent) return;
      sent = key;
      frame.current?.contentWindow?.postMessage({ __di: 1, type: 'live', css: p.css, body: p.body, follow: !height }, '*');
    };
    tick();
    const t = setInterval(tick, 450);
    return () => clearInterval(t);
  }, [loaded, height]);

  const fitH = height && size.h > 80 ? (size.h - 2) / height : 1;
  const scale = size.w > 40 ? Math.max(0.05, Math.min(1, (size.w - 2) / width, fitH)) : 0.5;
  const frameH = height ?? (size.h > 80 ? size.h / scale : 900);
  return (
    <div ref={box} className={`pv ${height ? 'pv-fixed' : 'pv-fluid'}`}>
      <div className="pv-stage" style={{ width: width * scale, height: frameH * scale }}>
        <iframe ref={frame} title="Design being written" sandbox="allow-scripts" srcDoc={doc} onLoad={() => setLoaded(true)} style={{ width, height: frameH, transform: `scale(${scale})`, pointerEvents: 'none' }} tabIndex={-1} />
      </div>
    </div>
  );
}
