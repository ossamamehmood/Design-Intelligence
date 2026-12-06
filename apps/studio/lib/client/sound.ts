'use client';
/**
 * Small sounds for the Studio, made with Web Audio (no files to download). The audio context is opened on the
 * user's own click (Design it), because browsers only allow sound after a gesture. Every sound is soft and short,
 * and the whole thing is off when the user turns sound off.
 */
let ctx: AudioContext | null = null;

/** Call from a click handler so later sounds are allowed. */
export function unlockSound(): void {
  if (typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function voice(ac: AudioContext, out: AudioNode, freq: number, at: number, len: number, gain: number, type: OscillatorType = 'sine') {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

/** A bus with a soft echo so the notes bloom instead of beeping. */
function bus(ac: AudioContext, level: number): AudioNode {
  const master = ac.createGain();
  master.gain.value = level;
  const delay = ac.createDelay(1);
  delay.delayTime.value = 0.18;
  const fb = ac.createGain();
  fb.gain.value = 0.28;
  const tone = ac.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  master.connect(ac.destination);
  master.connect(delay);
  delay.connect(tone).connect(fb).connect(delay);
  tone.connect(ac.destination);
  return master;
}

/** The design is ready: a rising major-ninth arpeggio with a bell on top, about a second long. */
export function playReady(): void {
  const ac = ctx;
  if (!ac || ac.state !== 'running') return;
  const out = bus(ac, 0.22);
  const t = ac.currentTime + 0.02;
  // C major add9, rising: C5 E5 G5 D6, then a soft high bell.
  [523.25, 659.25, 783.99, 1174.66].forEach((f, i) => {
    voice(ac, out, f, t + i * 0.075, 0.9, 0.5);
    voice(ac, out, f * 2, t + i * 0.075, 0.35, 0.08, 'triangle');
  });
  voice(ac, out, 2093, t + 0.34, 1.1, 0.12);
}

/** A tiny tick as each build step completes. Quieter than the ready sound. */
export function playStep(): void {
  const ac = ctx;
  if (!ac || ac.state !== 'running') return;
  const out = bus(ac, 0.07);
  voice(ac, out, 1567.98, ac.currentTime + 0.01, 0.18, 0.5, 'triangle');
}

/** Something went wrong: two soft falling notes, never a harsh buzz. */
export function playFail(): void {
  const ac = ctx;
  if (!ac || ac.state !== 'running') return;
  const out = bus(ac, 0.12);
  const t = ac.currentTime + 0.02;
  voice(ac, out, 440, t, 0.4, 0.4);
  voice(ac, out, 349.23, t + 0.14, 0.6, 0.4);
}
