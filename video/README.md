# The launch film

This folder is the source of the 47-second film on the landing page and in the README. It's plain React rendered by [Remotion](https://www.remotion.dev), so every frame is code you can change and re-render. Nothing here is a flattened video file you have to work around.

## Quick start

```bash
cd video
npm install
npm run studio          # live preview with a scrubber, hot reload on save
```

Ship a change:

```bash
node render.mjs         # master render + poster into out/
./finish.sh             # web cut, poster and README highlight into the site and assets/
```

Then commit `apps/studio/public/film/*` and `assets/di-film-highlight.webp`.

## Where things live

| File | What it holds |
|---|---|
| `timeline.json` | The one clock. Act boundaries, voice line start times and every animation cue, in seconds. Picture, voice and music all read it. |
| `src/Film.tsx` | The running order: which scene plays when, the two theme wipes, the HUD and the grain. |
| `src/scenes.tsx` | One component per act: `Hook`, `Tension`, `Turn`, `Canvas` (think and build), `Range`, `AnyAI`, `Sign` (the end card). |
| `src/kit.tsx` | Shared pieces: brand colours (`DARK`, `LIGHT`, `BRAND`), fonts, the `Mark`, easing helpers (`prog`, `useSpring`), dots, rulers and selection boxes. |
| `src/Root.tsx` | Composition size, frame rate and length. |
| `vo/script.json` | The voice-over lines. |
| `audio/soundtrack.py` | The synthesised score. It reads `timeline.json`, so hits land on the cues. |
| `public/shots/` | Real DI output used in the film (pages, posts, decks). |
| `public/fonts/` | Host Grotesk and Geist Mono, loaded before any frame renders. |
| `render.mjs` | Renders the film and the poster. |
| `finish.sh` | Compresses the web cut, copies the poster and builds the README highlight. |

## Common edits

**Change a line of copy on screen.** Find the text in `src/scenes.tsx` and edit it. Preview in the studio.

**Move when something happens.** Change its cue in `timeline.json` (for example `"tagline": 41.6`). Scenes read cues by name through `CUE`, so you rarely touch the components. If you move a voice line, re-run `npm run audio` so the music follows.

**Change the voice-over.** Edit `vo/script.json`, then:

```bash
npm run voice           # writes public/vo/*.wav with the free local voice
npm run audio           # rebuilds public/soundtrack.wav with voice and music mixed
```

Check each line still fits its act. If a line runs long, push the next `vo` entry and its act later in `timeline.json`.

**Make the film longer or shorter.** Change `seconds` in `timeline.json` and `durationInFrames` in `src/Root.tsx`, then update `FILM_SECONDS` in `apps/studio/components/landing/Film.tsx` so the play pill shows the right time. `finish.sh` prints the final length to check against.

**Swap a design shown in the film.** Drop a new image into `public/shots/` and point the scene's `Shot` (or the `src` in its list) at `shots/<name>`.

**Change the poster.** The poster is the finished end card, taken 0.9 s before the close cue. Change `POSTER_FRAME` in `render.mjs`, or run `node render.mjs --poster` after editing the `Sign` scene.

## Checking your work

```bash
node render.mjs --still 300,900,1320     # single frames as PNGs in out/
node render.mjs --frames 1200-1410       # a short preview.mp4 of a range
```

Frame number = seconds × 30.

## House rules

- **Keep it evergreen.** No dates, version numbers, model names, prices, timings or counts in the picture or the voice. They go stale and the film can't be patched in place.
- **Use real output.** Everything shown as "made by DI" should be something DI actually made.
- **Centre by layout, not by numbers.** The end card centres the lockup from its own width (see the note in `Sign`), so it stays centred if the font or wording changes. Avoid fixed pixel widths for text.
- `public/soundtrack.wav` and `out/` aren't committed. `npm run audio` and `node render.mjs` recreate them.
