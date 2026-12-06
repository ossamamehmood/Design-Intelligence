/**
 * Lottie from a design: every layer DI reads from the page (boxes, vector marks, photos, text) becomes a Lottie
 * layer with a short staggered entrance, so a logo or a post plays as an animation anywhere Lottie plays (web,
 * iOS, Android, After Effects, Figma plugins). dotLottie is the same animation zipped with a manifest.
 *
 * Simple vectors (paths, rects, circles, ellipses, lines, polygons with flat fills and strokes) stay vectors. Text
 * and anything a vector can't say plainly (gradients, masks, filters) arrive as pictures, made by the caller.
 * No DOM here, so the server uses it too.
 */
import type { FlatPage, Op, RGBA } from './layers';

type V2 = [number, number];
export interface Bez {
  c: boolean;
  v: V2[];
  i: V2[];
  o: V2[];
}
export interface VShape {
  paths: Bez[];
  fill: RGBA | null;
  stroke: { c: RGBA; w: number; cap: number; join: number } | null;
  evenOdd: boolean;
  opacity: number;
}
export interface Lottie {
  v: string;
  fr: number;
  ip: number;
  op: number;
  w: number;
  h: number;
  nm: string;
  ddd: 0;
  assets: Array<{ id: string; w: number; h: number; u: string; p: string; e: 1 }>;
  layers: Record<string, unknown>[];
}

// ---------- SVG path data → cubic béziers ----------

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

/** Splits path data into commands with their numbers (flags in arcs may run together: "a1 1 0 011 1"). */
function tokens(d: string): Array<{ c: string; n: number[] }> {
  const out: Array<{ c: string; n: number[] }> = [];
  for (const m of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const c = m[1];
    let body = m[2];
    if (c === 'A' || c === 'a') {
      // Arc flags are single digits that may touch the next number.
      const n: number[] = [];
      let k = 0;
      body = body.replace(/,/g, ' ');
      const re = /\s*(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi;
      while (true) {
        const slot = k % 7;
        if (slot === 3 || slot === 4) {
          const f = body.match(/^\s*([01])/);
          if (!f) break;
          n.push(+f[1]);
          body = body.slice(f[0].length);
        } else {
          re.lastIndex = 0;
          const v = re.exec(body);
          if (!v || v.index !== 0) break;
          n.push(+v[1]);
          body = body.slice(v[0].length);
        }
        k++;
      }
      out.push({ c, n });
    } else out.push({ c, n: (body.match(NUM) ?? []).map(Number) });
  }
  return out;
}

/** An SVG arc as cubic segments (from the SVG spec's endpoint-to-centre conversion). */
function arcToCubics(x1: number, y1: number, rx: number, ry: number, phi: number, large: number, sweep: number, x2: number, y2: number): number[][] {
  if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]];
  const rad = (phi * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const sign = large === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const coef = sign * Math.sqrt(Math.max(0, num / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
  const cxp = (coef * rx * y1p) / ry, cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  let t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const segs = Math.ceil(Math.abs(dt) / (Math.PI / 2));
  const out: number[][] = [];
  const step = dt / segs;
  const k = (4 / 3) * Math.tan(step / 4);
  const pt = (t: number): V2 => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
  const dv = (t: number): V2 => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
  for (let s = 0; s < segs; s++) {
    const a = t1, b = t1 + step;
    const p0 = pt(a), p3 = pt(b), d0 = dv(a), d3 = dv(b);
    out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p3[0] - k * d3[0], p3[1] - k * d3[1], p3[0], p3[1]]);
    t1 = b;
  }
  return out;
}

/** Path data as Lottie bézier shapes (absolute coordinates, tangents relative to their vertex). */
export function pathToBez(d: string): Bez[] {
  const shapes: Bez[] = [];
  let cur: Bez | null = null;
  let x = 0, y = 0, sx = 0, sy = 0;
  let lastC: V2 | null = null, lastQ: V2 | null = null;
  const start = (nx: number, ny: number) => {
    if (cur && cur.v.length) shapes.push(cur);
    cur = { c: false, v: [[nx, ny]], i: [[0, 0]], o: [[0, 0]] };
    sx = nx;
    sy = ny;
  };
  const cubic = (c1x: number, c1y: number, c2x: number, c2y: number, ex: number, ey: number) => {
    if (!cur) start(x, y);
    const b = cur!;
    const li = b.v.length - 1;
    b.o[li] = [c1x - b.v[li][0], c1y - b.v[li][1]];
    b.v.push([ex, ey]);
    b.i.push([c2x - ex, c2y - ey]);
    b.o.push([0, 0]);
    x = ex;
    y = ey;
  };
  const line = (ex: number, ey: number) => cubic(x, y, ex, ey, ex, ey);
  for (const { c, n } of tokens(d)) {
    const rel = c === c.toLowerCase() && c !== 'z' ? 1 : 0;
    const C = c.toUpperCase();
    let i = 0;
    const take = (k: number) => {
      const s = n.slice(i, i + k);
      i += k;
      return s.length === k ? s : null;
    };
    if (C === 'Z') {
      if (cur) {
        const b = cur as Bez;
        const l = b.v.length - 1;
        if (l > 0 && Math.abs(b.v[l][0] - b.v[0][0]) < 1e-6 && Math.abs(b.v[l][1] - b.v[0][1]) < 1e-6) {
          b.i[0] = b.i[l];
          b.v.pop();
          b.i.pop();
          b.o.pop();
        }
        b.c = true;
        shapes.push(b);
        cur = null;
      }
      x = sx;
      y = sy;
      lastC = lastQ = null;
      continue;
    }
    do {
      if (C === 'M') {
        const p = take(2);
        if (!p) break;
        const nx = p[0] + rel * x, ny = p[1] + rel * y;
        if (i === 2) start(nx, ny);
        else line(nx, ny);
        x = nx;
        y = ny;
        lastC = lastQ = null;
      } else if (C === 'L') {
        const p = take(2);
        if (!p) break;
        line(p[0] + rel * x, p[1] + rel * y);
        lastC = lastQ = null;
      } else if (C === 'H') {
        const p = take(1);
        if (!p) break;
        line(p[0] + rel * x, y);
        lastC = lastQ = null;
      } else if (C === 'V') {
        const p = take(1);
        if (!p) break;
        line(x, p[0] + rel * y);
        lastC = lastQ = null;
      } else if (C === 'C') {
        const p = take(6);
        if (!p) break;
        const ox = rel * x, oy = rel * y;
        cubic(p[0] + ox, p[1] + oy, p[2] + ox, p[3] + oy, p[4] + ox, p[5] + oy);
        lastC = [p[2] + ox, p[3] + oy];
        lastQ = null;
      } else if (C === 'S') {
        const p = take(4);
        if (!p) break;
        const ox = rel * x, oy = rel * y;
        const c1: V2 = lastC ? [2 * x - lastC[0], 2 * y - lastC[1]] : [x, y];
        cubic(c1[0], c1[1], p[0] + ox, p[1] + oy, p[2] + ox, p[3] + oy);
        lastC = [p[0] + ox, p[1] + oy];
        lastQ = null;
      } else if (C === 'Q' || C === 'T') {
        const p = take(C === 'Q' ? 4 : 2);
        if (!p) break;
        const ox = rel * x, oy = rel * y;
        const q: V2 = C === 'Q' ? [p[0] + ox, p[1] + oy] : lastQ ? [2 * x - lastQ[0], 2 * y - lastQ[1]] : [x, y];
        const e: V2 = C === 'Q' ? [p[2] + ox, p[3] + oy] : [p[0] + ox, p[1] + oy];
        cubic(x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y), e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1]), e[0], e[1]);
        lastQ = q;
        lastC = null;
      } else if (C === 'A') {
        const p = take(7);
        if (!p) break;
        const ex = p[5] + rel * x, ey = p[6] + rel * y;
        for (const s of arcToCubics(x, y, p[0], p[1], p[2], p[3], p[4], ex, ey)) cubic(s[0], s[1], s[2], s[3], s[4], s[5]);
        lastC = lastQ = null;
      } else break;
    } while (i < n.length);
  }
  if (cur && (cur as Bez).v.length > 1) shapes.push(cur);
  return shapes;
}

// ---------- SVG markup → vector shapes ----------

const attr = (tag: string, name: string): string | undefined => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  const v = m ? m[2] ?? m[3] : undefined;
  if (v !== undefined) return v;
  const st = tag.match(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/i);
  const css = st ? st[2] ?? st[3] : '';
  const p = css.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i'));
  return p ? p[1].trim() : undefined;
};

const NAMED: Record<string, RGBA> = { black: [0, 0, 0, 1], white: [255, 255, 255, 1], red: [255, 0, 0, 1], blue: [0, 0, 255, 1], green: [0, 128, 0, 1], transparent: [0, 0, 0, 0] };

export function parseColor(v: string | undefined, current: RGBA = [0, 0, 0, 1]): RGBA | null | undefined {
  if (v === undefined) return undefined;
  const s = v.trim().toLowerCase();
  if (s === 'none') return null;
  if (s === 'currentcolor') return current;
  if (NAMED[s]) return NAMED[s];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map((x) => (x.endsWith('%') ? (parseFloat(x) / 100) * 255 : parseFloat(x)));
    return [p[0], p[1], p[2], p.length > 3 ? (m[1].includes('%') && p[3] > 1 ? p[3] / 255 : p[3]) : 1];
  }
  return undefined; // gradients (url(#...)) and anything else
}

/** Things a plain vector can't carry: the whole SVG then becomes a picture. */
const COMPLEX = /<(linearGradient|radialGradient|pattern|mask|clipPath|filter|image|text|use|foreignObject|style)\b|transform\s*=|url\(#/i;

export interface SvgVectors {
  viewBox: [number, number, number, number];
  shapes: VShape[];
}

/** The simple vectors in an SVG, or null when it needs to be a picture. */
export function svgVectors(svg: string): SvgVectors | null {
  if (COMPLEX.test(svg)) return null;
  const root = svg.match(/<svg\b[^>]*>/i)?.[0];
  if (!root) return null;
  const vb = attr(root, 'viewBox')?.split(/[\s,]+/).map(Number);
  const w = parseFloat(attr(root, 'width') ?? ''), h = parseFloat(attr(root, 'height') ?? '');
  const viewBox: [number, number, number, number] = vb && vb.length === 4 && vb.every(Number.isFinite) ? [vb[0], vb[1], vb[2], vb[3]] : [0, 0, w || 24, h || 24];
  const current = parseColor(attr(root, 'color')) ?? [0, 0, 0, 1];
  // Inherited paint: the root, then each open <g>.
  type Paint = { fill?: RGBA | null; stroke?: RGBA | null; sw?: number; op: number; rule?: string; cap?: string; join?: string };
  const stack: Paint[] = [{ fill: parseColor(attr(root, 'fill'), current ?? undefined), stroke: parseColor(attr(root, 'stroke'), current ?? undefined), sw: parseFloat(attr(root, 'stroke-width') ?? '') || undefined, op: parseFloat(attr(root, 'opacity') ?? '1'), rule: attr(root, 'fill-rule'), cap: attr(root, 'stroke-linecap'), join: attr(root, 'stroke-linejoin') }];
  const shapes: VShape[] = [];
  const body = svg.slice(svg.indexOf(root) + root.length);
  for (const m of body.matchAll(/<(\/?)(g|path|rect|circle|ellipse|line|polyline|polygon)\b([^>]*?)(\/?)>/gi)) {
    const [, close, name, rest, selfClose] = m;
    const tag = `<${name} ${rest}>`;
    const top = stack[stack.length - 1];
    const or = <T,>(v: T | undefined, inherit: T) => (v === undefined ? inherit : v); // "none" (null) is a value, not "unset"
    const own: Paint = {
      fill: or(parseColor(attr(tag, 'fill'), current ?? undefined), top.fill),
      stroke: or(parseColor(attr(tag, 'stroke'), current ?? undefined), top.stroke),
      sw: parseFloat(attr(tag, 'stroke-width') ?? '') || top.sw,
      op: top.op * parseFloat(attr(tag, 'opacity') ?? '1') * parseFloat(attr(tag, 'fill-opacity') ?? '1'),
      rule: attr(tag, 'fill-rule') ?? top.rule,
      cap: attr(tag, 'stroke-linecap') ?? top.cap,
      join: attr(tag, 'stroke-linejoin') ?? top.join,
    };
    const fillFix = (p: Paint) => (p.fill === undefined ? ([0, 0, 0, 1] as RGBA) : p.fill); // SVG's default fill is black
    if (name.toLowerCase() === 'g') {
      if (close) stack.length > 1 && stack.pop();
      else if (!selfClose) stack.push(own);
      continue;
    }
    if (close) continue;
    const n = (k: string) => parseFloat(attr(tag, k) ?? '0') || 0;
    let d = '';
    switch (name.toLowerCase()) {
      case 'path':
        d = attr(tag, 'd') ?? '';
        break;
      case 'rect': {
        const x = n('x'), y = n('y'), rw = n('width'), rh = n('height');
        let rx = parseFloat(attr(tag, 'rx') ?? attr(tag, 'ry') ?? '0') || 0;
        rx = Math.min(rx, rw / 2, rh / 2);
        d = rx
          ? `M${x + rx} ${y}H${x + rw - rx}A${rx} ${rx} 0 0 1 ${x + rw} ${y + rx}V${y + rh - rx}A${rx} ${rx} 0 0 1 ${x + rw - rx} ${y + rh}H${x + rx}A${rx} ${rx} 0 0 1 ${x} ${y + rh - rx}V${y + rx}A${rx} ${rx} 0 0 1 ${x + rx} ${y}Z`
          : `M${x} ${y}H${x + rw}V${y + rh}H${x}Z`;
        break;
      }
      case 'circle':
      case 'ellipse': {
        const cx = n('cx'), cy = n('cy');
        const rx = name.toLowerCase() === 'circle' ? n('r') : n('rx'), ry = name.toLowerCase() === 'circle' ? n('r') : n('ry');
        d = `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
        break;
      }
      case 'line':
        d = `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
        break;
      case 'polyline':
      case 'polygon': {
        const pts = (attr(tag, 'points') ?? '').match(NUM)?.map(Number) ?? [];
        if (pts.length >= 4) d = `M${pts[0]} ${pts[1]}` + pts.slice(2).reduce((s, v, i) => s + (i % 2 ? ` ${v}` : `L${v}`), '') + (name.toLowerCase() === 'polygon' ? 'Z' : '');
        break;
      }
    }
    const paths = d ? pathToBez(d) : [];
    if (!paths.length) continue;
    const fill = name.toLowerCase() === 'line' || name.toLowerCase() === 'polyline' ? (own.fill ?? null) : fillFix(own);
    const stroke = own.stroke && own.stroke[3] > 0 ? { c: own.stroke, w: own.sw ?? 1, cap: own.cap === 'round' ? 2 : own.cap === 'square' ? 3 : 1, join: own.join === 'round' ? 2 : own.join === 'bevel' ? 3 : 1 } : null;
    if (!(fill && fill[3] > 0) && !stroke) continue;
    shapes.push({ paths, fill: fill && fill[3] > 0 ? fill : null, stroke, evenOdd: own.rule === 'evenodd', opacity: Math.max(0, Math.min(1, own.op)) });
  }
  return shapes.length ? { viewBox, shapes } : null;
}

// ---------- Lottie building ----------

const FPS = 30;
const col = (c: RGBA) => [c[0] / 255, c[1] / 255, c[2] / 255, 1];
const still = (k: unknown) => ({ a: 0, k });
const EASE_OUT = { i: { x: [0.2], y: [1] }, o: { x: [0.3], y: [0] } };
/** Keyframes from (frame, value) pairs with an ease-out between each. */
function keys(pairs: Array<[number, number[]]>) {
  return { a: 1, k: pairs.map(([t, s], n) => (n < pairs.length - 1 ? { t, s, ...EASE_OUT } : { t, s })) };
}

function transform(cx: number, cy: number, enter: number | null, opacity: number, move: number, grow: boolean) {
  const o = Math.round(opacity * 100);
  if (enter === null) return { o: still(o), r: still(0), p: still([cx, cy, 0]), a: still([cx, cy, 0]), s: still([100, 100, 100]) };
  const end = enter + 14;
  return {
    o: keys([[enter, [0]], [end, [o]]]),
    r: still(0),
    p: keys([[enter, [cx, cy + move, 0]], [end + 4, [cx, cy, 0]]]),
    a: still([cx, cy, 0]),
    s: grow ? keys([[enter, [86, 86, 100]], [end + 6, [100, 100, 100]]]) : still([100, 100, 100]),
  };
}

const groupTr = (p: V2 = [0, 0], a: V2 = [0, 0], s: V2 = [100, 100], o = 100) => ({ ty: 'tr', p: still(p), a: still(a), s: still(s), r: still(0), o: still(o), sk: still(0), sa: still(0) });

function shapeItems(v: VShape): Record<string, unknown>[] {
  const it: Record<string, unknown>[] = v.paths.map((b, n) => ({ ty: 'sh', nm: `Path ${n + 1}`, ks: still({ c: b.c, v: b.v, i: b.i, o: b.o }) }));
  if (v.fill) it.push({ ty: 'fl', nm: 'Fill', c: still(col(v.fill)), o: still(Math.round(v.fill[3] * 100)), r: v.evenOdd ? 2 : 1 });
  if (v.stroke) it.push({ ty: 'st', nm: 'Stroke', c: still(col(v.stroke.c)), o: still(Math.round(v.stroke.c[3] * 100)), w: still(v.stroke.w), lc: v.stroke.cap, lj: v.stroke.join, ml: 4 });
  it.push(groupTr([0, 0], [0, 0], [100, 100], Math.round(v.opacity * 100)));
  return it;
}

type TextOp = Extract<Op, { k: 't' }>;
/** The box a text op's picture covers: rows hang from the first baseline, aligned on the op's anchor. */
export function textBox(op: TextOp): { x: number; y: number; w: number; h: number } {
  const pad = Math.ceil(op.sz * 0.15) + 2;
  const left = op.al === 'center' ? op.x - op.w / 2 : op.al === 'right' ? op.x - op.w : op.x;
  return { x: left - pad, y: op.b - op.sz * 1.05, w: op.w + pad * 2, h: (op.rows.length - 1) * op.lh + op.sz * 1.4 };
}

export interface Raster {
  /** base64 PNG of the op, drawn at 2x */
  png: string;
}

/**
 * The page as a Lottie animation. `rasters` holds a PNG for each op index that has to be a picture (text, and
 * vectors svgVectors() can't read); ops with neither are skipped.
 */
export function pageToLottie(page: FlatPage, rasters: Map<number, Raster>, opts: { name?: string; seconds?: number } = {}): Lottie {
  const W = Math.round(page.w), H = Math.round(page.h);
  const total = Math.round((opts.seconds ?? 3) * FPS);
  const assets: Lottie['assets'] = [];
  const out: Record<string, unknown>[] = [];
  let order = 0;
  const big = (op: Op) => 'w' in op && op.w * (('h' in op ? op.h : 0) || 0) > W * H * 0.8;
  page.ops.forEach((op, idx) => {
    const isBg = big(op) && op.k !== 't';
    const enter = isBg ? null : Math.min(6 + order++ * 4, Math.max(6, total - 30));
    const base = { ddd: 0, ind: idx + 1, sr: 1, ao: 0, ip: 0, op: total, st: 0, bm: 0 };
    if (op.k === 'r') {
      const cx = op.x + op.w / 2, cy = op.y + op.h / 2;
      const it: Record<string, unknown>[] = [{ ty: 'rc', nm: 'Box', p: still([cx, cy]), s: still([op.w, op.h]), r: still(Math.max(...op.r, 0)) }];
      if (op.f) it.push({ ty: 'fl', nm: 'Fill', c: still(col(op.f)), o: still(Math.round(op.f[3] * 100)), r: 1 });
      if (op.st) it.push({ ty: 'st', nm: 'Stroke', c: still(col(op.st.c)), o: still(Math.round(op.st.c[3] * 100)), w: still(op.st.w), lc: 1, lj: 1, ml: 4 });
      it.push(groupTr());
      out.push({ ...base, ty: 4, nm: op.n, ks: transform(cx, cy, enter, op.o, 0, !isBg), shapes: [{ ty: 'gr', nm: op.n, it }] });
      return;
    }
    if (op.k === 'v') {
      const vec = svgVectors(op.d);
      if (vec) {
        const [vx, vy, vw, vh] = vec.viewBox;
        const s = Math.min(op.w / vw, op.h / vh);
        const ox = op.x + (op.w - vw * s) / 2, oy = op.y + (op.h - vh * s) / 2;
        const cx = op.x + op.w / 2, cy = op.y + op.h / 2;
        const groups = vec.shapes.map((v, n) => ({ ty: 'gr', nm: `Shape ${n + 1}`, it: shapeItems(v) }));
        out.push({ ...base, ty: 4, nm: op.n, ks: transform(cx, cy, enter, op.o, 0, true), shapes: [{ ty: 'gr', nm: op.n, it: [...groups, groupTr([ox, oy], [vx, vy], [s * 100, s * 100])] }] });
        return;
      }
    }
    // Pictures: photos, text and complex vectors.
    const png = op.k === 'i' ? (op.e === 'png' ? `data:image/png;base64,${op.d}` : `data:image/jpeg;base64,${op.d}`) : rasters.get(idx) ? `data:image/png;base64,${rasters.get(idx)!.png}` : null;
    if (!png) return;
    const box = op.k === 't' ? textBox(op) : { x: op.x, y: op.y, w: op.w, h: op.h };
    const id = `img_${assets.length}`;
    assets.push({ id, w: Math.max(1, Math.round(box.w)), h: Math.max(1, Math.round(box.h)), u: '', p: png, e: 1 });
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const ks = transform(cx, cy, enter, op.o, op.k === 't' ? 18 : 0, op.k !== 't');
    // An image layer draws from its own top-left: anchor at its centre, placed at the box centre.
    (ks as Record<string, unknown>).a = still([box.w / 2, box.h / 2, 0]);
    out.push({ ...base, ty: 2, nm: op.k === 't' ? op.rows.join(' ').slice(0, 60) : op.n, refId: id, ks });
  });
  return { v: '5.12.0', fr: FPS, ip: 0, op: total, w: W, h: H, nm: opts.name ?? page.name, ddd: 0, assets, layers: out.reverse() };
}

/** A standalone icon or mark (just an SVG) as a Lottie that draws itself in. Null when the SVG is too complex. */
export function svgToLottie(svg: string, size = 512, seconds = 2): Lottie | null {
  const vec = svgVectors(svg);
  if (!vec) return null;
  const page: FlatPage = { name: 'Icon', w: size, h: size, bg: [0, 0, 0, 0], sections: [], ops: [{ k: 'v', s: 0, n: 'Icon', x: size * 0.1, y: size * 0.1, w: size * 0.8, h: size * 0.8, o: 1, d: svg }] };
  const l = pageToLottie(page, new Map(), { name: 'Icon', seconds });
  // Strokes draw on with a trim path; fills grow in.
  for (const layer of l.layers) {
    const g = (layer.shapes as Array<{ it: Array<Record<string, unknown>> }>)[0];
    const hasStroke = JSON.stringify(g).includes('"ty":"st"');
    if (hasStroke) g.it.splice(g.it.length - 1, 0, { ty: 'tm', nm: 'Draw', s: still(0), e: keys([[4, [0]], [Math.round(seconds * FPS * 0.6), [100]]]), o: still(0), m: 1 });
  }
  return l;
}

/** dotLottie (v2): the animation zipped with its manifest. Returns the files; the caller zips them. */
export function dotLottieFiles(anim: Lottie, id = 'main'): Record<string, string> {
  const safe = id.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'main';
  return {
    'manifest.json': JSON.stringify({ version: '2', generator: 'DI Studio', animations: [{ id: safe }] }),
    [`a/${safe}.json`]: JSON.stringify(anim),
  };
}
