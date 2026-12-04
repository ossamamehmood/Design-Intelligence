// Copies the UMD build of html-to-image into public/ so sandboxed previews can capture themselves.
import fs from 'node:fs';
const src = new URL('../node_modules/html-to-image/dist/html-to-image.js', import.meta.url);
const dest = new URL('../public/vendor/html-to-image.js', import.meta.url);
if (fs.existsSync(src)) fs.copyFileSync(src, dest);
