# DI Studio Import (Figma plugin)

Turns a DI Studio export into native Figma layers: frames named after page sections, real editable text with the browser's exact line breaks (in the design's fonts, Inter when one isn't available), photos and gradients as image fills, per-side borders, drop shadows, clipping and vector icons. Decks arrive as one frame per slide, side by side.

1. In DI Studio, choose **Export → File for the DI Figma plugin** (`*.di-figma.json`).
2. In Figma desktop: **Plugins → Development → Import plugin from manifest…** and pick `apps/figma-plugin/manifest.json`.
3. Run **DI Studio Import**, choose the file, press **Create layers**.

For a quick paste instead, use **Export → Copy, then paste in Figma** and press Cmd/Ctrl+V on the canvas. DI copies native SVG (no screenshots) with exact text rows, embedded photos and shadows, which Figma turns into editable layers.

Photoshop and Illustrator have their own exports: **Export → Photoshop script (.jsx)** or **Illustrator script (.jsx)**, then **File → Scripts → Browse…** in the app.
