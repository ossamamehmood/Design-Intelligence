// Renders the launch film, a poster and a short silent highlight. Usage: node render.mjs [--frames 0-120] [--still 300]
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
// Uses REMOTION_BROWSER when set, else a preinstalled headless shell if there is one, else Remotion downloads its own.
const exe = process.env.REMOTION_BROWSER || ['/opt/pw-browsers/chromium_headless_shell'].find((p) => fs.existsSync(p)) || null;
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const out = path.resolve('out'); fs.mkdirSync(out, { recursive: true });
const opts = { serveUrl, browserExecutable: exe, chromiumOptions: { gl: 'swangle' } };

if (arg('--still')) {
  const comp = await selectComposition({ ...opts, id: 'LaunchFilm', inputProps: { audio: false } });
  for (const f of arg('--still').split(',')) {
    await renderStill({ ...opts, composition: comp, frame: +f, output: path.join(out, `still-${f}.png`), inputProps: { audio: false } });
    console.log('still', f);
  }
  process.exit(0);
}
const comp = await selectComposition({ ...opts, id: 'LaunchFilm' });
const range = arg('--frames')?.split('-').map(Number);
await renderMedia({
  ...opts, composition: comp, codec: 'h264', crf: 20, pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: '192k',
  outputLocation: path.join(out, range ? 'preview.mp4' : 'launch-film.mp4'), frameRange: range, concurrency: Number(process.env.CONC || 4),
  onProgress: ({ progress }) => { if (Math.round(progress * 100) % 10 === 0) process.stdout.write(`\r${Math.round(progress * 100)}%`); },
});
console.log('\ndone', path.join(out, range ? 'preview.mp4' : 'launch-film.mp4'), fs.existsSync(path.join(out, range ? 'preview.mp4' : 'launch-film.mp4')));
