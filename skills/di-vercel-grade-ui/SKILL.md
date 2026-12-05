---
name: di-vercel-grade-ui
description: Vercel-grade interface craft with DESIGN INTELLIGENCE - the details that make developer-tool and SaaS interfaces feel precise, in the style of Vercel and Geist - a calm monochrome base with one accent, Geist/Geist Mono type, dense but breathable layout, hairline borders, keyboard-first interaction, honest loading and empty states, instant feedback, forms that never lose input, copy that is short and exact, dark mode done properly, and zero layout shift. Use when the user asks for a Vercel-like, Linear-like or Geist-style UI, a dashboard or developer tool that feels premium, interface guidelines, or "make this UI feel professional".
license: Proprietary (owner's private repository)
compatibility: Any web stack. Geist and Geist Mono are free (SIL OFL) on Google Fonts and npm (`geist`). Pairs with di-ux-principles, di-layout-qa and di-react-animation.
---

# DI Vercel-grade UI

Premium developer UI is mostly restraint plus a thousand small correct decisions. Nobody notices any single one; everyone notices when they're missing.

## 1. Visual system

- **Colour**: neutral greys do 95 % of the work. One accent for primary actions and focus. Status colours (blue info, green success, amber warning, red error) only for status. Build a 10-step grey scale per theme; background `gray-1`, subtle surfaces `gray-2`, borders `gray-4`/`gray-5`, secondary text `gray-9`, text `gray-12`.
- **Borders over shadows**: 1 px hairlines (`rgba(255,255,255,.08)` dark, `rgba(0,0,0,.08)` light) separate everything. Shadows only for floating layers (menus, dialogs, toasts), and those get both a border and a shadow.
- **Type**: Geist for UI (14 px base in apps, 16 px on marketing), Geist Mono for code, IDs, numbers in tables, keyboard hints and eyebrow labels. Weights 400/500/600 only. Tight headings (`letter-spacing: -0.02em` at 32 px+).
- **Radius**: 6 px controls, 8-12 px cards, full pill only for badges and filters.
- **Density**: 32 px controls in dense tools, 36-40 px elsewhere. 8 px grid. Tables with 40-44 px rows.

## 2. Interaction rules

- Every action gives feedback within 100 ms: pressed state, spinner inside the button (keep width), or optimistic result.
- Buttons show their loading state in place, disabled while pending, and keep their label width (no jump).
- Hover reveals, never hides. Anything only visible on hover must also be reachable by focus.
- Keyboard: `⌘K` command menu for any app with more than ~10 actions. `Esc` closes the top layer. Arrow keys move in lists and menus. Visible focus ring (2 px accent outline, 2 px offset) on everything focusable, only for keyboard (`:focus-visible`).
- Links look like links in prose; nav and buttons don't need underlines.
- Destructive actions: confirm with the object's name typed or a second explicit click, never a vague "Are you sure?".
- Copy-to-clipboard: icon swaps to a check for 1.5 s.
- Long work: show progress steps with what's happening ("Building", "Deploying"), logs available, cancel available.

## 3. States (all of them, every time)

| State | Pattern |
|---|---|
| Empty | what this is, why it's empty, one primary action. Small illustration or icon, no stock art |
| Loading | skeletons with the real layout; delay 150 ms before showing |
| Partial | show what you have, mark what's pending |
| Error | what happened, why if known, what to do, retry button; never a raw stack trace |
| Success | quiet confirmation (toast or inline check), never a modal |
| Disabled | explain why on hover/focus via tooltip |

## 4. Forms

- Labels above inputs, always visible (no placeholder-as-label).
- Validate on blur, re-validate on change after the first error. Errors under the field in red text with an icon, linked via `aria-describedby`.
- Never clear input on error. Keep drafts on navigation away.
- Submit with `Enter`; multi-line fields submit with `⌘Enter`.
- Correct input types and `autocomplete` values. Mono font for tokens, keys and IDs.

## 5. Layout and performance

- No layout shift: reserve space for images (width/height or aspect-ratio), async content (skeleton of the right size) and fonts (`font-display: swap` + size-adjusted fallback, or `next/font`).
- Sticky headers 56-64 px with a hairline that appears on scroll.
- Content max-width ~1200 px for marketing, full width with sidebars for apps; tables scroll horizontally inside their card, never the page.
- Numbers right-aligned in tables with `tabular-nums`.
- Interactions under 100 ms, route changes under 300 ms perceived (prefetch on hover/viewport).

## 6. Copy

- Sentence case everywhere. Verbs on buttons ("Deploy", "Add domain"), not "Submit" or "OK".
- Short, exact, no exclamation marks, no "Oops". Errors name the thing: "Domain example.com is already in use."
- Numbers with units and real formatting (`1,284 requests`, `3.2 s`).
- Mono for anything a user might copy.

## 7. Dark mode

- Not inverted light mode: dark surfaces get lighter as they elevate (gray-1 page, gray-2 card, gray-3 popover).
- Reduce pure white text to ~93 % for long reading; keep headings full.
- Accent colours shift lighter/less saturated in dark to keep contrast and avoid glow.
- Test both themes for every state.

## 8. Marketing pages in the same voice

- Black or white canvas, one gradient or glow moment (hero), crisp product screenshots or live demos instead of illustrations.
- Grid lines and subtle noise as texture. Monospace eyebrows. Big tight headlines, short subheads.
- Social proof as real logos and real numbers; code snippets that actually run.

## 9. Ship check

Tab through the whole page. Try every action with slow 3G throttling. Toggle the theme. Zoom to 200 %. Run `di_audit_design`. If anything jumps, flashes, loses input or can't be reached by keyboard, it's not done.
