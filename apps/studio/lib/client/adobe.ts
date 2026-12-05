/**
 * Photoshop and Illustrator scripts (ExtendScript .jsx) that rebuild a DI design as native, editable layers:
 * shape layers with real corner radii, strokes and drop shadows, point text in the design's fonts with the exact
 * line breaks, embedded photos and vector icons, one group per page section. Run with File > Scripts > Browse…
 *
 * ExtendScript is ES3: no JSON object, no let/const, no arrow functions, no Array.prototype.map/forEach. The data
 * travels as an ASCII-only object literal so the file reads the same in any encoding.
 */
import { flatten, type FlatPage, type LayerDoc } from './layers';

function literal(v: unknown): string {
  return JSON.stringify(v).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

/** Runtime shared by both apps: base64, temp files, font matching. */
const COMMON = String.raw`
function DI_b64(s) {
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', m = {}, i, buf = 0, bits = 0, c, part = [], out = [];
  for (i = 0; i < 64; i++) m[A.charAt(i)] = i;
  for (i = 0; i < s.length; i++) {
    c = m[s.charAt(i)];
    if (c === undefined) continue;
    buf = (buf << 6) | c; bits += 6;
    if (bits >= 8) { bits -= 8; part.push(String.fromCharCode((buf >> bits) & 255)); buf = buf & ((1 << bits) - 1); }
    if (part.length >= 4096) { out.push(part.join('')); part = []; }
  }
  out.push(part.join(''));
  return out.join('');
}
var DI_n = 0;
function DI_temp(ext, data, binary) {
  var f = new File(Folder.temp.fsName + '/di_' + (new Date().getTime()) + '_' + (DI_n++) + '.' + ext);
  f.encoding = binary ? 'BINARY' : 'UTF-8';
  f.open('w'); f.write(data); f.close();
  return f;
}
var DI_W = { 100: ['thin', 'hairline'], 200: ['extralight', 'ultralight'], 300: ['light'], 400: ['regular', 'book', 'normal', 'roman', ''], 500: ['medium'], 600: ['semibold', 'demibold', 'demi'], 700: ['bold'], 800: ['extrabold', 'ultrabold', 'heavy'], 900: ['black', 'heavy', 'ultrablack'] };
var DI_missing = {}, DI_fontCache = {}, DI_fallback = {};
// When the design's font is missing, stretch or squeeze the fallback to the original line width so the layout holds.
function DI_fit(op, measured) {
  if (!DI_fallback[op.f] || !(measured > 0) || !(op.w > 0)) return 0;
  var k = op.w / measured * 100;
  return Math.abs(k - 100) < 2 ? 0 : Math.max(50, Math.min(160, Math.round(k)));
}
function DI_pick(index, fam, wt, it) {
  var key = fam + '|' + wt + '|' + it;
  if (DI_fontCache[key] !== undefined) return DI_fontCache[key];
  var list = index[String(fam).toLowerCase()];
  if (!list) { DI_missing[fam] = 1; DI_fallback[fam] = 1; list = index['arial'] || index['helvetica'] || index['helvetica neue'] || index['myriad pro'] || null; }
  if (!list) { DI_fontCache[key] = null; return null; }
  var w = Math.round(wt / 100) * 100; if (w < 100) w = 100; if (w > 900) w = 900;
  var order = [w], d, i, j, q;
  for (d = 100; d <= 800; d += 100) { if (w >= 500 && w + d <= 900) order.push(w + d); if (w - d >= 100) order.push(w - d); if (w < 500 && w + d <= 900) order.push(w + d); }
  for (var pass = 0; pass < 2; pass++) {
    for (i = 0; i < order.length; i++) {
      var names = DI_W[order[i]];
      for (j = 0; j < list.length; j++) {
        var st = list[j].s.toLowerCase().replace(/[\s\-_]/g, '');
        var ital = /italic|oblique/.test(st);
        if (pass === 0 && ital !== !!it) continue;
        if (pass === 1 && ital) continue;
        var base = st.replace(/italic|oblique/, '');
        for (q = 0; q < names.length; q++) if (base === names[q]) { DI_fontCache[key] = list[j].p; return list[j].p; }
      }
    }
  }
  DI_fontCache[key] = list[0].p;
  return list[0].p;
}
function DI_report(made, failed) {
  var miss = [], k;
  for (k in DI_missing) if (DI_missing.hasOwnProperty(k)) miss.push(k);
  var msg = 'DI Studio: ' + made + ' layers created' + (failed ? ', ' + failed + ' skipped' : '') + '.';
  if (miss.length) msg += '\n\nThese fonts are not installed, so a fallback was used and fitted to the original line widths:\n  ' + miss.join('\n  ') + '\n\nInstall them (free at fonts.google.com) and run the script again for an exact match.';
  alert(msg);
}
`;

const PHOTOSHOP = String.raw`
function DI_ps() {
  var c2i = charIDToTypeID, s2i = stringIDToTypeID;
  var made = 0, failed = 0, i, p;
  var index = null;
  function fonts() {
    if (index) return index;
    index = {};
    var all = app.fonts, n = all.length;
    for (var k = 0; k < n; k++) {
      var f = all[k], fam = String(f.family).toLowerCase();
      if (!index[fam]) index[fam] = [];
      index[fam].push({ s: String(f.style), p: String(f.postScriptName) });
    }
    return index;
  }
  function colDesc(c) { var d = new ActionDescriptor(); d.putDouble(c2i('Rd  '), c[0]); d.putDouble(c2i('Grn '), c[1]); d.putDouble(c2i('Bl  '), c[2]); return d; }
  function solid(c) { var x = new SolidColor(); x.rgb.red = c[0]; x.rgb.green = c[1]; x.rgb.blue = c[2]; return x; }
  function px(v) { return new UnitValue(v, 'px'); }
  function shapeLayer(op) {
    try { return makeShape(op, true); } catch (e) { return makeShape(op, false); }
  }
  function makeShape(op, corners) {
    var d = new ActionDescriptor(), ref = new ActionReference();
    ref.putClass(s2i('contentLayer'));
    d.putReference(c2i('null'), ref);
    var l = new ActionDescriptor(), sc = new ActionDescriptor();
    sc.putObject(c2i('Clr '), c2i('RGBC'), colDesc(op.f || [255, 255, 255, 1]));
    l.putObject(c2i('Type'), s2i('solidColorLayer'), sc);
    var r = new ActionDescriptor(), rad = op.r;
    r.putInteger(s2i('unitValueQuadVersion'), 1);
    r.putUnitDouble(c2i('Top '), c2i('#Pxl'), op.y);
    r.putUnitDouble(c2i('Left'), c2i('#Pxl'), op.x);
    r.putUnitDouble(c2i('Btom'), c2i('#Pxl'), op.y + op.h);
    r.putUnitDouble(c2i('Rght'), c2i('#Pxl'), op.x + op.w);
    if (!corners) { if (rad[0]) r.putUnitDouble(c2i('Rds '), c2i('#Pxl'), rad[0]); }
    else if (rad[0] || rad[1] || rad[2] || rad[3]) {
      r.putUnitDouble(s2i('topLeft'), c2i('#Pxl'), rad[0]);
      r.putUnitDouble(s2i('topRight'), c2i('#Pxl'), rad[1]);
      r.putUnitDouble(s2i('bottomRight'), c2i('#Pxl'), rad[2]);
      r.putUnitDouble(s2i('bottomLeft'), c2i('#Pxl'), rad[3]);
    }
    l.putObject(c2i('Shp '), c2i('Rctn'), r);
    d.putObject(c2i('Usng'), s2i('contentLayer'), l);
    executeAction(c2i('Mk  '), d, DialogModes.NO);
    var L = app.activeDocument.activeLayer;
    if (!op.f) L.fillOpacity = 0; else if (op.f[3] < 1) L.fillOpacity = Math.round(op.f[3] * 100);
    if (op.st || op.sh) effects(op);
    return L;
  }
  function effects(op) {
    var d = new ActionDescriptor(), ref = new ActionReference();
    ref.putProperty(c2i('Prpr'), c2i('Lefx'));
    ref.putEnumerated(c2i('Lyr '), c2i('Ordn'), c2i('Trgt'));
    d.putReference(c2i('null'), ref);
    var fx = new ActionDescriptor();
    fx.putUnitDouble(c2i('Scl '), c2i('#Prc'), 100);
    if (op.st) {
      var st = new ActionDescriptor();
      st.putBoolean(c2i('enab'), true);
      st.putEnumerated(c2i('Styl'), c2i('FStl'), c2i('InsF'));
      st.putEnumerated(c2i('PntT'), c2i('FrFl'), c2i('SClr'));
      st.putEnumerated(c2i('Md  '), c2i('BlnM'), c2i('Nrml'));
      st.putUnitDouble(c2i('Opct'), c2i('#Prc'), op.st.c[3] * 100);
      st.putUnitDouble(c2i('Sz  '), c2i('#Pxl'), Math.max(1, op.st.w));
      st.putObject(c2i('Clr '), c2i('RGBC'), colDesc(op.st.c));
      fx.putObject(c2i('FrFX'), c2i('FrFX'), st);
    }
    if (op.sh) {
      var s = op.sh, ds = new ActionDescriptor();
      ds.putBoolean(c2i('enab'), true);
      ds.putEnumerated(c2i('Md  '), c2i('BlnM'), c2i('Mltp'));
      ds.putObject(c2i('Clr '), c2i('RGBC'), colDesc(s.c));
      ds.putUnitDouble(c2i('Opct'), c2i('#Prc'), Math.min(100, s.c[3] * 100));
      ds.putBoolean(c2i('uglg'), false);
      ds.putUnitDouble(c2i('lagl'), c2i('#Ang'), Math.round(Math.atan2(s.y, -s.x) * 180 / Math.PI));
      ds.putUnitDouble(c2i('Dstn'), c2i('#Pxl'), Math.sqrt(s.x * s.x + s.y * s.y));
      ds.putUnitDouble(c2i('Ckmt'), c2i('#Prc'), s.spread > 0 && s.blur > 0 ? Math.min(100, Math.round(s.spread / s.blur * 100)) : 0);
      ds.putUnitDouble(c2i('blur'), c2i('#Pxl'), Math.min(250, s.blur));
      fx.putObject(c2i('DrSh'), c2i('DrSh'), ds);
    }
    d.putObject(c2i('T   '), c2i('Lefx'), fx);
    executeAction(c2i('setd'), d, DialogModes.NO);
  }
  function textLayer(doc, op) {
    var L = doc.artLayers.add();
    L.kind = LayerKind.TEXT;
    var t = L.textItem;
    t.contents = op.rows.join('\r');
    var ps = DI_pick(fonts(), op.f, op.wt, op.it);
    if (ps) t.font = ps;
    t.size = px(op.sz);
    t.color = solid(op.c);
    t.useAutoLeading = false;
    t.leading = px(op.lh);
    if (op.ls) t.tracking = Math.round(op.ls / op.sz * 1000);
    if (op.u) t.underline = UnderlineType.UNDERLINELEFT;
    t.justification = op.al === 'center' ? Justification.CENTER : op.al === 'right' ? Justification.RIGHT : Justification.LEFT;
    t.position = [px(op.x), px(op.b)];
    if (op.c[3] < 1) L.opacity = Math.round(op.c[3] * op.o * 100);
    if (DI_fallback[op.f]) {
      var bb = L.bounds, k = DI_fit(op, bb[2].as('px') - bb[0].as('px'));
      if (k) t.horizontalScale = k;
    }
    return L;
  }
  function placeFile(doc, f, op, exact) {
    var d = new ActionDescriptor();
    d.putPath(c2i('null'), f);
    d.putEnumerated(c2i('FTcs'), c2i('QCSt'), c2i('Qcsa'));
    executeAction(c2i('Plc '), d, DialogModes.NO);
    var L = doc.activeLayer, b = L.bounds;
    var x0 = b[0].as('px'), y0 = b[1].as('px'), w = b[2].as('px') - x0, h = b[3].as('px') - y0;
    if (exact) {
      // Vector icons keep their own box: centre them on the target box instead of trusting ink bounds.
      L.translate(px(op.x + op.w / 2 - (x0 + w / 2)), px(op.y + op.h / 2 - (y0 + h / 2)));
    } else {
      if (w > 0 && h > 0 && (Math.abs(w - op.w) > 0.5 || Math.abs(h - op.h) > 0.5)) L.resize(op.w / w * 100, op.h / h * 100, AnchorPosition.TOPLEFT);
      b = L.bounds;
      L.translate(px(op.x - b[0].as('px')), px(op.y - b[1].as('px')));
    }
    try { f.remove(); } catch (e) { }
    return L;
  }
  var prevR = app.preferences.rulerUnits, prevT = app.preferences.typeUnits, prevD = app.displayDialogs;
  app.preferences.rulerUnits = Units.PIXELS;
  app.preferences.typeUnits = TypeUnits.PIXELS;
  app.displayDialogs = DialogModes.NO;
  try {
    for (p = 0; p < DI.pages.length; p++) {
      var page = DI.pages[p];
      var doc = app.documents.add(px(page.w), px(page.h), 72, (DI.name + (DI.pages.length > 1 ? ' ' + page.name : '')).substring(0, 60), NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
      var empty = doc.layers[0];
      var bg = shapeLayer({ x: 0, y: 0, w: page.w, h: page.h, r: [0, 0, 0, 0], f: page.bg, st: null, sh: null });
      bg.name = 'Background';
      try { if (empty !== bg) empty.remove(); } catch (e0) { }
      var sets = {};
      for (i = 0; i < page.ops.length; i++) {
        var op = page.ops[i], L = null;
        try {
          if (op.k === 'r') L = shapeLayer(op);
          else if (op.k === 't') L = textLayer(doc, op);
          else if (op.k === 'i') L = placeFile(doc, DI_temp(op.e, DI_b64(op.d), true), op, false);
          else if (op.k === 'v') L = placeFile(doc, DI_temp('svg', op.d, false), op, true);
          if (!L) continue;
          L.name = op.n;
          if (op.o < 1 && op.k !== 't') L.opacity = Math.round(op.o * 100);
          else if (op.k === 't' && op.c[3] >= 1 && op.o < 1) L.opacity = Math.round(op.o * 100);
          if (op.s >= 0) {
            var g = sets[op.s];
            if (!g) { g = doc.layerSets.add(); g.name = page.sections[op.s]; g.move(doc, ElementPlacement.PLACEATBEGINNING); sets[op.s] = g; }
            L.move(g, ElementPlacement.PLACEATBEGINNING);
          } else L.move(doc, ElementPlacement.PLACEATBEGINNING);
          made++;
        } catch (e) { failed++; }
      }
    }
  } finally {
    app.preferences.rulerUnits = prevR;
    app.preferences.typeUnits = prevT;
    app.displayDialogs = prevD;
  }
  DI_report(made, failed);
}
DI_ps();
`;

const ILLUSTRATOR = String.raw`
function DI_ai() {
  var made = 0, failed = 0, i, p;
  var index = null;
  function fonts() {
    if (index) return index;
    index = {};
    var all = app.textFonts, n = all.length;
    for (var k = 0; k < n; k++) {
      var f = all[k], fam = String(f.family).toLowerCase();
      if (!index[fam]) index[fam] = [];
      index[fam].push({ s: String(f.style), p: String(f.name) });
    }
    return index;
  }
  function rgb(c) { var x = new RGBColor(); x.red = c[0]; x.green = c[1]; x.blue = c[2]; return x; }
  var K = 0.5523;
  function roundRect(L, x, y, w, h, r) {
    var tl = r[0], tr = r[1], br = r[2], bl = r[3];
    if (!tl && !tr && !br && !bl) return L.pathItems.rectangle(-y, x, w, h);
    if (tl === tr && tr === br && br === bl) return L.pathItems.roundedRectangle(-y, x, w, h, tl, tl);
    var pts = [
      [x + tl, y, x + tl - K * tl, y, x + tl, y], [x + w - tr, y, x + w - tr, y, x + w - tr + K * tr, y],
      [x + w, y + tr, x + w, y + tr - K * tr, x + w, y + tr], [x + w, y + h - br, x + w, y + h - br, x + w, y + h - br + K * br],
      [x + w - br, y + h, x + w - br + K * br, y + h, x + w - br, y + h], [x + bl, y + h, x + bl, y + h, x + bl - K * bl, y + h],
      [x, y + h - bl, x, y + h - bl + K * bl, x, y + h - bl], [x, y + tl, x, y + tl, x, y + tl - K * tl]
    ];
    var path = L.pathItems.add();
    for (var q = 0; q < pts.length; q++) {
      var a = pts[q], pp = path.pathPoints.add();
      pp.anchor = [a[0], -a[1]]; pp.leftDirection = [a[2], -a[3]]; pp.rightDirection = [a[4], -a[5]];
      pp.pointType = PointType.CORNER;
    }
    path.closed = true;
    return path;
  }
  function rect(L, op, ox) {
    var items = [];
    if (op.f) {
      var f = roundRect(L, op.x + ox, op.y, op.w, op.h, op.r);
      f.filled = true; f.fillColor = rgb(op.f); f.stroked = false;
      if (op.f[3] < 1) f.opacity = Math.round(op.f[3] * 100);
      items.push(f);
    }
    if (op.st) {
      var h = op.st.w / 2, rr = [Math.max(0, op.r[0] - h), Math.max(0, op.r[1] - h), Math.max(0, op.r[2] - h), Math.max(0, op.r[3] - h)];
      var s = roundRect(L, op.x + ox + h, op.y + h, op.w - op.st.w, op.h - op.st.w, rr);
      s.filled = false; s.stroked = true; s.strokeColor = rgb(op.st.c); s.strokeWidth = op.st.w;
      if (op.st.c[3] < 1) s.opacity = Math.round(op.st.c[3] * 100);
      items.push(s);
    }
    if (!items.length) return null;
    if (items.length === 1) return items[0];
    var g = L.groupItems.add();
    items[1].move(g, ElementPlacement.PLACEATBEGINNING);
    items[0].move(g, ElementPlacement.PLACEATEND);
    return g;
  }
  function text(L, op, ox) {
    var tf = L.textFrames.pointText([op.x + ox, -op.b]);
    tf.contents = op.rows.join('\r');
    var ca = tf.textRange.characterAttributes;
    var ps = DI_pick(fonts(), op.f, op.wt, op.it);
    if (ps) { try { ca.textFont = app.textFonts.getByName(ps); } catch (e) { } }
    ca.size = op.sz;
    ca.fillColor = rgb(op.c);
    ca.autoLeading = false;
    ca.leading = op.lh;
    if (op.ls) ca.tracking = Math.round(op.ls / op.sz * 1000);
    if (op.u) ca.underline = true;
    tf.textRange.paragraphAttributes.justification = op.al === 'center' ? Justification.CENTER : op.al === 'right' ? Justification.RIGHT : Justification.LEFT;
    if (op.c[3] < 1) tf.opacity = Math.round(op.c[3] * 100);
    var k = DI_fit(op, tf.width);
    if (k) ca.horizontalScale = k;
    return tf;
  }
  function image(L, op, ox) {
    var f = DI_temp(op.e, DI_b64(op.d), true);
    var it = L.placedItems.add();
    it.file = f;
    it.width = op.w; it.height = op.h;
    it.position = [op.x + ox, -op.y];
    try { it.embed(); } catch (e) { }
    try { f.remove(); } catch (e2) { }
    return null;
  }
  function vector(L, op, ox) {
    var f = DI_temp('svg', op.d, false);
    var g = L.groupItems.createFromFile(f);
    var gw = g.width, gh = g.height;
    if (gw > 0 && gh > 0) { g.width = op.w; g.height = op.h; }
    g.position = [op.x + ox, -op.y];
    try { f.remove(); } catch (e) { }
    return g;
  }
  var maxH = 0, totalW = 0, gap = 120;
  for (p = 0; p < DI.pages.length; p++) { maxH = Math.max(maxH, DI.pages[p].h); totalW += DI.pages[p].w + (p ? gap : 0); }
  var doc = app.documents.add(DocumentColorSpace.RGB, DI.pages[0].w, DI.pages[0].h);
  var prevCoords = app.coordinateSystem;
  app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
  var ox = 0;
  try {
    for (p = 0; p < DI.pages.length; p++) {
      var page = DI.pages[p];
      var rectAB = [ox, 0, ox + page.w, -page.h];
      if (p === 0) doc.artboards[0].artboardRect = rectAB; else doc.artboards.add(rectAB);
      doc.artboards[p].name = page.name;
      var base = p === 0 ? doc.layers[0] : doc.layers.add();
      base.name = DI.pages.length > 1 ? page.name : DI.name;
      var bg = roundRect(base, ox, 0, page.w, page.h, [0, 0, 0, 0]);
      bg.filled = true; bg.fillColor = rgb(page.bg); bg.stroked = false; bg.name = 'Background';
      var subs = {};
      for (i = 0; i < page.ops.length; i++) {
        var op = page.ops[i], it = null;
        try {
          var L = base;
          if (op.s >= 0) {
            if (!subs[op.s]) { subs[op.s] = base.layers.add(); subs[op.s].name = page.sections[op.s]; }
            L = subs[op.s];
          }
          if (op.k === 'r') it = rect(L, op, ox);
          else if (op.k === 't') it = text(L, op, ox);
          else if (op.k === 'i') { image(L, op, ox); it = L.pageItems[0]; }
          else if (op.k === 'v') it = vector(L, op, ox);
          if (!it) continue;
          try { it.name = op.n; } catch (e3) { }
          if (op.o < 1) it.opacity = Math.round((it.opacity || 100) * op.o);
          made++;
        } catch (e) { failed++; }
      }
      ox += page.w + gap;
    }
  } finally {
    app.coordinateSystem = prevCoords;
  }
  DI_report(made, failed);
}
DI_ai();
`;

function header(app: 'Photoshop' | 'Illustrator', name: string, pages: FlatPage[]): string {
  const layers = pages.reduce((s, p) => s + p.ops.length, 0);
  return `#target ${app.toLowerCase()}
// ${name}: exported from DI Studio as native ${app} layers (${layers} layers${pages.length > 1 ? `, ${pages.length} artboards` : ''}).
// Run it: ${app} > File > Scripts > Browse... and choose this file. Nothing is downloaded; everything is inside.
// Text stays editable and uses the design's fonts when they are installed (free at fonts.google.com).
`;
}

export function scriptData(doc: LayerDoc, name: string) {
  return { name, pages: doc.pages.map(flatten) };
}

export function layersToPhotoshop(doc: LayerDoc, name: string): string {
  const data = scriptData(doc, name);
  return `${header('Photoshop', name, data.pages)}var DI = ${literal(data)};\n${COMMON}\n${PHOTOSHOP}`;
}

export function layersToIllustrator(doc: LayerDoc, name: string): string {
  const data = scriptData(doc, name);
  return `${header('Illustrator', name, data.pages)}var DI = ${literal(data)};\n${COMMON}\n${ILLUSTRATOR}`;
}
