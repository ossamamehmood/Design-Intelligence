// Small mocks of the Photoshop and Illustrator scripting DOMs, enough to replay a DI export script in Node.
import vm from 'node:vm';

class AD { m = new Map<string, unknown>(); constructor() { } putDouble(k: string, v: number) { this.m.set(k, v); } putUnitDouble(k: string, _u: string, v: number) { this.m.set(k, v); } putInteger(k: string, v: number) { this.m.set(k, v); } putBoolean(k: string, v: boolean) { this.m.set(k, v); } putObject(k: string, _c: string, v: AD) { this.m.set(k, v); } putReference(k: string, v: unknown) { this.m.set(k, v); } putEnumerated(k: string, _t: string, v: string) { this.m.set(k, v); } putPath(k: string, v: unknown) { this.m.set(k, v); } get(k: string) { return this.m.get(k); } }
export class UV { constructor(public value: number, public unit = 'px') { } as() { return this.value; } }
export const files: Record<string, string> = {};
class FileMock { encoding = 'UTF-8'; data = ''; constructor(public fsName: string) { } open() { return true; } write(d: string) { this.data += d; files[this.fsName] = this.data; } close() { } remove() { } }

export function photoshopRun(src: string) {
  const made: any[] = [];
  let alerted = '';
  const mkLayer = (props: any) => {
    const L: any = { name: '', opacity: 100, fillOpacity: 100, parent: null, kind: 'NORMAL', ...props };
    L.bounds = L.bounds ?? [new UV(0), new UV(0), new UV(10), new UV(10)];
    L.resize = (sx: number, sy: number) => { const [a, b, c, d] = L.bounds.map((u: UV) => u.value); L.bounds = [new UV(a), new UV(b), new UV(a + ((c - a) * sx) / 100), new UV(b + ((d - b) * sy) / 100)]; };
    L.translate = (dx: UV, dy: UV) => { const [a, b, c, d] = L.bounds.map((u: UV) => u.value); L.bounds = [new UV(a + dx.value), new UV(b + dy.value), new UV(c + dx.value), new UV(d + dy.value)]; };
    L.move = (target: any) => { L.parent = target.name ?? 'doc'; };
    L.remove = () => { L.removed = true; };
    made.push(L);
    return L;
  };
  const docs: any[] = [];
  const app: any = {
    preferences: { rulerUnits: 'IN', typeUnits: 'PT' }, displayDialogs: 'ALL',
    fonts: [{ family: 'Fraunces', style: 'Regular', postScriptName: 'Fraunces-Regular' }, { family: 'Fraunces', style: 'Bold', postScriptName: 'Fraunces-Bold' }, { family: 'Arial', style: 'Regular', postScriptName: 'ArialMT' }],
    documents: { add: (w: UV, h: UV) => { const d: any = { w: w.value, h: h.value, layers: [] as any[], artLayers: { add: () => { const L = mkLayer({}); L.textItem = {}; return L; } }, layerSets: { add: () => mkLayer({ set: true }) } }; d.layers.push(mkLayer({ name: 'Layer 1' })); docs.push(d); app.activeDocument = d; return d; } },
  };
  const ctx: any = {
    app, alert: (m: string) => { alerted = m; }, File: FileMock, Folder: { temp: { fsName: '/tmp' } }, UnitValue: UV, ActionDescriptor: AD, ActionReference: class { putClass() { } putProperty() { } putEnumerated() { } },
    SolidColor: class { rgb = { red: 0, green: 0, blue: 0 }; }, charIDToTypeID: (s: string) => s, stringIDToTypeID: (s: string) => s,
    executeAction: (id: string, d: AD) => {
      if (id === 'Mk  ') {
        const shp = (d.get('Usng') as AD).get('Shp ') as AD;
        const L = mkLayer({ shape: true, bounds: [new UV(shp.get('Left') as number), new UV(shp.get('Top ') as number), new UV(shp.get('Rght') as number), new UV(shp.get('Btom') as number)], radius: shp.get('topLeft') });
        app.activeDocument.activeLayer = L;
      } else if (id === 'Plc ') {
        const L = mkLayer({ placed: true, bounds: [new UV(600), new UV(300), new UV(1400), new UV(700)] });
        app.activeDocument.activeLayer = L;
      } else if (id === 'setd') app.activeDocument.activeLayer.fx = d.get('T   ');
    },
    Units: { PIXELS: 'PX' }, TypeUnits: { PIXELS: 'PX' }, DialogModes: { NO: 'NO' }, NewDocumentMode: { RGB: 'RGB' }, DocumentFill: { TRANSPARENT: 'T' },
    LayerKind: { TEXT: 'TEXT' }, Justification: { LEFT: 'L', CENTER: 'C', RIGHT: 'R' }, UnderlineType: { UNDERLINELEFT: 'U' }, ElementPlacement: { PLACEATBEGINNING: 'B', PLACEATEND: 'E' }, AnchorPosition: { TOPLEFT: 'TL' },
  };
  vm.runInNewContext(src.replace(/^#target.*$/m, ''), ctx);
  return { made, alerted, app, docs };
}

export function illustratorRun(src: string) {
  const items: any[] = [];
  let alerted = '';
  const mkLayer = (name = 'Layer 1'): any => {
    const L: any = { name, pageItems: [] as any[] };
    const add = (o: any) => { const it = { opacity: 100, layer: L.name, ...o, move() { } }; L.pageItems.unshift(it); items.push(it); return it; };
    L.pathItems = { rectangle: (t: number, l: number, w: number, h: number) => add({ path: true, top: t, left: l, width: w, height: h }), roundedRectangle: (t: number, l: number, w: number, h: number, r: number) => add({ path: true, top: t, left: l, width: w, height: h, r }), add: () => add({ path: true, pathPoints: { pts: [] as any[], add() { const p = {}; this.pts.push(p); return p; } } }) };
    L.textFrames = { pointText: (pt: number[]) => add({ text: true, anchor: pt, textRange: { characterAttributes: {}, paragraphAttributes: {} } }) };
    L.placedItems = { add: () => add({ placed: true, embed() { this.embedded = true; } }) };
    L.groupItems = { add: () => add({ group: true }), createFromFile: () => add({ svg: true, width: 30, height: 30 }) };
    L.layers = { add: () => mkLayer('sub') };
    return L;
  };
  const app: any = {
    coordinateSystem: 'AB', textFonts: Object.assign([{ family: 'Fraunces', style: 'Bold', name: 'Fraunces-Bold' }, { family: 'Arial', style: 'Regular', name: 'ArialMT' }], { getByName: (n: string) => ({ name: n }) }),
    documents: { add: (_cs: string, w: number, h: number) => { const base = mkLayer(); return { w, h, artboards: Object.assign([{ artboardRect: [0, h, w, 0], name: '' }], { add(this: any, r: number[]) { this.push({ artboardRect: r, name: '' }); } }), layers: Object.assign([base], { add: () => mkLayer('page') }) }; } },
  };
  const ctx: any = {
    app, alert: (m: string) => { alerted = m; }, File: FileMock, Folder: { temp: { fsName: '/tmp' } }, RGBColor: class { red = 0; green = 0; blue = 0; },
    PointType: { CORNER: 'C' }, Justification: { LEFT: 'L', CENTER: 'C', RIGHT: 'R' }, CoordinateSystem: { DOCUMENTCOORDINATESYSTEM: 'DOC' }, DocumentColorSpace: { RGB: 'RGB' }, ElementPlacement: { PLACEATBEGINNING: 'B', PLACEATEND: 'E' },
  };
  vm.runInNewContext(src.replace(/^#target.*$/m, ''), ctx);
  return { items, alerted, app };
}
