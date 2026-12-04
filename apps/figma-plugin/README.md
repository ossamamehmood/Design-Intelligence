# DI Studio Import (Figma plugin)

Turns a DI Studio export into native Figma layers: frames with fills, radii and strokes, real editable text (in the design's fonts when they're installed, Inter otherwise) and vectors.

1. In DI Studio, choose **Export → Download for DI Figma plugin** (`*.di-figma.json`).
2. In Figma desktop: **Plugins → Development → Import plugin from manifest…** and pick `apps/figma-plugin/manifest.json`.
3. Run **DI Studio Import**, choose the file, press **Create layers**.

For a quick paste instead, use **Export → Copy as Figma layers** and press Cmd/Ctrl+V on the Figma canvas: DI copies native SVG (no screenshots), which Figma turns into editable vectors and text.
