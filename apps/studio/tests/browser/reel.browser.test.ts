/**
 * Reels in a real browser: the storyboard drawn frame by frame, DI's score and the mix mastered to the social
 * loudness target, encoded into one MP4 with picture and sound. ffprobe and ffmpeg then check the file itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixReel, fallbackReel, checkReel, type DesignFacts } from '../../lib/reel';

const ROOT = join(__dirname, '..', '..');

async function bundle(): Promise<string> {
  const esbuild = require('esbuild');
  const r = await esbuild.build({ entryPoints: [join(ROOT, 'lib/client/reel.ts')], bundle: true, write: false, format: 'iife', globalName: 'DIReel', platform: 'browser', target: 'es2022' });
  return r.outputFiles[0].text;
}

const facts: DesignFacts = {
  brand: 'Kiln',
  headline: 'Make something real with your hands',
  lines: ['Small groups, big wheels', 'Six people per class and one teacher', 'Glazes mixed in house', 'Fire it here, take it home'],
  cta: 'Book a class',
  palette: { bg: '#f4efe6', fg: '#1d1a16', accent: '#c4552d' },
  fonts: { display: 'Georgia', body: 'Arial' },
};

const has = (bin: string) => {
  try {
    execFileSync(bin, ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

test('a reel is drawn, scored, mixed to -14 LUFS and encoded with sound in the browser', { timeout: 240_000 }, async () => {
  const js = await bundle();
  const plan = fixReel(fallbackReel(facts, '9:16', false));
  assert.deepEqual(checkReel(plan).issues.filter((i) => i.sev !== 'minor'), []);
  const server = createServer((_q, res) => {
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><html><body></body></html>');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(`http://localhost:${port}/`);
    await p.addScriptTag({ content: js });
    const out = await p.evaluate(
      async ({ plan, facts }: { plan: any; facts: any }) => {
        const R = (window as any).DIReel;
        // A stand-in for the captured design: a tall page with a header band and blocks.
        const c = new OffscreenCanvas(800, 2400);
        const g = c.getContext('2d')!;
        g.fillStyle = facts.palette.bg;
        g.fillRect(0, 0, 800, 2400);
        g.fillStyle = facts.palette.accent;
        for (let y = 0; y < 2400; y += 300) g.fillRect(60, y + 60, 680, 180);
        const page = await createImageBitmap(c);
        const sound = await R.mixReel(plan, null, plan.scenes.map(() => null));
        // A sampled frame of each scene, checked for real drawing (not a blank canvas).
        const probe = new OffscreenCanvas(1080, 1920);
        const pc = probe.getContext('2d')!;
        let t0 = 0;
        const inks: number[] = [];
        for (const s of plan.scenes) {
          R.drawReel(pc, plan, { page, facts }, t0 + s.dur * 0.7);
          const d = pc.getImageData(0, 0, 1080, 1920).data;
          let differ = 0;
          for (let i = 0; i < d.length; i += 4 * 97) if (Math.abs(d[i] - 0xf4) + Math.abs(d[i + 1] - 0xef) + Math.abs(d[i + 2] - 0xe6) > 60) differ++;
          inks.push(differ);
          t0 += s.dur;
        }
        const { video, audio } = await R.encodeReel(plan, (ctx: any, t: number) => R.drawReel(ctx, plan, { page, facts }, t), sound, undefined, 15);
        const buf = new Uint8Array(await video.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return { b64: btoa(bin), audio, lufs: sound.loudness.lufs, peak: sound.loudness.peak, music: sound.music, inks };
      },
      { plan, facts }
    );
    assert.equal(out.music, 'DI score');
    assert.ok(Math.abs(out.lufs - -14) <= 1.5, `mix at ${out.lufs} LUFS`);
    assert.ok(out.peak <= -0.95, `peak ${out.peak}`);
    for (const ink of out.inks) assert.ok(ink > 50, `a scene drew almost nothing: ${out.inks}`);
    assert.ok(['aac', 'opus'].includes(out.audio), out.audio);
    if (has('ffprobe')) {
      const dir = mkdtempSync(join(tmpdir(), 'di-reel-'));
      const file = join(dir, 'reel.mp4');
      writeFileSync(file, Buffer.from(out.b64, 'base64'));
      const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).toString());
      const v = info.streams.find((s: any) => s.codec_type === 'video');
      const a = info.streams.find((s: any) => s.codec_type === 'audio');
      assert.equal(v.width, 1080);
      assert.equal(v.height, 1920);
      assert.ok(a, 'the MP4 has a sound track');
      const secs = Number(info.format.duration);
      const want = plan.scenes.reduce((x, s) => x + s.dur, 0);
      assert.ok(Math.abs(secs - want) < 0.6, `${secs} s vs ${want} s`);
      // Loudness measured by ffmpeg on the file itself, after encoding.
      const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString();
      const integrated = Number(log.match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+) LUFS/)?.[1]);
      assert.ok(Math.abs(integrated - -14) <= 1.5, `the encoded file plays at ${integrated} LUFS`);
    }
  } finally {
    await b.close();
    server.close();
  }
});
