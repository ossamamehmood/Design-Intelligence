---
name: di-remotion-video
description: Building launch films, promos, product demos and motion graphics in code with Remotion (React) the DESIGN INTELLIGENCE way - voice first (free offline Kokoro TTS voiceover with phrase timings), one shared timeline.json for picture, voice and music, a synthesised score with ducking and -14 LUFS loudness, a brand-shape "carrier" that travels through every cut, word-by-word kinetic type, real product UI in browser and phone frames, contact-sheet QA from stills, and deliverables (MP4, poster, captions, README GIF, vertical cut). Ships a working 42 s example film in video/. Use when the user wants a Remotion video, a launch or promo video with voiceover, an animated product film, a sizzle reel, or "a video for my landing page or README".
license: Proprietary (owner's private repository)
compatibility: Remotion 4 (free for individuals and companies of up to 3 people; larger companies need a Remotion company licence), Node 18+, Chromium or chrome-headless-shell, ffmpeg. Voiceover needs Python 3.10+ with kokoro-onnx and soundfile (Kokoro-82M is Apache 2.0). No API keys. Plan the story first with di-launch-film.
---

# DI Remotion video

A film is three tracks on one clock: voice, picture, music. Get the voice right first, then cut the picture to it, then score both. Everything here runs offline and free.

## 0. Start from the worked example

`video/` in this repo is a finished 42 s launch film (DI's own). Copy it, keep the plumbing, replace the scenes.

```
video/
  vo/script.json        lines of voiceover, one id per line
  timeline.json         fps, bpm, when each VO line starts, act boundaries (seconds)
  audio/soundtrack.py   music + sound design + VO mix, ducking, loudnorm -14 LUFS
  src/kit.tsx           brand tokens, fonts, easing, Words, Lens, Contours, Browser, Phone, Grain
  src/scenes.tsx        one component per act, all timed in film seconds
  src/Film.tsx          stacks the acts with small overlaps, plus HUD, vignette, grain
  render.mjs            film, stills (--still 45,200,...) and previews (--frames 0-120)
```

```bash
cd video && npm install
npm run voice    # Kokoro TTS -> public/vo/*.wav + voiceover.json (durations)
npm run audio    # score + mix -> public/soundtrack.wav
node render.mjs --still 60,240,420,600   # check frames before a full render
node render.mjs  # out/launch-film.mp4
```

## 1. Voice first

- Write the script with di-launch-film (five acts, 2.3-2.6 words per second, about 100 words for 45 s).
- `skills/di-remotion-video/scripts/voiceover.py script.json out_dir --voice af_heart` renders each line to a WAV and reports its length. Voices: `af_heart` and `af_bella` (warm, US), `am_michael`, `am_fenrir`, `am_puck` (US male), `bm_george` (UK male). The model (~310 MB) downloads once to `~/.cache/kokoro`.
- Lists read better as separate sentences ("Websites. Brands. Decks.") because the model pauses at full stops, which gives you cut points.
- Find phrase boundaries inside a clip by scanning RMS in 10 ms windows for gaps over 50 ms. Put those absolute times in comments next to the scene that uses them.
- Place lines in `timeline.json`, leaving 0.4-0.8 s between acts. Land act changes on bar lines (at 120 BPM a bar is 2 s, so act boundaries at even seconds feel musical).

## 2. Picture rules

- **Time in film seconds, not local frames.** Every helper takes absolute seconds (`prog(frame, 12.7, 0.5)`), so you can read a scene against the timeline without arithmetic. Wrap each act in a window (`<Win from={12.42} to={17.45}>`) that overlaps its neighbours by 0.1-0.2 s for transitions.
- **One carrier shape.** Pick the brand's signature (DI uses the lens: ring plus pupil) and let it travel: it draws on in the hook, becomes the dot everything collapses into, explodes into the reveal, sits at the centre of the orbit, and resolves into the logo. Cuts feel like one take.
- **Kinetic type**: words rise 0.55 em out of a 14 px blur with 50-120 ms stagger. One gradient or accent word per line. Max six words per card, held at least 1.2 s.
- **Real UI, framed.** Screenshots of real output in `Browser` and `Phone` frames, scrolling slowly, with annotation boxes (mono labels) that appear on beats. Never fake UI with grey bars except when showing the "before".
- **Depth**: a slow push (scale 1 to 1.06 per act), soft glows behind focal points, grain at 6-8 % overlay, a vignette. Layer foreground cards over background frames with real shadows.
- **Transitions**: dive into the carrier (scale 5x with blur), whip (translateX 260 px + 10 px blur in 0.3 s), or slide-up cut with blur for beat montages. Pick two kinds and repeat them.
- **Springs** for things that arrive (`damping 12-18, stiffness 120-160`), bezier `(.16,1,.3,1)` for reveals, `(.7,0,.84,0)` for exits.
- **Hooks rule**: `useSpring`/`useCurrentFrame` only at component top level or in fixed-length maps.

## 3. Sound

`audio/soundtrack.py` is a small synth with numpy and scipy: detuned-saw pads through a low-pass that opens at the reveal, sine bass with soft saturation, kick, offbeat hats, claps, a ping-pong pluck arp, noise risers, whooshes, impacts, UI ticks and a bell chord on the logo. It then:

1. loads the VO clips at their `timeline.json` times,
2. ducks music 11 dB under the voice (60 ms attack, 350 ms release) and sound effects 4 dB,
3. adds a short convolution reverb,
4. runs `ffmpeg loudnorm=I=-14:TP=-1.5` so the web mix lands at -14 LUFS.

Change the progression, tempo and cue times; keep the ducking and loudness steps. Check the mix visually with `showwavespic` and `showspectrumpic` if you can't listen.

## 4. QA from stills

Render 10-15 stills across the film (`node render.mjs --still ...`), tile them into a contact sheet and look for: text over busy backgrounds, elements off-centre, two things animating in the same spot, empty frames, type that overflows its frame. Fix, re-render stills, then render the film. Also run the di-launch-film review checklist (mute test, freeze-frame test, cover-the-logo test).

## 5. Rendering

- In containers and CI, point Remotion at an installed browser: `REMOTION_BROWSER=/path/to/chrome-headless-shell` (the example also auto-detects Playwright's). Use `chromiumOptions: { gl: 'swangle' }` for CSS filters and SVG blur without a GPU.
- Fonts: ship TTFs in `public/fonts` and load them with `@remotion/fonts` `loadFont` inside `delayRender`, so frames never render with fallback fonts.
- H.264, CRF 20, yuv420p, AAC 192k. A 42 s 1080p film with real screenshots comes out around 10-20 MB.

## 6. Deliverables with ffmpeg

```bash
# web version under 15 MB, fast start
ffmpeg -i out/launch-film.mp4 -c:v libx264 -crf 24 -preset slow -movflags +faststart -c:a aac -b:a 160k film.mp4
# poster from the sign-off
ffmpeg -ss 38 -i out/launch-film.mp4 -frames:v 1 -q:v 3 poster.jpg
# silent README highlight (WebP or GIF, 10 s, 960 px)
ffmpeg -ss 9.5 -t 10 -i out/launch-film.mp4 -vf "fps=15,scale=960:-1:flags=lanczos" -loop 0 -c:v libwebp -quality 70 highlight.webp
```

Write a WebVTT caption file from the same `timeline.json` phrase times, and put a transcript under the player on the page.

## 7. Licence note

Remotion is free for individuals, non-profits and companies with up to 3 people. Bigger teams need a company licence from remotion.dev before rendering commercially. If that's a blocker, DI's `di_motion_video` tool renders HTML/CSS animation to MP4 with no licence requirement.
