// DI Studio Import: turns a DI Studio export (.di-figma.json, version 2) into native Figma layers:
// frames named after page sections, real text with the browser's exact line breaks, photos and gradients as image
// fills, per-side borders, drop shadows, clipping and vector icons. Several slides land side by side.
figma.showUI(__html__, { width: 340, height: 360 });

const solid = (c) => (c && c[3] > 0.003 ? [{ type: 'SOLID', color: { r: c[0] / 255, g: c[1] / 255, b: c[2] / 255 }, opacity: c[3] }] : []);

// Fonts: match the design's family and weight against what this Figma can use; fall back to Inter.
const WEIGHTS = { 100: ['thin', 'hairline'], 200: ['extralight', 'ultralight'], 300: ['light'], 400: ['regular', 'book', 'normal', 'roman'], 500: ['medium'], 600: ['semibold', 'demibold'], 700: ['bold'], 800: ['extrabold', 'ultrabold', 'heavy'], 900: ['black', 'heavy'] };
let families = null;
const missing = new Set();
const loaded = new Map();
async function fontFor(family, weight, italic) {
  if (!families) {
    families = new Map();
    for (const f of await figma.listAvailableFontsAsync()) {
      const k = f.fontName.family.toLowerCase();
      if (!families.has(k)) families.set(k, []);
      families.get(k).push(f.fontName);
    }
  }
  const key = `${family}|${weight}|${italic}`;
  if (loaded.has(key)) return loaded.get(key);
  let list = families.get(String(family).toLowerCase());
  if (!list) { missing.add(family); list = families.get('inter') || [{ family: 'Inter', style: 'Regular' }]; }
  const w = Math.min(900, Math.max(100, Math.round((weight || 400) / 100) * 100));
  const order = [w];
  for (let d = 100; d <= 800; d += 100) { if (w >= 500 && w + d <= 900) order.push(w + d); if (w - d >= 100) order.push(w - d); if (w < 500 && w + d <= 900) order.push(w + d); }
  let pick = null;
  for (const pass of [0, 1]) {
    for (const ow of order) {
      for (const f of list) {
        const st = f.style.toLowerCase().replace(/[\s\-_]/g, '');
        const ital = /italic|oblique/.test(st);
        if (pass === 0 ? ital !== !!italic : ital) continue;
        if (WEIGHTS[ow].includes(st.replace(/italic|oblique/, '') || 'regular')) { pick = f; break; }
      }
      if (pick) break;
    }
    if (pick) break;
  }
  pick = pick || list[0];
  try { await figma.loadFontAsync(pick); } catch (e) { pick = { family: 'Inter', style: 'Regular' }; await figma.loadFontAsync(pick); }
  loaded.set(key, pick);
  return pick;
}

const images = new Map();
function imageFill(url) {
  const m = /^data:image\/[a-z+]+;base64,(.+)$/.exec(url || '');
  if (!m) return null;
  if (!images.has(url)) images.set(url, figma.createImage(figma.base64Decode(m[1])).hash);
  return [{ type: 'IMAGE', imageHash: images.get(url), scaleMode: 'FILL' }];
}

function radius(node, r) {
  if (!r) return;
  if (r[0] === r[1] && r[1] === r[2] && r[2] === r[3]) { node.cornerRadius = r[0]; return; }
  node.topLeftRadius = r[0]; node.topRightRadius = r[1]; node.bottomRightRadius = r[2]; node.bottomLeftRadius = r[3];
}
function borders(f, b) {
  if (!b) return;
  const sides = ['t', 'r', 'b', 'l'].map((k) => b[k]);
  const first = sides.find(Boolean);
  f.strokes = solid(first.c);
  f.strokeAlign = 'INSIDE';
  if (sides.every((s) => s && s.w === first.w)) { f.strokeWeight = first.w; return; }
  f.strokeTopWeight = b.t ? b.t.w : 0; f.strokeRightWeight = b.r ? b.r.w : 0; f.strokeBottomWeight = b.b ? b.b.w : 0; f.strokeLeftWeight = b.l ? b.l.w : 0;
}
function effects(f, shadows) {
  if (!shadows || !shadows.length) return;
  f.effects = shadows.map((s) => ({ type: s.inset ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { r: s.c[0] / 255, g: s.c[1] / 255, b: s.c[2] / 255, a: s.c[3] }, offset: { x: s.x, y: s.y }, radius: s.blur, spread: s.spread, visible: true, blendMode: 'NORMAL' }));
}

// Rows that share an alignment edge and sit one line apart become one text layer; inline runs get their own.
function blocks(t) {
  const rows = t.rows || [];
  const align = t.align === 'center' ? 'center' : t.align === 'right' ? 'right' : 'left';
  const edge = (r) => (align === 'center' ? r.x + r.w / 2 : align === 'right' ? r.x + r.w : r.x);
  const out = [];
  for (const r of rows) {
    const cur = out[out.length - 1];
    const prev = cur && cur.rows[cur.rows.length - 1];
    if (cur && Math.abs(edge(r) - cur.ax) < 2 && Math.abs(r.b - prev.b - t.lh) < 1.5) cur.rows.push(r);
    else out.push({ rows: [r], ax: edge(r), align: rows.length > 1 ? align : 'left' });
  }
  for (const b of out) if (b.rows.length === 1) { b.align = 'left'; b.ax = b.rows[0].x; }
  return out;
}

let count = 0;
async function text(node, parent, ox, oy) {
  const font = await fontFor(node.font, node.weight, node.italic);
  for (const b of blocks(node)) {
    const t = figma.createText();
    t.fontName = font;
    t.characters = b.rows.map((r) => r.t).join('\n');
    t.fontSize = Math.max(1, node.size || 16);
    t.lineHeight = { value: node.lh, unit: 'PIXELS' };
    if (node.ls) t.letterSpacing = { value: node.ls, unit: 'PIXELS' };
    if (node.deco === 'underline') t.textDecoration = 'UNDERLINE';
    if (node.deco === 'strike') t.textDecoration = 'STRIKETHROUGH';
    t.fills = solid(node.color);
    t.textAlignHorizontal = b.align === 'center' ? 'CENTER' : b.align === 'right' ? 'RIGHT' : 'LEFT';
    t.textAutoResize = 'WIDTH_AND_HEIGHT';
    t.name = b.rows[0].t.slice(0, 40);
    parent.appendChild(t);
    const x = b.align === 'center' ? b.ax - t.width / 2 : b.align === 'right' ? b.ax - t.width : b.ax;
    t.x = x - ox;
    t.y = b.rows[0].y - oy;
    count++;
  }
}

async function build(node, parent, ox, oy) {
  if (node.type === 'text') return text(node, parent, ox, oy);
  if (node.type === 'svg') {
    try {
      const v = figma.createNodeFromSvg(node.svg);
      v.name = node.name || 'Icon';
      parent.appendChild(v);
      v.x = node.x - ox; v.y = node.y - oy;
      if (node.w && node.h) v.resize(Math.max(0.01, node.w), Math.max(0.01, node.h));
      if (node.opacity < 1) v.opacity = node.opacity;
      count++;
    } catch (e) { /* unsupported SVG */ }
    return;
  }
  if (node.type === 'image') {
    const r = figma.createRectangle();
    r.name = node.alt || node.name || 'Image';
    r.resize(Math.max(0.01, node.w), Math.max(0.01, node.h));
    r.fills = imageFill(node.src) || [{ type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.9 } }];
    radius(r, node.baked ? null : node.radius);
    if (node.opacity < 1) r.opacity = node.opacity;
    parent.appendChild(r);
    r.x = node.x - ox; r.y = node.y - oy;
    count++;
    return;
  }
  const f = figma.createFrame();
  f.name = node.section || node.name || 'Frame';
  f.resize(Math.max(0.01, node.w), Math.max(0.01, node.h));
  f.fills = node.paint ? imageFill(node.paint) || solid(node.fill) : solid(node.fill);
  f.clipsContent = !!node.clip;
  radius(f, node.radius);
  if (!node.paint) borders(f, node.border);
  effects(f, node.shadows);
  if (node.opacity !== undefined && node.opacity < 1) f.opacity = node.opacity;
  parent.appendChild(f);
  f.x = node.x - ox; f.y = node.y - oy;
  count++;
  for (const c of node.children || []) await build(c, f, node.x, node.y);
}

figma.ui.onmessage = async (m) => {
  if (m.type !== 'import') return;
  const d = m.data;
  const made = [];
  let x = Math.round(figma.viewport.center.x - d.pages[0].width / 2);
  const y = Math.round(figma.viewport.center.y - d.pages[0].height / 2);
  count = 0;
  try {
    for (const p of d.pages) {
      const root = figma.createFrame();
      root.name = d.pages.length > 1 ? `${d.name} / ${p.name}` : d.name || 'DI Studio design';
      root.resize(p.width, p.height);
      root.x = x; root.y = y;
      root.fills = solid(p.fill);
      root.clipsContent = true;
      figma.currentPage.appendChild(root);
      for (const c of p.root.children || []) await build(c, root, p.root.x, p.root.y);
      made.push(root);
      x += p.width + 120;
    }
    figma.currentPage.selection = made;
    figma.viewport.scrollAndZoomIntoView(made);
    const miss = [...missing];
    figma.ui.postMessage({ text: `Done: ${count} layers.` + (miss.length ? ` Not available here, so Inter was used: ${miss.join(', ')}.` : '') });
  } catch (e) {
    figma.ui.postMessage({ text: 'Stopped: ' + e.message });
  }
};
