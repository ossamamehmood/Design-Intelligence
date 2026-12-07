/**
 * Print export in the browser: renders each page of the design at 300 dpi, adds 3 mm of bleed by mirroring the
 * artwork's edges outward (so a colour field or photo carries past the trim without a white sliver), and lays the
 * pages on sheets with crop marks (lib/print.ts).
 */
import { bleedPx, captureScale, dpiOf, layPrintPages, printSpec, sheetOf, type BledPage } from '../print';

type Capture = { url: string; width: number; height: number };
export interface PrintPreview {
  capture(o: { format: 'jpeg' | 'png'; scale: number; selector?: string; index?: number; quality?: number }): Promise<Capture>;
}

const load = (url: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('could not read the rendered page'));
    i.src = url;
  });

/** The image grown by `b` pixels on every side, each new strip a mirror of the edge it continues. */
export async function withBleed(shot: Capture, b: number): Promise<string> {
  const img = await load(shot.url);
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W + 2 * b;
  c.height = H + 2 * b;
  const g = c.getContext('2d')!;
  g.drawImage(img, b, b);
  const flip = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, fx: boolean, fy: boolean) => {
    g.save();
    g.translate(dx + (fx ? sw : 0), dy + (fy ? sh : 0));
    g.scale(fx ? -1 : 1, fy ? -1 : 1);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    g.restore();
  };
  flip(0, 0, W, b, b, 0, false, true); // top
  flip(0, H - b, W, b, b, H + b, false, true); // bottom
  flip(0, 0, b, H, 0, b, true, false); // left
  flip(W - b, 0, b, H, W + b, b, true, false); // right
  flip(0, 0, b, b, 0, 0, true, true); // corners
  flip(W - b, 0, b, b, W + b, 0, true, true);
  flip(0, H - b, b, b, 0, H + b, true, true);
  flip(W - b, H - b, b, b, W + b, H + b, true, true);
  return c.toDataURL('image/jpeg', 0.95);
}

/** Builds the print PDF for a design and returns it with a one-line summary. */
export async function printPdf(pv: PrintPreview, o: { kind: string; width: number; height: number; slides: number; name: string }) {
  const spec = printSpec(o.kind, o.width, o.height);
  const scale = captureScale(spec, o.width);
  const pages: BledPage[] = [];
  for (let i = 0; i < Math.max(1, o.slides); i++) {
    const shot = await pv.capture({ format: 'jpeg', scale, quality: 0.95, ...(o.slides ? { selector: '.di-slide', index: i } : {}) });
    const px = Math.round(shot.width * scale); // the capture reports CSS pixels; the image holds `scale` times more
    pages.push({ url: await withBleed(shot, bleedPx(px, spec.w)), format: 'JPEG', trimPx: px });
  }
  const { jsPDF } = await import('jspdf');
  const sheet = sheetOf(spec);
  const pdf = new jsPDF({ unit: 'mm', format: [sheet.w, sheet.h], orientation: sheet.w > sheet.h ? 'landscape' : 'portrait', compress: true });
  layPrintPages(pdf, spec, pages, o.name);
  return { blob: pdf.output('blob'), spec, dpi: dpiOf(pages[0].trimPx, spec.w), pages: pages.length };
}
