/**
 * Print-ready PDFs: each page at its real trim size in millimetres, the artwork carried 3 mm past the trim on every
 * side (bleed) and crop marks outside it, rendered at 300 dpi or better. The design is HTML, so DI re-renders it at
 * print resolution rather than enlarging a screen capture.
 */

export const BLEED_MM = 3;
/** Crop marks start this far outside the trim (past the bleed) and run this long. */
export const MARK_OFFSET_MM = 3;
export const MARK_LEN_MM = 5;
export const PRINT_DPI = 300;
const MM_PER_IN = 25.4;

export interface PrintSpec {
  /** Trim size in mm. */
  w: number;
  h: number;
  label: string;
}

/** The trim size each kind prints at. Fixed canvases DI has no paper size for print at 150 dpi of their pixel size. */
export function printSpec(kind: string, widthPx: number, heightPx: number): PrintSpec {
  const portrait = heightPx >= widthPx;
  const named: Record<string, PrintSpec> = {
    poster: portrait ? { w: 297, h: 420, label: 'A3' } : { w: 420, h: 297, label: 'A3 landscape' },
    flyer: portrait ? { w: 148, h: 210, label: 'A5' } : { w: 210, h: 148, label: 'A5 landscape' },
    card: { w: 85, h: 55, label: 'Business card 85 x 55 mm' },
    infographic: { w: 297, h: 594, label: '297 x 594 mm' },
  };
  if (named[kind]) return named[kind];
  const mm = (px: number) => Math.round(((px / 150) * MM_PER_IN) * 10) / 10;
  return { w: mm(widthPx), h: mm(heightPx), label: `${mm(widthPx)} x ${mm(heightPx)} mm` };
}

/** The render scale that puts at least `dpi` pixels per inch across the trim (capped: browsers refuse huge canvases). */
export function captureScale(spec: PrintSpec, widthPx: number, dpi = PRINT_DPI, cap = 4): number {
  const need = ((spec.w / MM_PER_IN) * dpi) / widthPx;
  return Math.min(cap, Math.max(1, Math.ceil(need * 4) / 4));
}

/** Pixels per inch that an image `px` wide gives across a trim `mm` wide. */
export const dpiOf = (px: number, mm: number) => Math.round(px / (mm / MM_PER_IN));

/** Whole sheet: trim plus bleed, offset and mark length on every side. */
export function sheetOf(spec: PrintSpec) {
  const m = BLEED_MM + MARK_OFFSET_MM + MARK_LEN_MM;
  return { w: spec.w + 2 * m, h: spec.h + 2 * m, margin: m };
}

/** Bleed in pixels for an image rendered `px` wide across a trim `mm` wide. */
export const bleedPx = (px: number, mm: number) => Math.round((px / mm) * BLEED_MM);

/** Crop marks as [x1, y1, x2, y2] lines in sheet millimetres: two at each corner, in line with the trim. */
export function cropMarks(spec: PrintSpec): [number, number, number, number][] {
  const { margin } = sheetOf(spec);
  const x0 = margin, y0 = margin, x1 = margin + spec.w, y1 = margin + spec.h;
  const a = BLEED_MM + MARK_OFFSET_MM; // gap from trim to the mark
  const b = a + MARK_LEN_MM;
  return [
    [x0, y0 - a, x0, y0 - b], [x0 - a, y0, x0 - b, y0], // top left
    [x1, y0 - a, x1, y0 - b], [x1 + a, y0, x1 + b, y0], // top right
    [x0, y1 + a, x0, y1 + b], [x0 - a, y1, x0 - b, y1], // bottom left
    [x1, y1 + a, x1, y1 + b], [x1 + a, y1, x1 + b, y1], // bottom right
  ];
}

/** A rendered page with its bleed already added on every side (see lib/client/print.ts). */
export interface BledPage {
  url: string; // JPEG or PNG data URL
  format: 'JPEG' | 'PNG';
  /** Pixel size of the trim area inside the image (the image itself is larger by the bleed). */
  trimPx: number;
}

/** Minimal surface of jsPDF the builder uses, so tests can run it in Node. */
interface PdfLike {
  addPage(format: [number, number], orientation: 'portrait' | 'landscape'): unknown;
  addImage(url: string, format: string, x: number, y: number, w: number, h: number): unknown;
  setLineWidth(w: number): unknown;
  setDrawColor(c: number, m: number, y: number, k: number): unknown;
  line(x1: number, y1: number, x2: number, y2: number): unknown;
  setFontSize(n: number): unknown;
  setTextColor(c: number, m: number, y: number, k: number): unknown;
  text(t: string, x: number, y: number): unknown;
}

/** Lays each page on its sheet: artwork with bleed, then crop marks in registration black and a small slug line. */
export function layPrintPages(pdf: PdfLike, spec: PrintSpec, pages: BledPage[], name: string) {
  const sheet = sheetOf(spec);
  pages.forEach((p, i) => {
    if (i) pdf.addPage([sheet.w, sheet.h], sheet.w > sheet.h ? 'landscape' : 'portrait');
    pdf.addImage(p.url, p.format, sheet.margin - BLEED_MM, sheet.margin - BLEED_MM, spec.w + 2 * BLEED_MM, spec.h + 2 * BLEED_MM);
    pdf.setLineWidth(0.25);
    pdf.setDrawColor(1, 1, 1, 1); // registration: prints on every plate
    for (const [x1, y1, x2, y2] of cropMarks(spec)) pdf.line(x1, y1, x2, y2);
    pdf.setFontSize(6);
    pdf.setTextColor(0, 0, 0, 1);
    pdf.text(`${name} · ${spec.label} · ${pages.length > 1 ? `page ${i + 1} of ${pages.length} · ` : ''}${dpiOf(p.trimPx, spec.w)} dpi · 3 mm bleed`, sheet.margin + 2, sheet.h - 2);
  });
  return sheet;
}
