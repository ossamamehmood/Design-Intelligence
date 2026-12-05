'use client';
/**
 * PowerPoint (.pptx) export, also opened by Keynote and Google Slides. Every page of the design (each slide of a
 * deck or carousel) becomes a slide built from DI's exact layers: shapes with their fills, corners, strokes and
 * shadows, photos, vector icons, and editable text boxes with the design's fonts and the same line breaks.
 */
import { flatten, hex, type LayerDoc, type Op, type RGBA } from './layers';

/** The scale from CSS pixels to inches: a page is 13.333 in wide (16:9 at 7.5 in tall for a 1920x1080 slide). */
export function pageScale(w: number, h: number): number {
  return Math.min(13.333 / w, 56 / h); // PowerPoint's largest slide side is 56 in
}

const alpha = (c: RGBA | null | undefined, o = 1) => (c ? Math.max(0, Math.min(100, Math.round((1 - c[3] * o) * 100))) : 100);
const color = (c: RGBA) => hex(c).slice(1).toUpperCase();

/** Where a text box goes so its first baseline lands where the browser drew it. */
export function textBox(op: Extract<Op, { k: 't' }>): { x: number; y: number; w: number; h: number } {
  const w = op.w * 1.08 + 4; // room for fonts that set a little wider than the browser's
  const x = op.al === 'center' ? op.x - w / 2 : op.al === 'right' ? op.x - w : op.x;
  const top = op.b - (op.lh - op.sz) / 2 - op.sz * 0.8;
  return { x, y: top, w, h: op.lh * op.rows.length };
}

/** Rasterises an SVG (an icon or illustration) to a PNG data URL, for apps that don't read SVG. */
async function svgToPng(svg: string, w: number, h: number): Promise<string | null> {
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('svg'));
      img.src = url;
    });
    const k = 2;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return c.toDataURL('image/png');
  } catch {
    return null;
  }
}

export async function layersToPptx(doc: LayerDoc, title: string): Promise<Blob> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.title = title;
  pptx.company = 'Made with DI Studio';
  const first = doc.pages[0];
  const s0 = pageScale(first.width, first.height);
  pptx.defineLayout({ name: 'DI', width: +(first.width * s0).toFixed(3), height: +(first.height * s0).toFixed(3) });
  pptx.layout = 'DI';
  for (const page of doc.pages) {
    const flat = flatten(page);
    // Pages of one design share a size; a page that differs is fitted to the first one's width.
    const s = (first.width * s0) / page.width;
    const inch = (v: number) => +(v * s).toFixed(4);
    const pt = (v: number) => +(v * s * 72).toFixed(2);
    const slide = pptx.addSlide();
    slide.background = { color: color(flat.bg) };
    for (const op of flat.ops) {
      if (op.k === 'r') {
        const r = Math.max(...op.r);
        const shadow = op.sh && op.sh.c[3] > 0.02 ? { type: 'outer' as const, color: color(op.sh.c), opacity: Math.min(1, op.sh.c[3] * op.o), blur: pt(op.sh.blur), offset: pt(Math.hypot(op.sh.x, op.sh.y)), angle: Math.round(((Math.atan2(op.sh.y, op.sh.x) * 180) / Math.PI + 360) % 360) } : undefined;
        slide.addShape(r > 0.5 ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
          x: inch(op.x),
          y: inch(op.y),
          w: inch(op.w),
          h: inch(op.h),
          fill: op.f ? { color: color(op.f), transparency: alpha(op.f, op.o) } : { type: 'none' as never },
          line: op.st ? { color: color(op.st.c), width: pt(op.st.w), transparency: alpha(op.st.c, op.o) } : { type: 'none' as never },
          ...(r > 0.5 ? { rectRadius: inch(Math.min(r, op.w / 2, op.h / 2)) } : {}),
          ...(shadow ? { shadow } : {}),
          objectName: op.n,
        });
      } else if (op.k === 'i') {
        slide.addImage({ data: `image/${op.e === 'png' ? 'png' : 'jpeg'};base64,${op.d}`, x: inch(op.x), y: inch(op.y), w: inch(op.w), h: inch(op.h), transparency: Math.round((1 - op.o) * 100), altText: op.n, objectName: op.n });
      } else if (op.k === 'v') {
        const png = await svgToPng(op.d, op.w, op.h);
        if (png) slide.addImage({ data: png.slice(5), x: inch(op.x), y: inch(op.y), w: inch(op.w), h: inch(op.h), transparency: Math.round((1 - op.o) * 100), objectName: op.n });
      } else if (op.k === 't') {
        const box = textBox(op);
        slide.addText(op.rows.map((t, i) => ({ text: t, options: { breakLine: i < op.rows.length - 1 } })), {
          x: inch(box.x),
          y: inch(box.y),
          w: inch(box.w),
          h: inch(box.h),
          margin: 0,
          valign: 'top',
          align: op.al,
          wrap: false,
          fit: 'none',
          fontFace: op.f,
          fontSize: Math.max(1, pt(op.sz)),
          lineSpacing: Math.max(1, pt(op.lh)),
          charSpacing: op.ls ? pt(op.ls) : undefined,
          bold: op.wt >= 600,
          italic: op.it,
          underline: op.u ? { style: 'sng' } : undefined,
          color: color(op.c),
          transparency: alpha(op.c, op.o),
          objectName: op.n,
        });
      }
    }
  }
  return (await pptx.write({ outputType: 'blob' })) as Blob;
}
