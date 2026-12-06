import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReel, fixReel, parseReel, fallbackReel, designFacts, measureLoudness, masterMix, totalOf, LOUDNESS, type ReelPlan } from '../lib/reel';

const sine = (amp: number, secs: number, rate = 48000, f = 997) => Float32Array.from({ length: Math.round(secs * rate) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / rate));

test('loudness matches the BS.1770 reference: a full-scale 997 Hz sine on one channel is -3.01 LUFS', () => {
  const m = measureLoudness([sine(1, 5)], 48000);
  assert.ok(Math.abs(m.lufs - -3.01) < 0.1, String(m.lufs));
  assert.ok(Math.abs(m.peak) < 0.01);
  const quiet = measureLoudness([sine(0.1, 5), sine(0.1, 5)], 48000);
  assert.ok(Math.abs(quiet.lufs - -20) < 0.15, String(quiet.lufs)); // -20 dBFS on both channels
  assert.ok(!Number.isFinite(measureLoudness([new Float32Array(48000 * 2)], 48000).lufs));
});

test('mastering lands a quiet, peaky mix on the target with peaks under the ceiling', () => {
  const rate = 48000;
  const a = sine(0.05, 6, rate, 220);
  for (let i = 0; i < a.length; i += rate / 2) for (let k = 0; k < 400; k++) a[i + k] += 0.9 * Math.sin(k / 3) * Math.exp(-k / 120); // sharp hits
  const b = Float32Array.from(a);
  const m = masterMix([a, b], rate);
  assert.ok(Math.abs(m.lufs - LOUDNESS.target) < LOUDNESS.tolerance, String(m.lufs));
  assert.ok(m.peak <= LOUDNESS.peakMax + 0.01, String(m.peak));
});

const rushed: ReelPlan = {
  aspect: '9:16',
  brand: 'Kiln',
  music: 'warm',
  bpm: 96,
  scenes: [
    { kind: 'hook', head: 'Pottery classes for people who never made anything before', sub: '', dur: 4.5, voice: '' },
    { kind: 'shot', head: 'Small groups', sub: 'Six people per wheel, always', dur: 1, voice: 'Every class has six people and one teacher who knows your name' },
    { kind: 'feature', head: 'Glazes mixed in house', sub: '', dur: 2, voice: '' },
    { kind: 'feature', head: 'Fire it here', sub: '', dur: 2, voice: '' },
    { kind: 'feature', head: 'Take it home', sub: '', dur: 2, voice: '' },
    { kind: 'shot', head: 'Thursday evenings', sub: '', dur: 2, voice: '' },
  ],
};

test('the reel critic catches a slow hook, unreadable scenes, a voice that overruns, a missing ending and a flat rhythm', () => {
  const r = checkReel(rushed);
  const rules = r.issues.map((i) => i.rule);
  for (const want of ['reel-length', 'reel-hook', 'reel-read', 'reel-voice', 'reel-cta', 'reel-wordy']) assert.ok(rules.includes(want), `${want}: ${JSON.stringify(r.issues)}`);
  assert.ok(r.score < 40, String(r.score));
  const loud = checkReel(rushed, { loudness: { lufs: -24, peak: 0.4 } }).issues.map((i) => i.rule);
  assert.ok(loud.includes('reel-loudness') && loud.includes('reel-clip'));
});

test('fixing the timing clears every pacing issue without writing new words', () => {
  const fixed = fixReel(rushed);
  const r = checkReel(fixed);
  assert.deepEqual(r.issues.filter((i) => i.sev !== 'minor'), []);
  assert.ok(totalOf(fixed) >= 15 && totalOf(fixed) <= 30, String(totalOf(fixed)));
  assert.equal(fixed.scenes[fixed.scenes.length - 1].kind, 'cta');
  const text = (p: ReelPlan) => p.scenes.map((s) => s.head + s.sub + s.voice).join(' ');
  for (const w of text(fixed).split(/\s+/)) assert.ok(text(rushed).includes(w), w);
  // Real voice lengths win over the estimate.
  const longVoice = fixReel(rushed, [undefined, 6.2]);
  assert.ok(longVoice.scenes[1].dur >= 6.6, String(longVoice.scenes[1].dur));
});

test('an overlong storyboard is cut to 30 s, keeping the scenes with a voice', () => {
  const long: ReelPlan = { ...rushed, scenes: Array.from({ length: 12 }, (_, i) => ({ kind: i === 0 ? 'hook' : i === 11 ? 'cta' : 'feature', head: `Scene number ${i} with some words`, sub: '', dur: 4, voice: i === 5 ? 'A voice line here' : '' })) };
  const f = fixReel(long);
  assert.ok(totalOf(f) <= 30, String(totalOf(f)));
  assert.ok(f.scenes.some((s) => s.voice));
});

test('a model storyboard is read, cleaned and clamped; junk is refused', () => {
  const p = parseReel('Here you go: {"music":"lo-fi","bpm":300,"scenes":[{"kind":"hook","head":"Make <b>something</b> #real","dur":2},{"kind":"weird","head":"Second","dur":"x"},{"head":""}]}', { brand: 'Kiln' }, '16:9');
  assert.ok(p);
  assert.equal(p!.scenes.length, 2);
  assert.equal(p!.scenes[0].head, 'Make b something /b real');
  assert.equal(p!.scenes[1].kind, 'shot');
  assert.equal(p!.bpm, 140);
  assert.equal(parseReel('no json', { brand: 'x' }, '9:16'), null);
  assert.equal(parseReel('{"scenes":[{"head":"one"}]}', { brand: 'x' }, '9:16'), null);
});

test('design facts come from the page itself, and the fallback storyboard passes the critic once fixed', () => {
  const html = `<html><head><title>Kiln · Pottery studio</title><style>:root{--bg:#f4efe6;--fg:#1d1a16;--accent:#c4552d}</style><link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Inter&display=swap"></head><body><h1>Make something real</h1><h2>Small groups, big wheels</h2><p>Six people per class and one teacher who knows your name.</p><h2>Glazes mixed in house</h2><a href="#">Book a class</a><script>var x="<h2>no</h2>"</script></body></html>`;
  const f = designFacts(html);
  assert.equal(f.brand, 'Kiln');
  assert.equal(f.headline, 'Make something real');
  assert.equal(f.cta, 'Book a class');
  assert.deepEqual(f.palette, { bg: '#f4efe6', fg: '#1d1a16', accent: '#c4552d' });
  assert.equal(f.fonts.display, 'Fraunces');
  assert.ok(!f.lines.includes('no'));
  const plan = fixReel(fallbackReel(f, '9:16', true));
  assert.deepEqual(checkReel(plan).issues.filter((i) => i.sev !== 'minor'), []);
});

test('stock promo phrasing is flagged, filler voice lines are dropped, long lines break only at a natural pause', () => {
  const p: ReelPlan = { ...rushed, scenes: [
    { kind: 'hook', head: 'The last mile, finally flown', sub: '', dur: 2.5, voice: '' },
    { kind: 'feature', head: 'Three steps, and the order is across the valley', sub: '', dur: 4, voice: 'Streamlining logistics like never before.' },
    { kind: 'feature', head: 'One airframe drawn for one job and nothing else at all', sub: '', dur: 4, voice: 'The pharmacy packs it.' },
    { kind: 'cta', head: 'Book a flight', sub: '', dur: 3, voice: '' },
  ] };
  assert.ok(checkReel(p).issues.some((i) => i.rule === 'reel-cliche' && i.scene === 1));
  const f = fixReel(p);
  assert.equal(f.scenes[1].voice, '');
  assert.equal(f.scenes[2].voice, 'The pharmacy packs it.');
  assert.equal(f.scenes[1].head, 'Three steps, and the order is across the valley');
  assert.equal(f.scenes[0].head, 'The last mile, finally flown');
  assert.ok(!checkReel(f).issues.some((i) => i.rule === 'reel-cliche'));
  assert.equal(designFacts('<h1>Kite</h1><a href="#main">Skip to content</a><a>Order a drop</a>').cta, 'Order a drop');
});

test('voice and music Spaces get their inputs by name: the text, the length, a fixed seed, no lyrics, their own voice sample', async () => {
  const { audioInputs } = await import('../lib/reelServer');
  const ask = { text: 'Six people per class.', seconds: 12, seed: 42 };
  // Chatterbox's generate_tts_audio, as its app declares it.
  const tts = audioInputs(
    [
      { parameter_name: 'text_input', type: { type: 'string' }, parameter_default: 'Now let us make...' },
      { parameter_name: 'audio_prompt_path_input', parameter_default: { path: 'female.flac' } },
      { parameter_name: 'exaggeration_input', parameter_default: 0.5 },
      { parameter_name: 'temperature_input', parameter_default: 0.8 },
      { parameter_name: 'seed_num_input', parameter_default: 0 },
      { parameter_name: 'cfgw_input', parameter_default: 0.5 },
      { parameter_name: 'vad_trim_input', type: { type: 'boolean' }, parameter_default: false },
    ],
    ask
  );
  assert.deepEqual(tts, ['Six people per class.', { path: 'female.flac' }, 0.5, 0.8, 42, 0.5, false]);
  // ACE-Step's text-to-music, first inputs.
  const music = audioInputs(
    [
      { parameter_name: 'audio_duration', parameter_default: -1 },
      { parameter_name: 'prompt', type: { type: 'string' }, parameter_default: 'funk, pop' },
      { parameter_name: 'lyrics', type: { type: 'string' }, parameter_default: '[verse]' },
      { parameter_name: 'infer_step', parameter_default: 60 },
      { parameter_name: 'manual_seeds', type: { type: 'string' }, parameter_default: null },
      { parameter_name: 'guidance_interval_decay', parameter_default: 0 },
      { parameter_name: 'audio2audio_enable', type: { type: 'boolean' }, parameter_default: false },
    ],
    { text: 'warm lo-fi, instrumental', seconds: 22, seed: 7 }
  );
  assert.deepEqual(music, [22, 'warm lo-fi, instrumental', '[instrumental]', 30, '7', 0, false]);
});
