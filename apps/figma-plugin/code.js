// DI Studio Import: turns a DI Studio layer export into native Figma frames, text and vectors.
figma.showUI(__html__, { width: 340, height: 330 });

function parseColor(c) {
  const m = c && c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return { color: { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255 }, opacity: p.length > 3 ? p[3] : 1 };
}
function solid(c) {
  const v = parseColor(c);
  return v && v.opacity > 0 ? [{ type: 'SOLID', color: v.color, opacity: v.opacity }] : [];
}
const loaded = new Set();
async function font(family, weight, italic) {
  const styles = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
  const base = styles[Math.round((weight || 400) / 100) * 100] || 'Regular';
  const tries = [
    { family, style: italic ? (base === 'Regular' ? 'Italic' : base + ' Italic') : base },
    { family, style: 'Regular' },
    { family: 'Inter', style: base },
    { family: 'Inter', style: 'Regular' },
  ];
  for (const f of tries) {
    const key = f.family + '/' + f.style;
    if (loaded.has(key)) return f;
    try { await figma.loadFontAsync(f); loaded.add(key); return f; } catch (e) { /* try the next */ }
  }
  return { family: 'Inter', style: 'Regular' };
}

async function build(node, parent, ox, oy) {
  if (node.type === 'text') {
    const t = figma.createText();
    t.fontName = await font(node.font, node.weight, node.italic);
    t.characters = node.transform === 'uppercase' ? node.text.toUpperCase() : node.text;
    t.fontSize = Math.max(1, node.size || 16);
    if (node.lh) t.lineHeight = { value: node.lh, unit: 'PIXELS' };
    if (node.ls) t.letterSpacing = { value: node.ls, unit: 'PIXELS' };
    t.fills = solid(node.color);
    t.textAlignHorizontal = node.align === 'center' ? 'CENTER' : node.align === 'right' || node.align === 'end' ? 'RIGHT' : 'LEFT';
    t.x = node.x - ox; t.y = node.y - oy;
    t.textAutoResize = 'HEIGHT';
    t.resize(Math.max(1, node.w + 2), Math.max(1, node.h));
    parent.appendChild(t);
    return;
  }
  if (node.type === 'svg' && node.svg) {
    try {
      const v = figma.createNodeFromSvg(node.svg);
      v.name = 'Vector'; v.x = node.x - ox; v.y = node.y - oy;
      if (node.w && node.h) v.resize(Math.max(1, node.w), Math.max(1, node.h));
      parent.appendChild(v);
    } catch (e) { /* unsupported SVG: skip */ }
    return;
  }
  const f = figma.createFrame();
  f.name = node.name || 'Frame';
  f.x = node.x - ox; f.y = node.y - oy;
  f.resize(Math.max(1, node.w), Math.max(1, node.h));
  f.fills = node.type === 'image' ? [{ type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.9 } }] : solid(node.fill);
  f.clipsContent = !!node.clip;
  const r = parseFloat(node.radius || '0');
  if (r) f.cornerRadius = Math.min(r, node.w / 2, node.h / 2);
  if (node.stroke) { f.strokes = solid(node.stroke.c); f.strokeWeight = node.stroke.w; }
  if (node.opacity !== undefined && node.opacity < 1) f.opacity = node.opacity;
  parent.appendChild(f);
  for (const c of node.children || []) await build(c, f, node.x, node.y);
}

figma.ui.onmessage = async (m) => {
  if (m.type !== 'import') return;
  const d = m.data;
  const page = figma.currentPage;
  const root = figma.createFrame();
  root.name = d.name || 'DI Studio design';
  root.resize(d.width, d.height);
  root.x = figma.viewport.center.x - d.width / 2;
  root.y = figma.viewport.center.y - d.height / 2;
  page.appendChild(root);
  try {
    root.fills = solid(d.root.fill);
    for (const c of d.root.children || []) await build(c, root, d.root.x, d.root.y);
    figma.viewport.scrollAndZoomIntoView([root]);
    figma.ui.postMessage({ text: 'Done: ' + root.findAll().length + ' layers created.' });
  } catch (e) {
    figma.ui.postMessage({ text: 'Stopped: ' + e.message });
  }
};
