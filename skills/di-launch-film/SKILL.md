---
name: di-launch-film
description: Writing and directing a 30-60 second product launch film with DESIGN INTELLIGENCE - the five-act structure (hook, tension, reveal, proof, sign-off), voiceover scripts timed in words per second, beat sheets, shot lists, on-screen type rules, music and sound, pacing, captions, aspect ratios and deliverables for a landing page, README, X, LinkedIn and Reels. Use when the user wants a launch video, promo video, product film, teaser, sizzle reel, explainer or "a video for my landing page", before building it with di-remotion-video or di_motion_video.
license: Proprietary (owner's private repository)
compatibility: Tool-agnostic planning. Build with di-remotion-video (Remotion, React) or DI's di_motion_video (HTML to MP4).
---

# DI launch film

A launch film sells one feeling and one fact. The feeling is in the motion and music; the fact is in the voiceover. If the viewer can't repeat the fact after watching, the film failed.

## 1. Five acts (45 s template)

| Act | Time | Job | Picture | Voiceover |
|---|---|---|---|---|
| 1. Hook | 0-4 s | stop the scroll | one striking image or motion, the brand's signature | one short line, a question or a claim |
| 2. Tension | 4-12 s | the old way hurts | the mess, sped up, slightly desaturated | name the pain in the viewer's words |
| 3. Reveal | 12-24 s | the product changes it | the product doing the job, real UI, fast but legible | what it does, in one sentence per beat |
| 4. Proof | 24-38 s | believe it | outputs, numbers, range, logos | specifics: counts, speed, formats |
| 5. Sign-off | 38-45 s | remember and act | logo lockup, URL, one CTA | brand line + CTA |

30 s: compress acts 2 and 4. 60 s: add a second reveal beat and a short "how it works" between 3 and 4.

## 2. Voiceover

- Speed: 2.3-2.6 words per second for clarity. A 45 s film holds ~95-110 words including pauses.
- Write for the ear: short sentences, concrete nouns, no lists of more than three.
- Leave 0.4-0.8 s of silence between acts; let the picture breathe on the reveal.
- One voice, warm and confident, slightly slower than conversation. Free and offline: Kokoro TTS (Apache 2.0) via `di-remotion-video/scripts/voiceover.py`.
- Time the picture to the voice, not the other way round: generate VO first, read the word timings, then cut.

Script skeleton:

```
HOOK      Every brief deserves a designer.
TENSION   Most AI tools start typing. You get the same template as everyone else.
REVEAL    <Product> starts thinking. It reads your brief, picks a direction, solves the colour and type...
PROOF     Websites, brands, posts and decks. Checked at every screen size. Exported anywhere.
SIGN-OFF  <Brand>. <Brand line>. Free at <url>.
```

## 3. Picture rules

- Every shot is legible in 1.5 s: one focal point, big type, real UI scaled up (crop to the part that matters).
- On-screen words: max 6 per card, display font, tight tracking, held at least 1.2 s.
- Use the brand system: palette, type, logo motion, the signature shape (orbit, lens, contour, grid).
- Camera language: slow push-ins on UI (scale 1 to 1.06), quick whip or mask transitions between acts, never random spins.
- Transitions carry a shape: the same element (a ring, a line, a cursor) travels through cuts, so the film feels like one take.
- End card holds 2.5-3 s with the URL.

## 4. Sound

- Music: one track, tempo 100-124 BPM, builds at the reveal, drops under the sign-off line. Duck music 10-14 dB under the voice.
- Cut on beats: act changes land on bar lines; small UI events land on beats.
- Sound design: soft UI clicks, whooshes on transitions, a low hit on the logo. Subtle; voice first.
- Loudness: -14 LUFS integrated for web, true peak under -1 dBTP.

## 5. Captions and access

- Burned-in captions for social cuts (people watch muted); a `.vtt` file for the landing page player.
- The landing player starts muted on click-to-play or plays with sound only after an explicit click. Never autoplay with sound.
- A transcript below the film for SEO and accessibility.

## 6. Deliverables

| Where | Format |
|---|---|
| Landing page | 1920x1080 MP4 (H.264, CRF 20-24, under 15 MB), poster JPG/WebP, VTT captions |
| README / GitHub | 8-12 s silent highlight as GIF/WebP (under 8 MB) linking to the full film |
| X / LinkedIn | 1920x1080 or 1080x1080 with captions |
| Reels / Shorts / TikTok | 1080x1920 re-framed, captions in the safe zone |

## 7. Review checklist

- Mute test: does the story read with captions alone?
- Blind test: play only the audio. Is the fact clear?
- Freeze-frame test: pause anywhere; is the frame well composed?
- Brand test: cover the logo. Is it still unmistakably this brand?
