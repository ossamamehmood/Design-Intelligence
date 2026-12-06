---
name: di-landing-pages
description: The landing page playbook from DESIGN INTELLIGENCE - one promise per page, hero patterns (live product demo, product film, statement, split photo, immersive), a section library with when to use each (proof bar, problem, how it works, bento, evidence, comparison, use cases, pricing, FAQ, final CTA), copy formulas that stay specific, conversion rules, motion choreography, and a launch checklist. Built from studying top 2026 product sites and DI's own shipped work. Use when the user wants a landing page, homepage, product or launch page, waitlist, SaaS or AI product site, or asks to make a landing page convert or look world class.
license: MIT
compatibility: Framework-free guidance; DI Studio composes landing pages from it automatically. Pairs with di-web-design, di-react-motion-kit, di-scroll-motion, di-launch-film and di-layout-qa.
---

# DI landing pages

A landing page makes one promise and proves it, in order, until the reader believes it. Every section either moves the promise forward or gets cut.

## 1. Before layout: the brief in five lines

1. **Who** exactly (role + situation), not "businesses".
2. **The before**: the specific pain in their words.
3. **The after**: the outcome, measurable if possible.
4. **The proof**: the strongest evidence you actually have (numbers, logos, a live demo, a film).
5. **The ask**: one primary action. Everything else is secondary.

Write the hero headline from line 3, the subhead from lines 1+2, the hero visual from line 4.

## 2. Hero patterns

| Pattern | When | Must have |
|---|---|---|
| Live product demo | software you can show working | the product doing the real job in a window: typing, results appearing, numbers changing. Not a static screenshot |
| Product film | the value needs a story or a sequence | a 30-60 s film card with a play button and duration ("Watch the film 0:54"), poster frame that reads without playing |
| Statement | a strong idea, brand-led company | a huge, tight headline; one visual signature (shader, type, photo) |
| Split photo | physical product, place, food | a real, specific photo; copy on the left, image right, a floating proof badge |
| Immersive | experiences, hospitality, events | full-bleed image or video with a contrast scrim; copy bottom-left |
| Input-first | a tool with a single input | the input IS the hero (email checker, URL analyser, prompt box) with sample values |

Headline: 4-9 words, benefit or sharp idea, one highlighted phrase. Subhead: 1-2 sentences, who + how. CTA: verb + object ("Start tracking free", "Verify an email"). Under the CTA: one line that removes risk ("Free up to 5,000. No card.").

## 3. Section library

Order below is a good default; reorder by what the reader doubts most.

1. **Proof bar**: logos or one number under the hero. Real or clearly sample.
2. **Problem / before**: the mess they live in, shown, not described (scattered notes, a red error, a bounced email list). Short.
3. **How it works**: 3 steps max, each with a real UI fragment. Or a timeline that follows one unit of work through the product (HourPath-style "one hour, one path").
4. **Bento of capabilities**: 4-6 cells, one big hero cell, each cell shows the feature working (mini UI, live counter, before/after). No icon-plus-paragraph grids.
5. **Evidence**: concrete examples with inputs and outputs ("Every answer comes with its reason"). Screens, logs, comparisons, numbers with sources.
6. **Comparison**: honest table against the old way or alternatives; 5-8 rows; don't fake competitor flaws.
7. **Use cases / audiences**: tabs or cards per role, each with a specific scenario.
8. **Testimonials**: 2-3 specific quotes with full names and roles; a quote names a result.
9. **Pricing**: 2-3 plans, one featured, the free tier explicit, annual toggle only if real.
10. **FAQ**: the real objections (privacy, price, switching, limits). 5-8 items.
11. **Final CTA**: restate the promise in new words, same primary action, the risk remover again.
12. **Footer**: product, company, legal, status; small brand sign-off.

## 4. Visual direction

- Pick one signature: a shader sky, a product film, a giant kinetic headline, a living contour map. Repeat it in the final CTA so the page closes the loop.
- Real UI over illustrations. Build mini product fragments in HTML/CSS so they stay sharp and can animate.
- A gutter element (timestamps, step numbers, a progress line) gives long pages rhythm.
- Mono labels for technical precision; display type with tight tracking for headlines; 60-70 ch body.
- Dark pages: one gradient family, glows behind product windows, hairline borders. Light pages: warm off-white, one accent, ink-black type.

## 5. Motion choreography

- Load: headline words rise (40-80 ms stagger), then subhead, CTA, visual (total under 1 s).
- Scroll: each section reveals once; the product window tilts back to flat; numbers count up; one pinned "how it works" sequence at most.
- Hover: buttons lift 1-2 px, cards light at the pointer.
- The film plays only on click, with captions and sound off by default.
- Everything has a reduced-motion and still-frame version (di-scroll-motion, di-react-motion-kit).
- Every paused frame should look like a poster. Motion amplifies a composition; it never rescues one.
- The first frame after load is the best frame of the page, not a warm-up.
- If the background changes on scroll, all text colour follows it through one variable, and every state stays readable to the very end of the page.
- Fixed UI (nav, corner labels, a sound toggle) never collides with content. Over imagery, use a scrim or `mix-blend-mode: difference`.
- The native cursor stays visible. On touch, nothing depends on hover.

## 6. Copy rules

- Specific nouns and numbers from the brief. Never make up offers, prices, hours, addresses, stats, ratings or testimonials (see di-copywriting). When the brief is thin, sell with what the business does and how it works.
- No stock words: unlock, empower, seamless, elevate, revolutionize, cutting-edge, next-gen, world-class.
- One idea per section title. Titles under 9 words.
- Buttons say what happens. "Get started" is the last resort.

## 7. Conversion checklist

- Primary CTA visible in the first viewport on 390 px and 1440 px, repeated after proof and at the end.
- Load under 2.5 s LCP on 4G; hero visual never blocks the headline.
- Forms: one field if possible; inline validation; success state on the page.
- Trust: privacy line near any input, real contact, status/security links in the footer.
- Analytics events on CTA clicks and film plays.

## 8. Launch checklist

- OG image (1200x630) and favicon set; title under 60 chars, description under 155.
- Film: MP4 H.264 + poster, under 15 MB, captions file.
- Mobile pass at 390 px; no horizontal scroll; tap targets 44 px.
- Run DI's layout audit (`npm run layout` in DI Studio or `di_audit_design`) and fix every finding.
- Ask: cover the logo. Could this page be anyone's? If yes, the signature is missing.

## 9. Judge it like a jury

Score your own page the way an awards jury would: design, usability, creativity and content, each starting at 6 out of 10. Every point above 6 has to be earned by something you can point at in a screenshot. Feedback is specific ("at 390 px the headline wraps to five lines; drop it to 14vw"), never vague ("the type needs work"). If you made the page in this conversation, say the score isn't independent.

Sources: sections 5 and 9 draw on juliobsz/skills (`awwwards`, `jury`) and Nyx-abu/awwwards-ui-skill (MIT), vendored in `external-skills/`.
