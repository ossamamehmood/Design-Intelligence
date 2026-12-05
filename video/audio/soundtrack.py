"""
Scores the DI launch film: synthesised music (120 BPM, D minor), sound design and the Kokoro voiceover, mixed
with the music ducked under the voice and normalised to -14 LUFS for the web. No samples, no licences.

  python3 audio/soundtrack.py     (from video/, after the voiceover is in public/vo)

Writes public/soundtrack.wav. Timings come from timeline.json so picture, voice and music share one clock.
"""
import json, os, subprocess
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000
DUR = TL['seconds']
N = int(SR * DUR)
BEAT = 60 / TL['bpm']
BAR = BEAT * 4
rng = np.random.default_rng(7)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def t_of(n):
    return np.arange(n) / SR


def env(n, a, r, sustain=1.0):
    """Attack/release envelope over n samples (seconds for a and r)."""
    e = np.full(n, sustain, dtype=np.float64)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na: e[:na] = np.linspace(0, sustain, na) ** 1.6
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** 1.4
    return e


def lp(x, fc, order=2):
    return sosfilt(butter(order, min(fc, SR / 2 - 100) / (SR / 2), 'low', output='sos'), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc / (SR / 2), 'high', output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)


def saw(f, n, phase=0.0):
    t = t_of(n); y = np.zeros(n)
    for k in range(1, max(2, min(28, int(16000 / f)))):
        y += np.sin(2 * np.pi * k * f * t + phase * k) / k
    return y * 0.55


def add(buf, x, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    x = x[: N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    if x.ndim == 1:
        buf[i:i + len(x), 0] += x * gain * l * 1.414
        buf[i:i + len(x), 1] += x * gain * r * 1.414
    else:
        buf[i:i + len(x)] += x * gain


def reverb(x, secs=2.2, wet=0.3, bright=6000):
    n = int(secs * SR)
    ir = rng.standard_normal((n, 2)) * np.exp(-np.linspace(0, 7, n))[:, None]
    ir[:, 0] = lp(ir[:, 0], bright); ir[:, 1] = lp(ir[:, 1], bright)
    ir /= np.abs(ir).sum(axis=0).max() / 6
    w = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], axis=1)
    return x * (1 - wet) + w * wet


# ------------------------------------------------------------------------------------------------- instruments
def pad(notes, at, dur, cutoff, gain=0.16, attack=0.8, release=1.4):
    n = int((dur + release) * SR); y = np.zeros((n, 2))
    for m in notes:
        for d, p in ((-0.11, -0.6), (0.0, 0.0), (0.12, 0.6)):
            v = saw(hz(m + d), n, phase=rng.uniform(0, 6))
            v = lp(v, cutoff) * env(n, attack, release)
            y[:, 0] += v * (1 - p) * 0.5; y[:, 1] += v * (1 + p) * 0.5
    add(music, y / len(notes), at, gain)


def bass(m, at, dur, gain=0.32):
    n = int(dur * SR); t = t_of(n)
    y = np.sin(2 * np.pi * hz(m) * t) + 0.25 * np.sin(4 * np.pi * hz(m) * t)
    y = np.tanh(1.6 * y) * env(n, 0.006, min(0.12, dur * 0.6))
    add(music, y, at, gain)


def pluck(m, at, gain=0.09, pan=0.0, decay=5.0):
    n = int(0.6 * SR); t = t_of(n)
    y = (np.sin(2 * np.pi * hz(m) * t) + 0.35 * np.sin(4 * np.pi * hz(m) * t) + 0.12 * np.sin(6 * np.pi * hz(m) * t))
    y *= np.exp(-t * decay) * env(n, 0.002, 0.05)
    add(music, y, at, gain, pan)


def kick(at, gain=0.55):
    n = int(0.42 * SR); t = t_of(n)
    f = 46 + 110 * np.exp(-t * 32)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    y += 0.15 * rng.standard_normal(n) * np.exp(-t * 300)
    add(music, np.tanh(1.3 * y), at, gain)


def hat(at, gain=0.05, pan=0.25, length=0.05):
    n = int(length * 2 * SR); t = t_of(n)
    y = hp(rng.standard_normal(n), 7500) * np.exp(-t / length * 4)
    add(music, y, at, gain, pan)


def clap(at, gain=0.12):
    n = int(0.25 * SR); t = t_of(n); y = np.zeros(n)
    for off in (0, 0.011, 0.022):
        i = int(off * SR); y[i:] += np.exp(-t[: n - i] * 38)
    y = bp(rng.standard_normal(n) * y, 900, 3200)
    add(music, y, at, gain)


def riser(at, dur, gain=0.12):
    n = int(dur * SR); t = t_of(n); y = np.zeros(n)
    noise = rng.standard_normal(n)
    seg = int(0.05 * SR)
    for i in range(0, n, seg):  # sweep a band-pass upward
        k = i / n
        lo = 300 + 5000 * k ** 2
        y[i:i + seg] = bp(noise[max(0, i - 2048):i + seg], lo, lo * 1.8)[-len(y[i:i + seg]):]
    y *= (t / dur) ** 2.2
    sweep = np.sin(2 * np.pi * np.cumsum(220 + 660 * (t / dur) ** 2) / SR) * 0.25 * (t / dur) ** 2
    add(sfx, y + sweep, at, gain)


def whoosh(at, dur=0.45, gain=0.16, pan=0.0):
    n = int(dur * SR); t = t_of(n)
    shape = np.sin(np.pi * t / dur) ** 2
    y = bp(rng.standard_normal(n), 500, 4500) * shape
    add(sfx, y, at - dur * 0.55, gain, pan)


def impact(at, gain=0.6):
    n = int(2.6 * SR); t = t_of(n)
    boom = np.sin(2 * np.pi * np.cumsum(32 + 70 * np.exp(-t * 9)) / SR) * np.exp(-t * 2.2)
    air = lp(rng.standard_normal(n), 2500) * np.exp(-t * 3.0) * 0.35
    add(sfx, np.tanh(1.4 * (boom + air)), at, gain)


def tick(at, gain=0.09, pan=0.0, f=2400):
    n = int(0.06 * SR); t = t_of(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 90) + 0.4 * hp(rng.standard_normal(n), 4000) * np.exp(-t * 160)
    add(sfx, y, at, gain, pan)


def bell(notes, at, gain=0.08, decay=1.2):
    n = int(4 * SR); t = t_of(n); y = np.zeros(n)
    for m in notes:
        f = hz(m)
        y += (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 3)) * np.exp(-t * decay)
    add(sfx, y / len(notes), at, gain)


# --------------------------------------------------------------------------------------------------- the score
music = np.zeros((N, 2)); sfx = np.zeros((N, 2))
PROG = [  # (pad notes, bass root, arp tones) one per bar
    ([50, 53, 57, 60, 64], 38, [62, 65, 69, 72]),   # Dm9
    ([46, 50, 53, 57, 60], 34, [62, 65, 69, 70]),   # Bbmaj9
    ([53, 57, 60, 64, 67], 41, [60, 65, 69, 72]),   # Fmaj9
    ([48, 55, 60, 62, 67], 36, [62, 67, 72, 74]),   # Csus2
]
C = TL['cues']
FLIP_DARK = C['flipDark']
bars = int(np.ceil(DUR / BAR))
for b in range(bars):
    t0 = b * BAR
    notes, root, arp = PROG[b % 4]
    if t0 < 10:  # hook and tension: dark, filtered, closing in, a clock ticking under it
        if b == 0:  # cold open: three finished pages hit on the beat, then silence and an empty canvas
            for i, at in enumerate(C['cold']):
                kick(at, 0.62); clap(at, 0.1); bass(root + (0, 3, 5)[i], at, 0.42, 0.3)
                pad([62 + (0, 3, 5)[i], 69 + (0, 3, 5)[i], 74 + (0, 3, 5)[i]], at, 0.32, 2600, gain=0.12, attack=0.005, release=0.25)
            pad(notes, C['blank'], BAR - C['blank'], 360, gain=0.17, attack=0.6)
            for k in range(1, 4):
                if t0 + k * BEAT >= C['blank'] + 0.4: pluck(81, t0 + k * BEAT, gain=0.026, pan=-0.3, decay=14)
            continue
        pad(notes, t0, BAR, 360 + 80 * b, gain=0.17, attack=0.5)
        for k in range(4):
            pluck(81, t0 + k * BEAT, gain=0.026 + 0.004 * b, pan=-0.3, decay=14)
        if b >= 2:
            bass(root, t0, BAR * 0.95, gain=0.16)
    elif t0 < 38:  # DI at work: the groove opens at 10, fills out at 20, brightens in the light section at 28
        full = t0 >= 20
        bright = t0 >= 28
        pad(notes, t0, BAR, 2500 if bright else 1800 if full else 1100, gain=0.15)
        for k in range(4):
            kick(t0 + k * BEAT, 0.5 if full else 0.4)
            hat(t0 + k * BEAT + BEAT / 2, 0.05 if full else 0.033)
            if full and k in (1, 3): clap(t0 + k * BEAT, 0.12 if bright else 0.1)
            for e in range(2):  # eighth-note bass, root and octave
                bass(root + (12 if (k * 2 + e) % 4 == 3 else 0), t0 + k * BEAT + e * BEAT / 2, BEAT / 2 * 0.9, 0.24)
        for i in range(16 if full else 8):  # arp, ping-pong
            step = BEAT / 4 if full else BEAT / 2
            pluck(arp[i % 4] + (12 if bright and i % 8 >= 6 else 0), t0 + i * step, gain=0.05 if full else 0.042, pan=-0.45 if i % 2 else 0.45)
    elif t0 < FLIP_DARK:  # one bar of air before the sign-off
        pad(notes, t0, FLIP_DARK - t0, 3000, gain=0.13, attack=0.05, release=0.3)
        for i in range(6):
            pluck(arp[i % 4] + 12, t0 + i * BEAT / 2, gain=0.04, pan=-0.4 if i % 2 else 0.4, decay=8)
    else:
        break
# The resolve: F major 9 opening out, held to the end.
pad([53, 57, 60, 64, 67, 72], FLIP_DARK, DUR - FLIP_DARK - 1.5, 2400, gain=0.18, attack=0.25, release=3.0)
bass(41, FLIP_DARK, 5.5, gain=0.2)
for i, m in enumerate([72, 76, 79, 84]):
    pluck(m, C['tagline'] + i * BEAT / 2, gain=0.045, pan=-0.3 + 0.2 * i, decay=3)

# Sound design, keyed to the picture.
for i in range(15):  # the identical pages pop in
    order = ((i // 5) * 7 + (i % 5) * 3) % 15
    tick(C['slopGrid'] + order * 0.1, 0.05, pan=-0.6 + 0.08 * order, f=900 + 30 * order)
for at in (7.05, 7.95, 8.95):  # same template, same gradient, same guess
    tick(at, 0.1, f=520)
whoosh(C['blank'] + 0.05, 0.35, 0.12)
riser(7.4, 2.6, 0.13); whoosh(C['collapse'] + 0.4, 0.5, 0.1)
impact(C['mark'], 0.55); bell([74, 77, 81, 86], C['mark'], 0.08, 0.9)
whoosh(13.9, 0.5, 0.08)
for at in np.arange(C['typeStart'], C['typeEnd'], 0.055):  # typing the brief
    tick(at + rng.uniform(-0.012, 0.012), 0.03, pan=-0.15, f=rng.uniform(3500, 4500))
for i, at in enumerate(C['rows'] + [C['grid']]):  # each decision lands
    tick(at, 0.07, pan=0.35, f=2000 + 200 * i)
for i in range(13):  # wireframe boxes
    tick(C['wireStart'] + i * C['wireStep'], 0.04, pan=-0.3 + 0.05 * i, f=2600 + 40 * i)
whoosh(C['render'] + 0.3, 0.7, 0.12); riser(C['scan'], 1.2, 0.05)
for at in C['widths']:
    whoosh(at + 0.25, 0.5, 0.09, pan=rng.uniform(-0.3, 0.3))
for at in C['checks']:
    tick(at, 0.07, pan=0.3, f=3100)
riser(26.4, 1.6, 0.08)
whoosh(C['flipLight'] + 0.3, 0.8, 0.16); impact(C['flipLight'], 0.25)
for i in range(5):
    tick(C['boards'] + i * 0.12, 0.035, f=1700 + 90 * i)
for at in np.arange(34.6, 35.75, 0.05):  # the brief, typed into an assistant
    tick(at + rng.uniform(-0.01, 0.01), 0.025, pan=0.1, f=rng.uniform(3800, 4600))
for at in (36.05, 36.5, 36.85, 37.2):  # DI answers, step by step
    tick(at, 0.05, pan=-0.2, f=2900)
whoosh(37.75, 0.5, 0.08, pan=0.3)
for i in range(4):  # where it works
    tick(C['clients'] + 1.3 + i * 0.12, 0.04, pan=-0.4 + 0.25 * i, f=1500 + 120 * i)
riser(37.6, FLIP_DARK - 37.6, 0.12)
impact(FLIP_DARK, 0.6); whoosh(FLIP_DARK + 0.3, 0.8, 0.14)
bell([77, 81, 84, 88], C['lockup'] + 0.1, 0.08, 0.7)
whoosh(C['close'] + 0.6, 0.9, 0.07)  # the lockup folds away
bell([84, 89], C['close'] + 1.0, 0.06, 1.4)  # and closes back into the cursor
for k in range(3):
    tick(C['close'] + 1.5 + k * BEAT * 2, 0.03, f=2200)

music = reverb(music, 1.8, 0.22)
sfx = reverb(sfx, 2.4, 0.28)
fade = np.ones(N); fade[-int(3.0 * SR):] = np.linspace(1, 0, int(3.0 * SR)) ** 1.5
fade[: int(0.01 * SR)] = np.linspace(0, 1, int(0.01 * SR))

# --------------------------------------------------------------------------------------------- voice and ducking
vo = np.zeros(N); key = np.zeros(N)
for line in TL['vo']:
    x, sr = sf.read(os.path.join(HERE, 'public', 'vo', f"{line['id']}.wav"), dtype='float64')
    if x.ndim > 1: x = x.mean(axis=1)
    if sr != SR:
        x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    x = hp(x, 80)
    i = int(line['at'] * SR); x = x[: N - i]
    vo[i:i + len(x)] += x
    key[i:i + len(x)] = 1
# Smooth the duck: 60 ms in, 350 ms out.
a_in, a_out = np.exp(-1 / (0.06 * SR)), np.exp(-1 / (0.35 * SR))
g = np.zeros(N); s = 0.0
for i in range(N):
    k = key[i]
    s = a_in * s + (1 - a_in) * k if k > s else a_out * s + (1 - a_out) * k
    g[i] = s
duck = 10 ** (-11 * g / 20)

vo_st = np.stack([vo, vo], axis=1) * 1.0
mix = music * (duck * fade)[:, None] * 0.9 + sfx * (10 ** (-4 * g / 20))[:, None] + vo_st * 0.95
mix /= np.abs(mix).max() / 0.9
tmp = os.path.join(HERE, 'public', 'soundtrack.raw.wav')
sf.write(tmp, mix.astype(np.float32), SR)
out = os.path.join(HERE, 'public', 'soundtrack.wav')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), out], check=True)
os.remove(tmp)
print('wrote', out)
