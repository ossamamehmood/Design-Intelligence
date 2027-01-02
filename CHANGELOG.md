# Changelog

## 3.9.0

### Free models
- FLM joins the free pool. It needs no key. It is a community service with no published terms, so the Studio ranks it below the established ones and names it on the privacy page. Turn it off with `DI_FREE_DISABLE=flm`. In testing it made a social post but not a long landing page.
- Requests now say they come from DI Studio.

### Measurement
- The model measurement ran into its own daily design allowance and recorded the models after that as broken. The allowance is now lifted for the measurement, and such replies are never recorded.

## 3.8.1

### Free models
- One keyless model answering "payment required" or "sign in" rested its whole provider for up to 6 hours. It now rests only that model, for 15 minutes or as long as the provider says.
- The model measurement no longer records a model as broken when it was never called.

### Maintenance
- 11 more vetted skills from MengTo/Skills and oil-oil/oil-ui (905 in the library). Remotion 4.0.552.

## 3.8.0

Refining edits your design instead of replacing it, one connector link works across AI apps, and the Studio is simpler.

### Refine
- A refine now patches the page you have and keeps its own colours and type. A change that would lose most of the page is rejected and tried again.

### Connector
- New short address: `https://di-studio.vercel.app/mcp`. The old `/api/mcp` keeps working.
- OAuth sign-in discovery for apps that require it, and discovery files so agents can find the server from the website.
- Every connector design gets a `design_id`, a preview link and an edit link. New `get_design` tool.

### Studio
- The right panel has three tabs: Design, Check and Export. The Export menu moved into it.
- New `.di` design file: download it, and open it again later with its history.

### Learning
- A refine no longer counts against a design. Automatic scores are graded, ratings and exports weigh more than them, and bare page structures are not remembered.

### Maintenance
- Dependency updates and fixes for the node-semver and ws alerts. Studio now needs Node 22.19 or newer.
- 8 more vetted skills (894 in the library). Project memory for agents in `memory/`.

## 3.7.0

Moving designs can be paused, every page has a real title, and the landing shows the sites DI built as they are today.

### Design quality
- **A pause button for looping motion.** Pages with animations that never stop failed the accessibility check, because people who get dizzy or distracted by motion had no way to stop it. The layout guard now adds a "Pause motion" control to any page that loops without one. It stays out of sight until someone tabs to it, so the design looks the same, and one key press pauses every animation on the page. If the visitor's device asks for reduced motion, the page starts paused.
- **Every long page gets a real title.** Many generated pages and posters set their headline in a big styled paragraph instead of an h1, so screen readers and search engines saw a page with no title. The guard now turns the largest headline near the top into an h1 and copies its look exactly (font, size, weight, spacing, colour), so nothing on screen changes.

### Landing
- **Live sites shown live.** In "Scroll the pages it built", a live site now shows as the running site itself, at desktop width, as soon as its headers allow framing by DI's page (checked every hour). Until then it keeps its full-page screenshot, which is now re-taken every 3 hours instead of once a day; the page always reads the newest copy (cached for at most 5 minutes), and the bundled backup copies are current too.

## 3.6.2

Every word on a design is readable: big enough on a phone, clear against its background, and never hidden by a menu.

### Design quality
- **Text big enough to read on a phone.** Social posts, stories, thumbnails, covers and posters often set captions and labels at 11 to 14 px on a 1080 px canvas, which is about 4 px once the post is shown on a phone. Each graphic format now has a readable floor (22 px for a post, 24 px for a story, 18 px for a poster), and the layout guard raises smaller lines to it, or halfway when the full size does not fit. Items in a list grow together, and a raise that would push text off the canvas, out of its box or onto other text is taken back. On 58 saved graphics, lines under the floor went from 118 to 15, with no new spills.
- **Every word readable.** Low-contrast text was the audit's most common note after empty space: pale grey captions, labels and nav links that fail WCAG AA. The layout guard now fixes it inside the design itself, so the preview, exports and published pages all get it: text that fails AA on a solid background moves to the nearest colour of the same hue, toward black or white, that passes. It only acts where the background is certain. Text on a photo, a gradient, a blend or another layer (a card or shape behind it) is left as the designer made it, and so is gradient text. On 16 saved designs re-guarded both ways, the rendered audit went from 81.3 to 86.6 on average, nine improved and none got worse.
- **Colours in any format.** The audit and the contrast fix read colours by painting them on one pixel, so `oklch`, `lab` and `color()` backgrounds and text, which modern CSS uses more and more, are measured correctly. Before, an `oklch` background was read as transparent, and an `oklch` text colour was skipped.
- **A closed menu is not a broken page.** Many landing pages park their phone menu just off the right edge of the screen until it is opened. The Studio's check counted those hidden links as text cut off the canvas and the page as scrolling sideways, both serious, so DI ran its automatic fix pass on a page that was fine. The check now treats a fixed panel parked wholly off-screen as hidden, and reports sideways overflow only when the page really scrolls sideways. On the landing page that showed it, the audit went from 41 to 69; on 15 other saved designs nothing changed, and a row that really is too wide is still reported.

## 3.6.1

The strongest free models now write your design.

### Design quality
- **Weak models stop winning the race.** DI races two or three free models for each design and keeps the best. The fastest free model was also the weakest, and it won about a third of races by finishing first while the stronger models were still writing. Its designs scored lowest in every format. A free model that measures far below the rest (by DI's daily model test, or by di-bench) now only takes a lane when no stronger model is left to try, so it stays a fallback and never blocks a design.
- **Measured.** On di-bench's 30 briefs against 3.6.0, run on the same briefs at the same time with both servers fresh, the average went from 67.6 to 74.3 and the critic from 4.5 to 5.6 out of 10. Weak models wrote 11 of 30 designs on 3.6.0 and none on 3.6.1. Logos (46 to 78), decks (61 to 74.5) and stories (65 to 81.7) gained most. A design takes about 15 seconds longer on average, because the stronger models write more.
- **Tried and dropped.** Making the race wait longer for a stronger model, when every design so far was weak, cut the weak model's wins only from 10 to 8 of 30 and lowered the average, so it did not ship.

## 3.6.0

Designs keep their words whole, decks keep every slide in view, and wide formats stop leaving half the frame empty.

### Design quality
- **Decks stay decks.** A model sometimes wrote its own slider script for a pitch deck: every slide placed on top of the others and shifted sideways, with all but the first faded out. In the Studio, to the critic and in every export, seven of eight slides were off-canvas. The layout guard now keeps slides stacked top to bottom whatever a script does to them. On the test deck that did this, the rendered audit went from 16 to 51.
- **Slides fit sideways too.** A slide with a row wider than the slide (a 3,260 px timeline on a 1,920 px slide) ran off its right edge. The guard now wraps rows like that inside the slide, and scales a slide that still runs over to fit its frame (never below 75%). On that deck the audit went from 65 to 76.
- **Wide frames use their width.** The critic's most common note on slides, thumbnails, link previews and the first screen of a page is "the right half is empty". The Studio's check now measures, column by column, how much of a wide frame holds anything, and flags a one-sided empty column over a third of the width. A logo, a nav row or a page number covers too little height to hide one, and centred layouts with even margins pass. A serious one goes to DI's automatic fix pass, which fills it with the design's own visual. The format briefs for landing pages, decks, dashboards and app screens now ask for full-frame compositions from the start.
- **App screens aren't marked down for scrolling.** A dashboard or app screen whose main panel scrolls was reported as "text cut off" for rows you can scroll to. The check now skips text inside a panel that scrolls. A page that locks itself to the window height with content below it can now scroll to that content.
- **Big headings keep their words whole.** A headline like "RECEIPTS THAT MATCH THEMSELVES" could come out as "THEMSELV / ES", because the guard lets long words wrap so they never spill off a phone screen. The guard now looks for a display heading with a word broken across two lines. If the heading's percentage width is the cause (90% of a column sized by the heading itself is always short of its own longest word), that limit goes; otherwise the heading shrinks in small steps until every word fits, and is left as it was if neither works. Breaks at a hyphen ("data- / heavy") are normal and stay. On ten fresh decks, posts and posters the rendered audit went from 74.9 to 75.6, and on the showcase pages nothing changed.
- **Slides keep all their copy.** A deck slide, carousel card or ad whose copy ran taller than the slide was cut off at its bottom edge: the cover of a test deck lost its intro line and its button, and one slide ran 1549 px into a 1080 px frame. The layout guard now checks every slide. It shrinks that slide's display type in steps first, and if the copy still doesn't fit, scales the whole slide down inside its own size (never below 75%). On that deck the rendered audit went from 62 to 76; across ten fresh decks, posts and posters it went from 74.9 to 77.0.
- **Posters and posts use their canvas.** The critic's most common note on posters, posts and stories is a small headline lost in a big empty band. The layout guard now measures the biggest empty band on a portrait canvas. When it's over a fifth of the height, the display type grows in steps, keeping only steps where the band shrinks, nothing runs off the canvas, no word splits and no text lands on other text. If the band doesn't shrink by at least five points, everything goes back. On 13 fresh and earlier designs the step changed 9; on those the vision critic went from 4.33 to 4.67 out of 10, and the rendered audit rose on three (72 to 79, 86 to 100, 86 to 100).
- **Measured against 3.5 on the same briefs.** On 12 fresh designs (pages, decks, dashboards, app screens, thumbnails, a link preview and an email), re-checked with and without the new guard, the rendered audit averaged 82.1 against 78.5. On the full bench, run side by side against 3.5 with DI's automatic fix pass on both, designs written by the same model on both sides came out level: score +0.2, audit +0.8, critic −0.1 over 13 pairs. Overall scores were 69.1 against 71.1, a gap that follows which free models each side drew (a dashboard from a weaker model scored 47 against 72). So this release fixes real breakage without making designs worse, but the critic's rating of free-model designs stays around 5 out of 10. A first run was thrown out because one server had already learned to favour a weaker model. Results are in `apps/studio/bench/results/3.6-ab*.json`.

### Tools
- **The bench can score what people see.** `di-bench --fix` gives each design with a serious layout issue DI's automatic fix pass before scoring, kept only if its layout check doesn't drop, as the Studio does.

## 3.5.0

Your brief now picks the skills it needs, every design gets a craft pass, an outside security audit is fixed, and the site has its own scrollbar.

### Design quality
- **Your brief picks the right skills.** The Studio reads the brief for what it asks: scroll-driven or pointer motion, a 3D product viewer, a floor plan or a house, or a site "like" one you name. When it finds one, the matching skill's few strongest rules go into the design prompt, so the model builds a scroll story with a still fallback, 3D in plain CSS or SVG with no outside libraries, a plan with real proportions, or a page that takes a site's system without copying its words. Briefs that ask for none of these are untouched.
- **A craft pass on every design.** Every animation and transition respects reduced motion, and `transition: all` is rewritten to the properties that are cheap to animate (colour, opacity, transform, shadow, filter), so hovering a card no longer animates its layout.
- **Three new tells.** DI now flags italic accent words dropped into every heading (the most common AI habit on landing pages right now), vague proof such as "trusted by leading teams" or "join 10,000+ users" with nothing behind it, and animations that move width, height, top, left, margins or padding instead of transforms. The model race marks them down and the critic sees them.
- **Measured against 3.4 on the same free models.** Briefs that call for a skill scored 67 against 60.9, with the rendered audit at 78.1 against 75.1. A second pass over decks, emails and social posts scored 66.4 against 64.9 (deck 55.5 both, email 63.5 against 59, social 70.5 against 69). The vision critic scored both versions the same, 4.9 out of 10, so the gain is real but small. The rendered audit was lower on that pass (75.3 against 82.6), mostly from overlapping text in a few designs from free models that answered on one side and not the other; it is on the list for the next round. A rule that let long headings break inside a word was tried and removed, because it split one headline in two ("Bookkeepi / ng"). Results are in `apps/studio/bench/results/floor-*.json`.

### Skills
- **Nine new skills in the library (886 vetted now).** Site teardowns (clone a site's colours, fonts and motion into a template, remix one, rebuild a page from its DOM, pull out a site's shader effect), scroll and pointer motion, code-only motion design, real 3D models on a web page from Blender (whole or by parts), and a floor plan turned into a 3D house. Every file went through DI's scan first; a few setup files that mention keychains and the upstream test and install scripts were left out. The Blender skills are guidance only: DI's server doesn't run Blender, so your own AI follows them on your machine.
- **Tried, measured and not kept: pinning the web-craft rules into the Studio prompt.** DI already had the big polish, taste, "designed, not generated" and award-level skills, but the Studio's job planner ranks other skills first, so their rules don't reach its design prompt. Putting their strongest rules at the top made designs worse on the bench: on one-line briefs dashboards fell from 65.5 to 59.5 and mobile screens from 68 to 54, and pinned to landing pages alone they scored 58.5 against 69 on the landing set. The Studio keeps its planned skills; these skills stay available to any AI through DI's skill tools. Results are in `apps/studio/bench/results/skills-pin*.json`.
- **A nested guide no longer counts as a second skill.** The shader teardown skill carried its engine's own SKILL.md one folder down, which made it look like two skills. It is now that skill's `GUIDE.md`.

### Security
These come from an outside security audit. Every finding was checked against the code first; the ones that held up are fixed here.
- **The local server can't be driven by a website you visit.** `di serve` now refuses requests whose Host is not a local name (unless it runs with a token), refuses cross-site and sandboxed (`Origin: null`) callers, and only accepts JSON on POST, so a page in your browser can no longer post plain-text forms to it or reach it through DNS rebinding. Wrong tokens are throttled, a token must be at least 32 characters, files it serves run sandboxed, and errors return a short message with a reference id instead of internals. `DI_ALLOWED_HOSTS` adds names when you run it behind a proxy.
- **Skill scripts run only as approved.** Approving a skill now records a fingerprint of each script. If a script changes afterwards, DI refuses to run it until it is approved again, and a script name can no longer point outside the skill's folder. The docs now say plainly that scripts run as a separate process, not in an OS sandbox.
- **Outbound requests can't be tricked into private networks.** The Studio checked that a reference site or custom model address was public, then connected by name again, which a DNS server could answer differently the second time. The check now happens inside the connection, so it reaches exactly the address that passed. Reference fetches are HTTPS-only, and development mode no longer allows private addresses by default (`DI_ALLOW_PRIVATE_PROVIDERS=1` still does).
- **Studio pages can't be framed by other sites,** and HTTPS is enforced with HSTS. Shared and published designs stay embeddable. Voice briefs work again: the microphone was blocked by the page's own permissions policy.
- **Rate limits on the routes that had none:** key checks, key sealing, MCP tool calls, restyle, brand kit and skill check. A flood of new addresses can no longer reset everyone's limits.
- **CI actions are pinned to exact commits,** and a test fails CI when a module the Studio copies from the CLI drifts from its source.
- **Your own API keys are write-only.** When you add a paid key, DI checks it once, seals it with a server-only secret (AES-256-GCM) and keeps only the sealed copy in your browser. Nobody can read it back, you included: the keys panel shows `***` and the last three characters, and the only things you can do are re-check, disable or remove it. The server opens a sealed key only for the request that uses it and never stores or logs it. Keys saved before this change are sealed automatically the next time you open Studio.

### Design quality
- **Reference sites with modern themes are read.** Testing showed some sites gave DI only their corner radius. Five gaps caused it, all fixed: colours written as `light-dark()` or `color-mix()` were skipped; a dark theme switched on by a class on the page (`class="dark"`, `data-theme="dark"`) lost to the light defaults declared first; the page's `theme-color` was ignored; sites that keep colours in plain classes, not named variables, had no fallback, so DI now takes the most used page and text colours; and only ten stylesheets were read (now up to 48, the whole set on most sites). Fonts that build tools rename with joined words (`GeistSans`) now map to the free family (Geist), and a code font is never picked as the body font. The result also reports how much of the site DI could read, so a weak read is easy to spot.
- **Font stand-ins are credited correctly.** A reference that listed a code font first labelled the free body font as its stand-in ("Newsreader, free stand-in for Berkeley Mono"). DI now credits a stand-in only to the site font it really replaces.
- **A model that only thinks is benched longer.** In best mode one free model spent 90 seconds thinking without writing a word before DI moved on, and it was back in the queue ten minutes later. Now it rests for an hour, so it stops costing the next designs that minute and a half.
- **A creative director plans short page briefs.** "Pricing page for Tidewell" used to go straight to the designer, who had to guess. Now a fast model first writes the plan a senior designer would: who the page is for, the one idea it is built around, a signature moment only this product could have, the sections in order and what each shows, two headline angles and the finishing details. The designer builds from it. Facts stay yours: the plan never adds prices, numbers or testimonials. Measured on one-line briefs against the same build without it: landing pages scored 73.9 against 70.1, with no format worse. The Studio shows the big idea while it designs.
- **A weak free model leads less often.** On page briefs one free model averaged about 59 where the others scored about 75 (empty canvases, floating heroes). It now starts lower in the queue for pages and is used when the better models are busy.
- **Reference sites are read more fully.** DI reads up to ten of a site's stylesheets in parallel (it read three, one after another) and follows their imports, because frameworks split CSS into many files and the theme often lives in a late one. When a site's colours and fonts still cannot be read, the Studio says so and suggests uploading a screenshot.
- **References written in modern colour formats are read.** Sites that set their colours in `lch()`, `lab()`, `oklab()` or `color(display-p3 ...)` came back with no colours at all, so a pricing page "like" Linear kept DI's default blue. DI now reads those formats too, and a brand colour kept in a variable such as `--color-brand-bg` counts as the accent.
- **Reference sites and images really drive the design.** A pricing page made "like" Stripe and one made "like" Linear came back with the same blue and the same fonts: DI read the site, but only passed it to the model as a suggestion while its own palette, fonts, style pick and layout blueprint pulled the other way. Now the reference's page colour, text colour, accent, light or dark mode, fonts and corner radius become the design's actual tokens, and DI's own style and layout picks step aside. Fonts the site pays for get the closest free match (Söhne becomes Hanken Grotesk, Circular becomes DM Sans, and so on). Sites built by scripts, which send little CSS, are also read from a screenshot. Images and DESIGN.md files get the same treatment from their colours and font names. The Studio tells you what it took from your reference.
- **Landing pages hold together on a laptop.** Testing the live Studio showed free models often write a page that only works on a phone: the nav links hidden behind a menu button, the hero and every grid in one long column, buttons stretched full width. Every page now ships with a small layout guard that measures it in the browser and fixes only what it can prove is broken: it shows the nav, spreads single-column grids into real columns and puts button rows side by side from 900 px up, so phones keep the model's own layout. It also sizes icons that blow up to full width, gives cards squeezed into one column of a 12-column grid a real span, moves a step number off the heading it sits on, turns a carousel whose cards slid out of view into a grid, pushes a decorative layer back behind the text it was covering, and stops sideways scrolling on phones.
- **Broken CSS is mended.** One free model kept closing values with a brace instead of a parenthesis (`var(--space-4}`), which made the browser drop or misplace every rule after it: icons grew to 60% of the page, and pricing, FAQ and footer lost their styles. DI now repairs those slips, stray braces and unclosed rules before a design is scored or shown, and adds border-box sizing when a page forgets it.
- **The model race prefers real desktop layouts.** A landing page whose desktop CSS never widens its grids or shows its nav now scores lower, and so does a product screen ordered as a photo (it comes back as smudged fake text). The design brief now spells out the desktop rules.
- **Headings get the room they need.** A section heading set at display size inside a box measured for body text (`max-width: 48ch`) wrapped to one or two words a line ("How it / works"). The guard now spots a badly squeezed heading and widens its box just enough for the heading to sit on one line, so the subtitle under it keeps its reading width.
- **FAQ toggles look designed.** Disclosure buttons the model forgot to reset showed the browser's grey box, outset border and default font, and only as wide as their text. They now take the page's font, lose the browser styling and span the full item, and a collapsed answer no longer shows a strip of text through its padding. On phones, a grid whose cells are placed by hand (an app shell) now stacks into one column instead of tangling, and a screen drawn on a fixed 1440 px canvas is left as designed.
- **No more fake screenshots.** A photo asked to show a UI, dashboard or screenshot came back with garbled fake text. DI now turns that request into a calm workspace photo whose screens face away.
- **Page scripts survive a missing bracket.** A model that closes `list.forEach(item => { ... }` without its `)` stops the whole script, so the menu, the FAQ and the scroll reveals all die. When a page's script does not parse, DI closes the call left open and keeps the fix only if the result parses (the code is compiled to check, never run).
- **FAQ lists stay one column.** The layout guard no longer spreads an accordion into side-by-side columns of tiny toggles.
- **No empty slots.** Told never to invent prices, a model sometimes kept the price slot and dropped the number, so a plan read only "/month". Empty price slots now say "Custom quote", the brief tells models to write honest words wherever a fact is missing, and the model race marks down a design that leaves one empty.
- **Words no longer run together.** `<strong>Payroll support</strong><span>Track hours</span>` read "Payroll supportTrack hours". DI puts a space where one element ends a word or sentence and the next starts a capitalised one.
- **No lonely last card.** Three plans in a two-column grid left one card alone on its own row. On desktop the guard now picks a column count that fills the rows.
- **Dashboards and app screens fill their canvas.** A dashboard came back almost empty: the guard had split its app shell into two columns, and the model's own body grid squeezed the whole shell into a 64 px row. Dashboards and app screens now count as fixed canvases, the guard leaves hand-placed grids alone, and a shell squeezed into one short grid row gets the full height back.
- **Ad sets keep all five sizes.** The brief told the model to lock the page at 1200x1080 while also asking for five stacked ad sizes, so the five ads were crushed into one screen on top of each other. The brief now asks for a page that grows, and stacked frames in any design (ad sets, decks, carousels) keep their own size.
- **Headlines stay readable while a photo loads.** A slow photo left white headline copy on a pale placeholder, unreadable for up to a minute. The placeholder now turns dark when the copy over it is light, any line that still fails flips colour, and every line is judged again against the real photo once it arrives.
- **Cards stop cutting off their prices.** A product card with a fixed height and hidden overflow hid its own price line. Small cards that cut off their text now grow to fit it. Long words and numbers also wrap instead of spilling out of chat bubbles and narrow boxes.
- **No photo notes on the page.** A model sometimes drew a grey box holding the photo's prompt as text ("[photo: beans spilling from a sack]") right before the real photo. A box holding only such a note now becomes a real photo, or is removed when that photo is already on the page.
- **A layout library.** Posts, stories, posters, covers, thumbnails, link previews and landing pages now start from one of 15 proven layouts (split field, photo with scrim, big number, spec sheet, editorial cover, bento page and more), picked per brand so three runs give three different structures. Each layout comes with a 12-column grid, margins and an 8 px rhythm, so pieces stop floating in the middle of an empty canvas.
- **Three type sizes on a canvas.** Free models often used six or seven heading sizes on one poster. The layout guard now folds them into three clear levels, only ever shrinking, and a headline that runs off the bottom of a fixed canvas is scaled down until it fits.
- **A finishing pass.** Every design gets balanced heading breaks, no orphan words in paragraphs, crisp font smoothing, selection and focus colours in the brand accent, and a light paper grain for editorial, retro and print-like directions.
- **Best mode tries three designs for canvas kinds.** Social posts, posters, thumbnails and the like are quick to make, so Best mode now races three models instead of two and keeps the strongest.
- **Photos that are still loading look intentional.** The placeholder is a soft gradient in the brand colours with a little grain instead of a flat grey box.
- **The brief is no longer printed as copy.** A model sometimes put the brief itself in a footer ("Poster for Spit & Sawdust, a punk all-dayer..."). That line is now removed, the model race marks the design down, and the prompt tells models not to.
- **Fast but plain models stop winning races.** Nemotron 3.5 Bolt and Lightning answered first with thin, half-empty canvases. They now rank below the stronger free designers and only win when nothing better answers.

- **Edits take seconds, not minutes.** Asking for a change to a landing page used to make the model rewrite the whole page, which took as long as the first design and could stop halfway. A change to a full page now comes back as small find-and-replace edits that DI applies to the page you already have, so everything you didn't ask about stays exactly as it was. In testing, a new headline and a new testimonial section each took 10 to 12 seconds on a free model, against 163 seconds for the first design. If the model sends a whole page instead, DI uses that. To add a section, the model now edits one nearby line instead of copying the whole section it sits next to, which took an insert on production from 149 seconds down to 5.
- **The critic gets three tries.** Because fixes are now quick, the visual critic can make up to three passes on a design instead of two, and also polishes designs it rates 7 out of 10. A fix is still kept only when the critic rates it higher.

### Site
- **A branded scrollbar on every page.** A slim pill in DI's cyan to violet to magenta gradient on a quiet track, a lighter ramp in the light theme, a wider rail for the page itself, and a solid accent colour in Firefox.

### Tooling
- di-bench has a `--set skills` group of four briefs that should call in a skill (scroll story, 3D viewer, floor plan, a site "like" another), to measure brief-picked skills on their own.
- di-bench opens fixed canvases at their real height, waits for reveal animations before the screenshot, and saves each design's HTML next to its screenshot.

## 3.4.0

A landing page that answers the questions people ask before their first brief, and a logo strip that never stops.

### Site
- **Questions (10)**: a new FAQ section before the closing call to action, twelve short answers on cost, formats, ownership, exports, privacy, languages, self-hosting and what happens when a model is busy. The answers are also published as FAQ structured data so search results can show them. Linked from the footer.
- **Works with** keeps moving: the pause button and pause-on-hover are gone. Visitors who turn on reduced motion in their system still get a still strip they can scroll.

## 3.3.0

The first GitHub release. A status page that runs itself, numbers and live sites that update without a deploy, a landing page that shows DI's best work, and cleaner pages from every free model.

### Design quality
- **Missing design tokens are filled in.** Free models often write `var(--space-24)` or `var(--leading-tight)` out of habit when DI never defined them. Browsers drop those rules silently, so sections lost their padding and headings their line height. DI now gives every such variable a sensible value (or points it at the page's own token) before the design reaches you. Skip-to-content links also stay hidden until they get keyboard focus.
- **Text on photos is readable.** DI's contrast fix only measured text on solid colours, so a model could set dark copy on a dark photo and still score well. Each design now reads the actual photo under every line of text (including any overlay in between) once the images load, and when the text falls below WCAG AA it switches to white or near-black, whichever reads better, with a soft shadow for busy photos. Text that already reads well is left alone.

### Repo
- **Automatic releases.** A new version in `package.json` on `main` is tagged and published as a GitHub release with its changelog section as the notes.

### Site
- **/status**: is DI up right now, which free models passed the last design test, which providers are resting after an outage, and live replies from a few models. It checks itself in the browser every minute and reads the latest model measurements from the learning branch, so nobody has to update it. Linked from the footer.
- **Live numbers.** The landing page's free-model count now comes from the newest twice-daily measurement instead of the copy bundled at build time.
- **Live canvas (02)** replays five new runs with five different directions, typefaces and palettes: Corvid Labs, Kinetica, Monolith, Kelpie and Quarry.
- **Spec strip** has a heading and eight numbers.
- **Standards (05)** compares a real DI page with the usual AI version of the same brief, and shows four full designs below that scroll on hover.
- **Work (03)** is all DI-made pieces now, with new website designs in place of the hand-built live sites.
- **Works with**, right after the hero: two slow-moving rows of logos, the AI apps DI works inside (ChatGPT, Claude, Cursor, Copilot and more) and the models it designs with, running into the DI mark in the middle. Pauses on hover, has a pause button, and holds still for reduced motion.
- **Scroll the pages it built** opens with the live sites shipped with DI's skills again. A daily job re-captures each site and publishes a new screenshot only when the page actually changed, so the gallery follows the sites without a deploy. A site that is down keeps its last good image.
- **Browse all designs** is now a clear button under the work wall instead of a tab among the filters.

### Launch film
- The cold open starts on Kinetica, Monolith and Corvid Labs.
- A designed poster replaces the end-card frame before play: one brief on the left, a tilted wall of real DI pieces on the right. Its source is `video/poster/poster.html`.

## 3.2.0

A 300-piece showcase, one footer across the whole site, and decks that come out finished.

### Showcase
- **300 designs on the Work wall**, in nine categories with their own pieces: websites, apps and dashboards, mobile, social and stories, posters and covers, brand and logos, decks, ads and thumbnails, email and design systems. Every brand name appears once.
- **Every piece was reviewed by eye.** Broken layouts, clipped headlines, empty placeholder boxes and text-only slides were regenerated or dropped. Multi-slide formats show their strongest slide.
- **The launch film opens on the new work.** The cold open and the range wall now use pieces from this showcase.

### Site
- **One footer on every page**, Studio, Canvas and shared review links included, with every product, connection, open-source and legal link in one place. Canvas is in the sitemap.

### Generation
- **Decks no longer arrive as bare headings.** When every design back so far is thin for its format, the race now waits up to 45 seconds (was 20) for a richer one. In a check of four decks, all four came from the stronger model and scored 86 to 100.

### Skills
- **13 new vetted skills**: modern web guidance (CSS, visual design, UI behaviours, components, accessibility and HTML), premium web design, scroll experiences, 3D web, interactive portfolios, d3 charts, UI design systems, UX research, Tailwind v4 patterns, accessibility audits and diagram skills. 877 in total, every file scanned.

### Measured
- **Modern web guides in the design prompt:** tried and not kept. Across the eval set they scored 65.2 against 67.0 without them, so they stay in the skill library and out of the default prompt.

## 3.1.0

A Canvas for whole campaigns, share links people can comment on, and designs that show up inside the chat.

### Canvas and campaigns
- **Canvas** (`/canvas`): every piece of a project on one board, with pan, zoom and Fit. Each frame opens in the Studio or downloads as HTML, and the board is kept in your browser.
- **Campaign mode.** Pick a set (launch, social, screens or print) and DI designs the lead piece first, then the rest two at a time, pinned to the lead's theme, colour, style and fonts so they read as one campaign.
- **Wireframe view** in the Studio and on the Canvas: grey boxes and outlines over the real layout. Export is off while it's on, so you never ship the wireframe by mistake.

### Sharing
- **Review links with comments.** Comments can be pinned to a spot on fixed-size designs. Up to 200 per link.
- **Publish to a live URL** (`/p/...`): full screen for pages, centred for fixed sizes.
- **Encrypted end to end.** The design and its comments are sealed with AES-GCM in your browser. The key sits after the `#` in the link, which never reaches a server, so DI stores only ciphertext (on the `di-shares` branch of this repo). Stop sharing deletes it.
- New `POST /api/share`, `GET` and `DELETE /api/share/{id}`, and `/api/share/{id}/comments`, rate limited per connection.

### Export and input
- **New GitHub repository**, with `index.html`, a README and GitHub Pages turned on. Your browser calls GitHub directly with a token you paste, held only in memory.
- **Voice briefs** in the Studio and Canvas, using the browser's Web Speech API. Hidden where the browser has none.

### MCP
- **In-chat app.** `design`, `refine_design`, `animate_design` and `image_to_design` declare an MCP App (`ui://di/design-preview.html`, plus an Apps SDK version), so hosts that support it draw the design in a sandboxed frame inside the chat, with Another version, Download and Open in DI Studio.

### Fixes
- **Place in a scene** no longer gives up on Spaces whose settings page can't be read. DI now tries every path before falling back, knows IC-Light's inputs so it can still call it, and uploads your photo to the Space first, which older Gradio versions need to read it.

### Measured
- **Campaign:** the first four pieces of a six-piece launch campaign were ready in about 27 seconds, all in the lead's named style and font pair.
- **Tests:** 10 new Studio tests (sharing round trip and tampering, the GitHub storage, campaign layout, wireframe, GitHub export, Space fallback) and a browser test that runs the in-chat app against a stand-in host.

## 3.0.0

Pictures become editable designs, designs speak 25 languages, and four new formats come with print-ready PDFs.

### Image to design
- **Make it editable.** Add a picture as a reference in the Studio and click Make it editable. A free vision model rebuilds it as a real design: the exact words as live text, Google Fonts that match, exact colours, shapes as SVG and every layer named. DI picks the closest format from the picture's shape.
- **Real photos, not redrawn ones.** The model marks each photo with a box, and the Studio cuts that box from your original picture.
- New `POST /api/from-image` and MCP tool `image_to_design`.

### Languages
- **25 languages**, picked under Style or read from the brief itself (it notices the script, and phrases like "in traditional Chinese").
- **Right to left done properly** for Arabic, Hebrew, Persian and Urdu: the page direction set, layouts mirrored with logical properties, and no letter-spacing on Arabic script.
- **Fonts made for each script**, put ahead of the design's own fonts only where they are needed, plus each script's type rules: taller line height for Arabic and Indic scripts, strict line breaking for Japanese and Chinese, whole words for Korean.
- MCP `design` takes a `language`.

### New formats
- **Infographic** (1200x2400), **App Store screenshots** (five slides, exported at 1290x2796), **A5 flyer** and **business card** (front and back, 85x55 mm).

### Print
- **Print PDF** in the Export menu for every fixed-size design: 300 dpi at real paper sizes (A3 posters, A5 flyers, 85x55 mm cards), 3 mm bleed made by mirroring the edges, and crop marks in registration black.

### Scenes
- **Place in a scene.** Select a product photo, type a setting (or leave it empty) and DI relights the product into that scene with IC-Light, a free open model on Hugging Face. When it is busy, DI cuts the product out, generates a backdrop and adds a soft contact shadow.
- New `POST /api/scene`.

### Measured
- **Image to design:** 6 composed graphics (post, poster, story, thumbnail, link preview, cover) rebuilt with 100% of their text as live text and 80 to 90% pixel similarity, in 5 to 10 s each. Before this, a picture had no editable text at all.
- **Eval:** the four new formats plus an Arabic post and a Japanese poster averaged 72.8 on DI's eval (server checks, rendered audit and visual critic), 3 points above the baseline. All six finished.
- **Tests:** 205 studio tests pass, including print sizes, bleed and crop marks, language detection and the scene inputs.

## 2.9.0

Reels and promos from any design: 15 to 30 seconds, vertical or wide, with music and a voice-over, cut and mixed in your browser.

### Reels
- **Reel 9:16 and Promo 16:9** in the Export menu, from any finished design. A free model writes the storyboard from the design's own words: a quick hook, the main ideas walking down the page, and a call to action to end on. DI then draws it frame by frame in the design's own fonts and colours: the design itself in a glass window that pans through each section, headlines that rise in word by word, a cross-dissolve on every cut and a button that springs in at the end. Every line is measured before it is drawn, so nothing is ever cut off at the frame edge.
- **Music and voice on free open models.** A voice line per scene from Chatterbox (MIT licence) and an instrumental bed from ACE-Step (Apache-2.0), both on free Hugging Face Spaces. When they are busy, DI plays its own score instead: a chord bed in the brand's mood, a soft pulse after the hook, a whoosh into every cut and a low hit on the call to action. MusicGen is left out on purpose because its weights are for non-commercial use only.
- **Mixed like a real promo.** The music ducks under every voice line and fades out at the end. Then the whole mix is set to -14 LUFS (where Reels, TikTok and YouTube play) with a lookahead limiter holding peaks under -1 dBFS. The soundtrack also comes as a WAV for editors.
- **One file.** Picture and sound are encoded together into one MP4 (H.264 with AAC, or Opus where the browser has no AAC encoder).

### A reel critic
- **Pacing:** 15 to 30 s overall, a hook inside 3 s, no scene too short to register or long enough to drag, and a rhythm that varies.
- **Time to read:** each scene stays up for about 1 s plus 1 s for every 3 words on screen.
- **Voice fit:** every voice line fits its scene, measured on the real clip once it is recorded.
- **Ending:** the reel ends on a call to action held for at least 2.5 s.
- **Stock phrasing:** lines like "like never before" or "the future of" are flagged, and a voice line made of filler is dropped (silence beats filler).
- **Loudness:** integrated loudness measured with the broadcast method (ITU-R BS.1770, gated), plus peaks.
- DI fixes the timing itself, shortening long lines only where the sentence naturally breaks, so it never writes new words. The page's "Skip to content" link is no longer mistaken for the call to action.

### Fixes
- Voice and music now try again anonymously when the site's own free GPU time is spent for the day, the same way photos do.

### MCP
- New `plan_reel` tool: a checked reel storyboard (scenes, timings, voice lines, music mood) from any design's HTML. The MP4 with music and voice is made in the Studio.
- New `POST /api/reel` (storyboard) and `POST /api/reel/audio` (one voice line or music bed).

### Measured
- **Storyboards, 10 showcase designs, free models, same critic.** The models' own storyboards averaged 57.5/100, with 3.5 real issues each, mostly lines too fast to read and voice lines longer than their scene. After DI's fixes they average 99.4, with 0 issues and 10 of 10 clean. An earlier run, where a different model won most races, went from 89.7 to 100.
- **Loudness:** DI's meter reads a full-scale 997 Hz tone as -3.01 LUFS, the reference value. Finished reels land at -14.0 LUFS. ffmpeg's own loudness meter reads the encoded MP4s at -14.0 and -14.1 LUFS.
- **Tests:** 196 studio tests and 9 browser tests pass, including a full reel drawn, mixed and encoded in Chromium, then checked with ffprobe (1080x1920, a sound track, the right length).

## 2.8.0

Designs that move, and motion you can take anywhere: a video, a HyperFrames project, a Lottie or a full logo kit. Every one is checked before you get it.

### Motion
- **Animate this.** One click in the Quality panel adds motion to a finished design without touching the layout, words or colours. The headline arrives first, the rest follows in reading order, everything settles by 2.5 s, and people who turn motion off see the finished design.
- **A motion critic.** DI holds the design's own animations still at any moment and checks it the way a motion designer would: text cut off at the frame edge or by its box once things settle, entrances that end invisible, text passing over text mid-move, too many things moving at once, layout properties animated, a first screen that takes too long to arrive, loops with no pause, and no reduced-motion version. Its score and findings sit in the Quality panel, with **Fix motion** one click away. Serious findings are fixed automatically on new designs.
- **Fix motion** sends the critic's findings back as plain instructions and saves the result as a new version.

### Motion exports
- **Video (.mp4).** Encoded in your browser frame by frame from the design's own timeline, so the video plays exactly what the page plays: H.264, up to 1920 px, the motion plus a held last frame. Before it is saved, DI's own check measures every word at every moment. Then a free video model watches a small copy for broken frames, flicker and overlaps as a second opinion.
- **HyperFrames project (.zip).** The design as an editable HyperFrames composition on a paused timeline, with its fonts and photos in assets/, ready for `npm run dev` or `npm run render`.
- **Lottie (.json and .lottie).** The design's layers as a Lottie that builds itself in: shapes and icons stay vectors, everything else comes in as crisp pictures. Plays in lottie-web, After Effects and dotLottie players.
- **Logo and icon kit (.zip)** for logos: icons from 16 to 1024 px, apple-touch-icon, favicon.ico, the SVG, a 2x PNG, the animated logo as Lottie and dotLottie, and a web manifest.

### Icons
- **Make an icon from a sentence**, as a clean SVG or a small Lottie, on free open models: OmniSVG and OmniLottie when their free Spaces are up, a free text model otherwise, with strokes that draw themselves on. Anything a model writes is cleaned first: no scripts, handlers or outside links.

### MCP
- Two new tools: `animate_design` adds motion to a design DI made, and `make_icon` draws one icon as SVG or Lottie.

### Fixes
- The SVG cleaner now removes a foreign block even when it holds a self-closing tag (it used to leave the closing tag behind).
- A brand kit read from a website no longer keeps `&amp;` in the logo's address.
- NVIDIA's defaults for people who bring their own key are its current models, not retired ones.
- Qwen's newest open image model joins the free picture Spaces.

### Measured
- **Motion critic, 6 fresh designs from the free models** (social post, poster, thumbnail, story, link preview), every stage scored by the same critic. As generated, only 3 of 6 moved at all. The first "Animate this" instruction averaged 91.8 with 1 of 6 clean and one headline sliced by a wipe. The shipped instruction plus one Fix motion pass averages 99.3 with 5 of 6 clean and nothing cut off or hidden.
- **Exports:** all 61 checks in the end-to-end export test pass in a real browser, including a 4.5 s H.264 video encoded from the design's timeline.
- **The AI video watch:** on a clean video it passed 3 of 3 runs. It missed a headline cut off at the frame edge, which is why DI's own word-by-word check runs first and gates every video.

## 2.7.0

Styles you can name, type that isn't Inter by default, your own brand in one step, and a benchmark every release now has to beat.

### Styles
- **30 styles in 6 families**: Structured, Editorial, Expressive, Soft, Luxe and Nostalgic. Bento, Swiss grid, technical mono, magazine grid, type collage, neo-brutalist, dopamine colour, punk, zine and riso, claymorphism, material expressive, liquid glass, aurora, art deco, retrowave, Y2K acid, future medieval and more. Each one carries its corner shape, density and texture, three ranked type pairings, what it is made of, and the mistakes that make it look fake.
- **Say it in the brief and DI uses it.** "Y2K, chrome, acid colours" or "a bento grid of features" now picks that style, starts from the right direction, sets light or dark, and gives each of the three concepts its own pairing. Plain mood words ("calm", "premium") never trigger a style on their own.
- **A style picker in the Studio**, families first, then the styles in each.
- The MCP endpoint has a new `list_styles` tool, and `design` takes a `style`.

### Type
- **17 new pairings, 41 in all**, chosen for the new styles: Big Shoulders with Space Mono, Bodoni Moda with Space Grotesk, Limelight with Josefin Sans, Orbitron with Chakra Petch, Krona One, Anton with Courier Prime, Pirata One, Familjen Grotesk, Shantell Sans, Fredoka, Geist, Sora, Figtree, Roboto Flex, Libre Caslon Display, Rubik and JetBrains Mono. Each was checked to load with exactly its weights.
- **A font catalogue** (`lib/fonts.json`) of all 58 families: classification and mood from Google Fonts, width and x-height measured by rendering each font, scripts, variable axes, Fontsource id and licence. A test keeps it in step with the pairings.
- **The Inter budget.** Inter stays in at most a fifth of the pairings and is never a display face, and the render check now flags a headline set in a default sans when the direction chose a display face.
- **HTML, fonts inside**: a new export that embeds the fonts from Fontsource, so the file works offline and asks nothing of Google. Any font it can't fetch stays linked.

### Hierarchy
- **The render check looks for one focal point.** It flags three or more pieces of text sharing the biggest size in the first screen, a headline barely bigger than the next level, and more than four display sizes.

### Your brand
- **Brand kits.** Paste your website, or upload your DESIGN.md, tokens JSON or CSS, and DI reads your colours, fonts, corner radius and logo, builds a full colour scheme from your primary colour, and saves it as a kit in your browser. Pick the kit and every design is in your brand.
- Colour schemes come from Google's design service when it answers, and from DI's own maths when it doesn't. Every call is cached for a day and gives up after a few seconds.

### Accessibility
- **Fix accessibility now**, in the Quality panel. DI measures every text against the background it actually sits on and moves each failing colour the shortest way to WCAG AA, then adds the page language, alt text, names for icon-only buttons and a keyboard focus ring. No model call, so it's instant, and it saves as a new version.

### di-bench
- **A fixed benchmark of 30 briefs** across 12 formats and all 6 style families. It runs this build and the last release side by side on the same briefs, loads the real fonts so the critic judges the real type, and fails a release that drops more than 8 points in any format or 4 overall.
- **Measured:** on the 30 briefs, 2.7 scores 66.0 (critic 4.9/10) against 59.4 (critic 4.2) for 2.6 in the baseline run, and 66.0 against 64.7 when both ran side by side. The 17 briefs that name a style scored 64.3 against 62.4, and the gate passed in every format.

## 2.6.0

Thumbnails, link previews, covers and ad sets; quick sizes in one click; and DI now names what makes a design look AI-made, then fixes it in a designer's order.

### New formats
- **Video thumbnail (1280x720).** The hook in two to five words, set big enough to read at 168x94, the size a feed shows it. The bottom-right corner stays clear for the video length. DI's in-browser check now flags a thumbnail whose type would be too small at feed size or that says too much.
- **Link preview (1200x630).** The picture that shows when a link is shared, with a title, one line, the brand and the site name inside a safe margin.
- **Podcast or album cover (1500x1500, exported at 3000x3000).** The name set to read at app-list size, one visual idea edge to edge, no small print.
- **Ad set.** One campaign in five sizes (square, portrait, story, landscape link ad and a wide banner), each re-composed for its shape rather than scaled.
- Thumbnails, link previews and covers also have DI's own layouts, so they work on the fast path and when no model answers. Stories are now labelled for Reels and Shorts too.

### Quick sizes
- **Export, Resize (quick):** turn any design into the five ad sizes or a link preview as PNGs. DI's card renderer draws them from the design's headline, first line and colours in well under a second each.
- **`/api/card`** serves the same cards from a plain URL, cached, so any website can use it as its link preview image.

### Fewer AI tells
- **DI names 17 tells of AI-made design**: purple-to-blue gradients, gradient text, coloured glows, blurred colour blobs, emoji as icons, the AI sparkle, exclamation marks, hype words, greeting headlines, wide-tracked uppercase labels, too many font weights, rows of identical cards, pills on everything, glass everywhere, looping motion everywhere, spacing off the scale and wordy placeholders. Posters and posts may still set heavy, tracked type and gradient text.
- **The server score costs points for each tell and names it**, so the race between models prefers the cleaner design.
- **The critic names up to three tells it can see**, and the Studio shows them under the score ("Looks AI-made because of...").
- **The fix loop works through the tells one pass at a time, in a designer's order**: spacing, colour, icons, copy, type, layout, details, visuals, motion. A pass is kept only if the design scores higher, so a colour fix never undoes a spacing fix.

### Skills
- **98 new vetted skills, 864 in all**, in DI's own names: a nine-pass redline review, 3D for the web, motion craft and art direction, isometric scenes, prompt-to-Lottie, mascot logos, image-first decks, 3:4 carousels, Instagram planning, component audits and more. The security scan refused three; they stay out.
- The library now accepts CC BY 4.0 material as well as MIT and Apache-2.0, with the author's credit in THIRD-PARTY-NOTICES.

### Install
- **Desktop bundle:** `npm run mcpb` builds `design-intelligence.mcpb`, DI's local MCP server with its skills and data, for one-click install in apps that take MCP bundles.
- **MCP registry:** `server.json` describes DI's hosted, keyless MCP endpoint for the official registry.

### Landing page
- **Featured work by DI Studio, all in one place.** The separate gallery is folded into the work wall, so every piece sits in one section with one set of filters. Tap any piece that isn't a live site to see it full size with the brief it was made from. The wall now holds 33 pieces in 8 formats, including the logo sheet.
- The magenta width ruler over the live canvas is gone, and the sections are renumbered.

### Dependencies
- `openai` 7.69.0.

## 2.5.0

A new gallery on the landing page, a lot more of DI's work everywhere, and no more cut-off g's.

### Landing page
- **Gallery.** A new dark stage after the Work wall. DI's work stands in a slow-turning 3D ring: drag or swipe to spin it, step with the arrows or the keyboard, and tap the piece at the front to see it full size with its brief. Under it, a spotlight grid where a soft light follows the pointer and each tile leans toward it. It works the same in light and dark, turns into a two-column masonry on phones, and holds still for anyone who prefers reduced motion.
- **13 new pieces, every format.** Trading and fleet dashboards, an app screen, a website, posts, stories, a poster and a logo sheet, all made by DI on free models and never retouched. We ran a batch of briefs, dropped anything with broken or overlapping text or empty space, and kept the best take, so the copy says "picked from real runs" rather than "one try each".
- **The Work wall grew from 20 to 32 pieces** and gained filters for apps and for social and print (posts, stories, posters).
- **Gallery is in the top nav.** The nav no longer wraps onto several lines on narrow laptops and tablets: links stay on one line, and the two with their own pages give way first.

### Fixes
- **The g's no longer lose their tails.** Headings set tight, so the tails of g, j, p, q and y hang below the line box. Safari crops a blurred layer to that box, so as headings faded in the tails flickered or were cut off. Headings now carry room for their descenders (with a matching negative margin, so nothing moves), and Safari reveals use fade and lift without blur.

### Film
- **"Design Intelligence" is whole on the end card.** The wordmark's soft-edged wipe used a mask that only painted inside a box with line height 1, so both g's were cut off at the bottom. The box now has room for them, and the same fix covers the earlier title shot and the "Finished design out." line.
- **New work in the wide shot.** The range scene now shows the new dashboards, posts, the Nova site and two stories, and pulls out a little further so everything has room.

## 2.4.2

Posters and posts learn from the right kind of design, and briefs about parties and nights out stop being read as warehouses.

### Better references for graphic work
- **The format now decides what a good reference is.** Posters, social posts, stories, carousels, brand boards, logo sheets, motion pieces and emails learn from brand-led references (media, retail, automotive). They never learn from a product UI like Figma, Notion or a fintech dashboard. App screens and dashboards prefer product UI. Landing pages and decks work as before. Before this, a jazz-night poster could be built from Figma's design guide.
- **When a direction has no brand-led reference,** a graphic format draws from the whole library's brand-led references in the right light or dark mode.
- **Industry words cover more briefs:** music now covers jazz, bands, albums and books, and new hints cover events, food and craft.

### Brief understanding
- "Warehouse" only means logistics when the brief is about running one (warehouse management, operations, software). A techno party in a Berlin warehouse is now music.
- Music now covers techno, house, drum and bass, raves, club nights, DJ sets and record labels. Events now covers parties, galas, night markets, launch nights, exhibitions and fairs.

### Model pool
- Re-checked every keyless provider. Nine models are newly listed as free. Seven are too small to design a page (nano, small and sub-8B models, which DI filters out on purpose). The other two, MiniMax M3.1 Flash and Llama 3.3 70B, were rate limited every time they were tested, so they keep their current place until they can be measured. Production health: up, 20 models, none resting.
- `scripts/test-free-models.ts --only` now takes several models at once.

## 2.4.1

A cleaner film player, a real wall of DI's work on the landing page, and an end card that finally sits in the middle.

### Film
- **One control.** The player is a single "Watch the film" pill with the running time. Tap it, or anywhere on the film, to play with sound; tap again to pause. Nothing sits on top of the picture while it plays. The visible transcript is gone; screen readers still get it.
- **The end card is centred.** The lockup used to sit in a fixed-width box, so it drifted about 100 px left of the tagline. It now centres from its own width, so it stays centred whatever the font or wording. The wordmark wipes in with a soft edge, and the film ends on the same "Free models · No API keys" chip the landing page opens with.
- **New poster.** The poster is now the finished end card, so the film reads as a title card before you press play.
- **Easy to edit.** `video/README.md` maps every file and walks through the usual changes. `node render.mjs` renders the film and poster, and `video/finish.sh` makes the web cut, poster and README highlight in one go.

### Landing page and site
- **Design wall.** The Work section opens with all 20 showcase pieces (websites, phone screens, social posts and decks) drifting past on a tilted plane in three rows. Filter by format, hover to stop a row, open any site live. With reduced motion the rows sit still and scroll sideways.
- **Work stats** in a ruled grid: pieces, formats, slowest site, edits by hand.
- **Formats card** shows real decks and posts DI made instead of drawn placeholders.
- **Skills grid** ends on an open "your skill here" slot that leads to the skill builder.
- **Connect page code blocks** have a title bar (URL, JSON, TOML or terminal) with the copy button, so the code gets the full width.

## 2.4.0

DI's skill library speaks DI's language, unsafe skill lines get repaired instead of thrown away, and the site now has proper Terms, a Privacy Policy and search basics.

### One skill library, in DI's own words
- **Five collections.** All 766 library skills moved from per-source folders into `skill-library/interface`, `motion`, `brand`, `quality` and `engineering`, each under a clear, descriptive DI name (`src/ingestion/library-names.ts`). The Studio, MCP tools, search results and the knowledge base show only DI names.
- **Sixteen skills taken out** that only worked with one paid service or account, plus one that duplicated DI's own copy rules.
- **DI's own packs reference the library by DI name.** `di-vercel-grade-ui` is now `di-precision-ui`.
- **THIRD-PARTY-NOTICES.md** keeps the notices the MIT and Apache-2.0 licences require, generated from the catalog by `npm run notices` and checked in CI.

### Scan, then repair
- **`src/security/skill-repair.ts`** fixes flagged lines instead of dropping a useful skill: it strips hidden Unicode and code-running YAML tags, turns "don't tell the user" into "tell the user", replaces pipe-to-shell installs with "install it from its official package manager", and removes rule overrides and permission bypasses. Then it scans again; anything still unsafe is refused.
- **Used everywhere a skill comes in:** `scripts/vendor-skills.ts`, `npm run skills:lock -- --repair`, and the skill builder, which now repairs a reference you paste or link and tells you how many lines it fixed.

### Terms, privacy and the site
- **[Terms of Service](https://di-studio.vercel.app/terms) and [Privacy Policy](https://di-studio.vercel.app/privacy),** in plain language. They list every field of anonymous design data DI keeps, what it never keeps, every service that receives data, and how DI uses the data to improve its designs, skills and agents.
- **Linked everywhere:** a new site footer on every page (product, developer and legal links), the Studio sidebar, the keys dialog and `llms.txt`.
- **SEO:** `sitemap.xml`, `robots.txt`, a title template, canonical links on every page, Open Graph and Twitter cards, Organization, WebSite and SoftwareApplication structured data, and a fuller web app manifest.
- **README rewritten** around the library collections, with every link in one place.

## 2.3.0

DI stays up when free models fail, learns from its best work on its own, and every export is tested in a real browser on every change.

### Stays up when free models fail
- **Circuit breakers per provider.** Three outage-type failures in a row (server or network errors) rest the whole provider, so the race stops wasting attempts on it. Each new trip rests it longer (30 s, 1, 2, 4 minutes, up to 10). The first call after a rest is a probe: one success closes the breaker. Rate limits and bad keys never trip it, and a visitor's own keys are never benched.
- **A second round.** A model that failed for a passing reason (busy, an outage, a dropped connection) gets one more go once every other model has been tried, if there's time. Up to 16 models per design, up from 10.
- **The Studio retries by itself.** If a design ends with every model busy, the connection drops, the server cuts off, or the stream ends with no design, the Studio starts again on backup models, up to twice, before it shows an error. It no longer hangs when a stream ends with neither a design nor an error. Region edits retry once too. Errors a retry can't fix (daily limit, a bad brief) are shown at once.
- **`GET /api/health`** says whether DI can design right now: models and providers in reach, and any provider resting. `?deep=1` asks a few free models on different providers for a one-word reply (cached for two minutes).
- **Hourly uptime check** (`.github/workflows/uptime.yml`). It calls the health check and makes one real post through the public API. If DI can't design, it opens an `uptime` issue and starts the free-model measurement, so the ranking moves off broken models. It closes the issue when DI is back.
- **Free models are measured twice a day** instead of once.
- In a live run, the first-choice model was rate-limited and the race moved to the next one: a finished post in 20 seconds, scoring 100.

### Learns from its best work
- **Always on.** The learning toggle and every mention of it are gone from the Studio. What's collected is the same anonymous design data as before: never a brief, a name or a key.
- **A design memory.** When a design scores 85 or more on DI's own checks and states nothing the brief didn't give, DI keeps its blueprint: the order of its sections and the craft techniques it used, in a fixed vocabulary. It never keeps the words. Later signals about the same design (the visual critic, exports, ratings, picks) are matched to it by a random design id. A design the critic scores under 7, or a person rates 2 or less, never gets in.
- **Elitist, so it can't slide back.** The memory merges with the last published one and keeps the best per format, plus the best per direction for variety. A weaker design can't push out a stronger one.
- **Earns its use.** A new design gets a remembered blueprint as a proven skeleton to adapt, never to copy. Whether blueprints help is tested all the time against designs made without one. The memory is used 80% of the time when it wins and 20% when it loses, never 0 or 100, so the test keeps running. A blueprint used 6+ times whose designs score 5+ points below designs made without one is retired for good.
- **Every design teaches.** Each design DI scores now rewards or penalises the prompt strategy that made it (85+ is a win, under 60 a loss). Before, strategies only learned from ratings and picks, so in practice they weren't learning.
- **Strategies evolve on free models.** Without a paid key, the evolve job writes new strategies on keyless free models (Nemotron, ERNIE, OpenRouter's free router, Qwen on OVHcloud). Only one untested challenger at a time, and it has to win real trials to keep traffic.
- **Never a step back.** When satisfaction drops sharply, DI goes back to the last good strategy statistics, not to none, and stops adding to the memory until it recovers. The evolve job refuses to publish a model built from fewer events than the one already live.

### Every export works, and is tested
- **Photos load again in new designs.** Since 2.1, the photo loader was written inside a template string, so `https:\/\/` turned into `https://` and the `//` commented out the rest of the script. Photos in composed designs, and in agent designs with photos, never loaded. Fixed, with a test that compiles every script DI puts into a design.
- **`npm run test:exports`** opens a production build in a real browser and clicks every item in the Export menu for an agent landing page, a composed post and an 8-slide deck: 54 exports, all passing.
  - PNG and JPEG come out at 2x, one per slide for decks.
  - PDF and PowerPoint have one page or slide per slide, with editable text.
  - The Photoshop and Illustrator scripts parse, both downloaded and copied.
  - The React component parses as TSX.
  - The SVG is well-formed, and the Figma paste puts SVG on the clipboard.
  - The HTML file and copy, and the CSS, DTCG JSON, Tailwind and DESIGN.md tokens, all check out.
- It runs in CI on every pull request.

## 2.2.0

A skill builder, a security gate every skill has to pass, 25 new skills, and website numbers that come from the real data.

### Skill builder
- **`/skills` in the Studio.** Describe a job and DI writes the SKILL.md, or paste one (or a GitHub link) and DI improves it. It runs on the free models and usually takes 10 to 40 seconds.
- **Learns from real skills.** It searches DI's own library first, then GitHub. With a token it uses code search for SKILL.md files; without one it searches the `agent-skills` and `claude-skills` topics. Only MIT and Apache-2.0 repos are used, and the page shows a link and licence for each reference.
- **Scanned before any model reads it.** Every reference goes through DI's security scan first. A flagged one is dropped and you're told why. The draft is scanned again before you see it.
- **Checked against the Agent Skills rules.** Name, a description that says when to use the skill, sections, numbered steps, examples, what to avoid, a final checklist, under 500 lines, nothing dated, no hedging. You get a 0-100 score and a fix for every failed check. When a draft falls short, DI sends it back once with the exact fixes.
- **Check a skill instantly,** with no model involved. Edit the result on the page and the checks update as you type.
- **Everywhere else too:**
  - On the hosted MCP server: `find_skills`, `check_skill` and `build_skill`.
  - Over plain HTTP: `POST /api/skills/check`.
  - As a core tool: `di_check_skill`, which brings DI to 29 tools.
- In live runs:
  - A new poster-layout skill scored 100/100 in 10 seconds.
  - An existing skill went from 75 to 100 in 34 seconds.

### Every skill passes the scan before it's added
- **`skills.lock.json`** holds a SHA-256 for every skill folder.
  - A folder gets its line only after DI's security scan finds nothing high in it.
  - A skill added by hand, or edited after its scan, fails CI until it is scanned again with `npm run skills:lock`.
- **`scripts/vendor-skills.ts`** locks the skills it imports and refuses any that fail.
- **One copy of the scanner.** The scan rules and the skill checker now live in pure modules (`src/security/scan-rules.ts`, `src/security/skill-lint.ts`), copied into the Studio by the brain build, so the CLI, the lock and the Studio scan the same way. A test fails if the copies drift.
- **Fewer false alarms,** both checked by hand:
  - "Never tell the user to edit a file" (telling the agent to do the work itself) no longer counts as concealment.
  - "Post ... design tokens" no longer counts as sending secrets.

### 25 new skills (783 bundled, 808 in all)
- From 14 MIT and Apache-2.0 repos, every one scanned, locked and read by hand:
  - **Logos and marks:** a logo method with measured references and a logo method from Rob Janoff's book.
  - **Typography and type tools:** fitting an open font to measured proportions, web typography with a 10-point check, and spacing rhythm.
  - **Design systems:** extracting a design system from a shipped app, and token audits.
  - **Reviews and craft:** screenshot-led UI review, Awwwards-level craft, a simplicity review, and Norman's affordances.
  - **Colour, alignment, icons and restraint:** prefixed `raphaelsalaja-`.
  - **Posters:** a Swiss poster system and poster style transfer.
  - **Data and maps:** editorial data design, data as physical metaphors, infographics, and choropleth and poster maps.
  - **Print:** magazines, brochures and posters.
  - **Art direction and carousels:** evidence-led art direction, and Xiaohongshu carousels.
- Rejected (details in the PR):
  - Repos whose scripts send API keys to third-party gateways, or that ship opaque zips.
  - A CLAUDE.md that tells agents to commit as the repo author.
  - Licences other than MIT or Apache-2.0.

### Website numbers that stay true
- The landing page strip now reads from the data the Studio runs on:
  - 808 skills
  - 155 design references
  - 21 free models that passed the latest daily test
  - 14 formats
  - 13 directions
  - 0 keys
- README, docs, plugin files and AGENTS.md agree on 29 tools, 28 OpenAPI operations and 783 vetted skills. A new test fails CI if any of them drift from the registry or the catalog.

### Better designs
- **Invented web addresses and social handles are caught.** A poster that adds "blueroom.co.uk" or "@blueroommcr" when the brief gave neither is now flagged like an invented price or date. A page on the brief's own site is fine.
- **Race order:** Nemotron 3.5 Super VL, a vision model, no longer starts every race. It won on speed with plainer layouts than ERNIE 5.5 or DeepSeek V4 in production.

## 2.1.0

DI now works from any AI app, shows you something worth watching while it designs, and checks its own work harder.

### Use DI from any AI
- **Remote MCP server** at `https://di-studio.vercel.app/api/mcp`. No key, no install: add the URL as a connector in Claude, ChatGPT (developer mode), Cursor, VS Code, Windsurf, Gemini CLI, Codex, Zed or Goose. Tools: `design` (any of DI's formats, with brand colour, light or dark, and a reference site), `refine_design`, `list_formats` and `design_rules`. Streamable HTTP and stateless, protocol versions 2024-11-05 to 2025-11-25 plus the 2026-07-28 style, with progress updates and keep-alives while a design runs.
- **REST** at `/api/v1/design` with an OpenAPI file at `/api/openapi.json`, and `/llms.txt` so any model can find out how to call DI.
- **`/connect`**: copy-paste setup for every app above, plus `mcp-remote` for apps that only speak stdio.
- Designs made outside the Studio now load DI's own watermark-free photos too, at a lower rate per visitor.

### A build screen instead of code
- While a design streams, the Studio shows the brief taking shape: the brand name in the chosen display font, the palette, a wireframe that fills in, seven plain-language steps, a clock and tips. No code on screen. Once the preview can render, a small progress pill sits over it.
- A short chime plays when the design is ready (toggle "Sound when ready"), and the tab title says so if you were looking elsewhere.

### Better designs
- **Runner-up:** in Best mode the second model keeps going after the first finishes. If the critic rates the first design 8/10 or lower, it scores the other model's design too and DI keeps whichever is better.
- **Two critic rounds:** a design still at 6/10 or lower after the critic's fix gets a second pass. DI keeps the best-rated version every time.
- **Empty-space check:** posters, posts, stories and slides with a large empty band are sent back to be recomposed (bigger type or visual, or the layout spread over the whole canvas), never padded with made-up facts.
- **Real fonts in critic screenshots:** web fonts are embedded before capture, so the critic judges the type you actually see. The critic is also told never to ask for addresses, prices or other facts the brief didn't give.
- **The critic waits for the photos.** It used to take its screenshot the moment the page appeared, before photos arrived, then ask to "replace the empty block with an image" (the block was the image). Now it waits up to 40 seconds for the photos in view, and if any are still loading it is told to judge them as filled.

### 23 new skills (758 bundled)
- From 10 MIT-licensed packs: typography audits, UI verification, UI animation and product design (mblode); design-system drift, component and token audits (design-system-ops); web and WebGL animation, shaders and particles (iart-ai); art direction, collateral design and brand strategy (zstvns); data visualisation, email design, generative art, motion and UI craft. All passed DI's security scan.

## 2.0.0

DI Studio grows from a template filler into an agent studio that runs on free models end to end.

### Edit any part, cut out any photo, export to PowerPoint
- **Select & change.** Click any heading, card, photo or section in the preview (*Wider* takes the block around it) and say what should change. Only that element goes to the models through `/api/region`, with the page's own CSS as context; two free models race and the first good answer is spliced back in place. A change lands in seconds and nothing else on the page moves.
- **Background removal.** Select a photo and press *Remove background*: free BiRefNet Spaces (MIT) cut out the subject, on the server with `HF_TOKEN` first (`/api/cutout`), then from the visitor's browser with no key. Cut-outs live in the design as small transparent WebP files and are kept out of model prompts on every later edit (`lib/assets.ts`).
- **PowerPoint export.** Every page or slide becomes an editable slide built from DI's exact layers (shapes, corners, strokes, shadows, photos, icons, text boxes with the same line breaks). Opens in PowerPoint, Keynote and Google Slides.

### Agents that design, not templates
- The model writes the whole page from a DESIGN.md reference (155 vendored, from awesome-design-md, weft and awesome-claude-design, remixes included), with a live streaming preview and a safety net for crashing scripts.
- Render audit and auto-fix loop: text that collides or gets cut, broken scripts, sideways scroll and facts the brief never gave go back to the model once, and the fix is kept only if it scores better. A free vision model critiques the result.
- Best mode races two free models on different providers; a judge ranks whole-page designers and penalises misspelled brands and placeholder text. A reference field takes a website URL, a DESIGN.md or an image.
- Theme panel (Auto/Solid/Gradient colour, corners, fonts, light/dark) swaps tokens under any design instantly, with no model call.

### Free models, free photos
- A keyless free pool (Kilo, BlockRun, OVHcloud, Pollinations, ch.at and more) with task-aware routing, hedged requests, a learned ranking per format, and a daily measurement workflow. Every model is in a registry, and `/api/free?roles=1` shows who does which job.
- A gateway that lists a paid model among its free ones (Kilo's `recursive/flint-v1.1` answers 401 "paid model") now rests only that model. Before, one such refusal could bench every free model on that provider for a day.
- Watermark-free photos from free Hugging Face Spaces (Z-Image Turbo, FLUX.1 Schnell, SD 3.5 Turbo, SDXL Lightning, Qwen Image): on the server with `HF_TOKEN`, anonymously, then from the visitor's browser, before falling back to keyless Pollinations.

### Learning, security, brand
- Self-learning works end to end: anonymous events land on the `di-learning` branch and `DI evolve` retrains every 2 hours.
- Security sweep: SSRF guard for every visitor-supplied URL, a stricter skill scanner, Checks CI and Dependabot. Only `main` builds on Vercel, so previews no longer burn the daily deploy limit.
- Brand v2 (lens mark, aqua to magenta), the landing page, the `/brand` page and a 47-second launch film made in code.

### 74 new skills and two new DI packs
- 74 more vetted skills (MIT and Apache-2.0), bringing the bundled library to 735: diagram design, eight slide systems, an academic deck guide, body-text typography rules, anti-slop and taste skills, award-level site craft and judging, motion and film, icon sets, image-comp prompts and 34 design and UX skills (forms, onboarding, booking, brand strategy, IA, usability testing). Each one passed DI's security scan; four that failed it were left out (a remote install piped into PowerShell, two that point at keychains or credential folders, and one false alarm kept out anyway).
- Two new DI packs: `di-slides` (decks by kind: pitch, consulting, academic, sales, training) and `di-diagrams` (architecture, flows, timelines and infographics in clean SVG).
- Six DI packs upgraded with what those skills do best: `di-anti-slop-design` (tells the audit can't see yet, and a final "remove one accessory" pass), `di-typography` (body text first, and type in motion), `di-graphic-design` (icon sets), `di-motion-design` (films, promos and openers), `di-ux-principles` (multi-step forms, onboarding and booking) and `di-landing-pages` (poster-worthy frames, and judging a page like an awards jury).
- DI Studio now adds DI's own pack for each format to the prompt: a deck gets `di-slides`, a landing page `di-landing-pages`, a post or story `di-ad-creative`, an app screen `di-ux-principles`, and so on.

### Designs state only what the brief gives
- DI no longer makes things up. Landing pages, decks and emails used to get invented offers ("Claim a free session", "Free delivery over £45"), price lists, opening hours, street addresses, stats ("94% renew"), ratings and testimonials, because DI's own prompt allowed "placeholder figures" on them. Now every page people publish (landing, post, story, poster, carousel, deck, email, motion) follows one rule: no offer, price, date, hours, address, contact, statistic, rating or testimonial unless the brief gives it. App screens and dashboards still get realistic sample data, and a product screen drawn inside a landing page can too, marked `data-di-sample`.
- DI's checker now catches offers and promotions, 24-hour times, opening days, percentages and counts, ratings, emails, street addresses and customer quotes, not only dates, prices and phone numbers. Anything it finds goes back to the model for a fix pass, and when models race, a design that makes things up loses to one that doesn't.
- The section composer drops made-up stats, logos, testimonials and pricing from a fresh page and leaves those sections out, and its backup copy no longer promises free classes, early-bird tickets or free returns.

### Site and repo polish
- Design Intelligence is now MIT-licensed (`LICENSE`). DI's 23 own skill packs say so too; bundled third-party skills and design references keep their own licences.
- The launch film has one control now: a play/pause button that fades away while it plays. No captions, no native control bar, no badge, and the "Film · 0:47" measurement line above it is gone. The transcript stays below the film for anyone who can't play sound.
- Fixed on the landing page: the "Design it" button sat lower than the brief text, the logo sat 4 px above the nav links, the "DI Studio" label covered the transaction card in the compare slider, phone mockups covered the "Websites and apps" text on phones, the MCP install tab was cut off on phones, and the tag line wrapped awkwardly at 390 px. In the Studio, "DI Studio" no longer breaks onto two lines on phones.
- New README with a theme-aware banner (`scripts/brand/build_banner.py`), a gallery of real DI pages, and the reference material folded away.
- Every open dependency update is in: TypeScript 7, React 19.3, the OpenAI and Anthropic SDKs, Node types and actions v7, each checked with lint, tests, a production build and a film render. Dependabot now sends one grouped PR per project instead of one per package.
- CI's headless browser gets 30 s to start, which fixes a flaky MP4 test on busy runners.

### Skills
- 661 vetted skills ship in the repo, including 13 new ones (Apache-2.0): Swiss decks, brand kits, brand extraction, reference contracts, magazine articles, data reports, 3D device mockups, liquid heroes, redesign and style skills. Every one passed DI's security and prompt-injection scan.

### Exports that open as real layers in Figma, Photoshop and Illustrator
- New layer reader (`apps/studio/public/vendor/di-layers.js`): every colour normalised to RGB (themes use `oklch` and `color-mix`, which design apps could not read, so Figma got empty fills), text split into the rows the browser drew with exact baselines, `::before`/`::after` content (step numbers, quote marks, markers) turned into real layers, photos cropped like `object-fit` and embedded with their corners, gradients and textures rasterised, closed `<details>` left out, every slide of a deck.
- Figma: the clipboard paste now carries exact text, embedded photos, clip paths and Figma-style shadows; the plugin builds image fills, per-side borders, drop shadows, real font styles and one frame per slide.
- Photoshop and Illustrator: new `.jsx` scripts (download or copy) rebuild the design as shape layers with corner radii, strokes and shadows, editable point text in the design's fonts, embedded photos and vector icons, grouped by page section. Missing fonts fall back and are fitted to the original line widths, with a list of what to install.
- Composer layouts: a fit system that sizes headings and figures to their column, subgrid-aligned cards and steps, an immersive photo hero, a gallery and a footer wordmark; a geometry audit (`npm run layout`) over 30 pages at four widths.

## 1.2.0

### DI Studio works free with no key
- Built-in free model pool (`apps/studio/lib/freePool.ts`): the owner's free-tier keys from env (Gemini, Groq, Cerebras, OpenRouter `:free`, NVIDIA, GitHub Models, Mistral, SambaNova, Hugging Face, Pollinations, custom endpoints; several keys per provider), live discovery of free models, ranking by design quality and learned reliability, rotation across models, providers and keys with per-model and per-key cooldowns, a keyless last resort, and a per-visitor daily allowance.
- Visitors' own keys go first; the pool backs them up. Opt out in the keys dialog.
- Continuation calls finish long designs on free models with short output limits; automatic retry with a smaller budget on output-limit errors.
- `/api/free` status, `?probe=1` key health, `?probe=design` end-to-end design test.

## 1.1.0

### Fully automatic learning
- `src/learning/core.ts` (shared with DI Studio): implicit signals (picks with passed-over directions, exports, refines, model outcomes) alongside ratings; model reliability with latency; a Thompson-sampling bandit over prompt strategies; a satisfaction circuit breaker.
- DI Studio: `/api/learn` stores anonymous events on the `di-learning` branch; generation reads the live learned model and strategies (10-minute cache), orders models by learned reliability, and records every model outcome server-side. Opt-out toggle in the studio.
- `DI evolve` now runs every 2 hours and commits straight to `di-learning` (no PRs, `main` untouched). With `DI_EVOLVE_API_KEY` it evolves new strategies from the winners under strict guardrails and retires losers.
- CLI, MCP and server refresh the learned model in the background every 6 hours; `di_record_feedback` sends ratings automatically when `DI_LEARN_ENDPOINT` is set. `DI_LEARNING=off` disables everything.

### Skills: 559 bundled
- 242 more vetted skills: Owl-Listener designer skills (UX laws, research, critique, systems), dembrandt UI/UX and HCI skills, ui-craft, genjutsu, Trystan-SA UX review and research, julianoczkowski designer skills, TypeUI, StyleSeed, design-extract, Swiss design, scroll-craft, gridgeist, structural grid, mono-colour, UI design brain, design-motion-principles, ux-audit and more. Eight flagged by the scanner were left out.

## 1.0.0

### DI Studio (`apps/studio`)
- Next.js web studio and landing page: 14 formats, 3 parallel directions, chat refinement, inline text editing, version history.
- Bring any key: 19 providers plus any OpenAI-compatible or local endpoint. Keys are detected, verified and their models ranked for design; generation rotates across keys and models on rate limits, empty credit, bad keys and outages.
- DI's engine and skill plans are compiled into the Studio (`npm run brain`), so the model designs inside contrast-solved tokens with the right skills for each format.
- Sandboxed preview with a postMessage bridge: in-page quality audit with one-click fixes, captures and layer extraction.
- Exports: Figma (native SVG paste and the new `apps/figma-plugin`), PNG/JPEG, PDF, SVG, HTML, React `.tsx`, tokens (CSS, DTCG JSON, Tailwind v4).

### Collective learning
- `src/learning/collective.ts`: anonymous, validated feedback events; Bayesian, bounded, per-source-capped aggregation into `data/public/learned.json`; lessons from recurring complaints.
- The router multiplies skill scores by learned weights and adds lessons to plans; concept selection blends global priors under personal taste.
- `di_record_feedback` takes tags and returns a prefilled GitHub issue link; `scripts/evolve.ts` and the weekly `DI evolve` workflow harvest, retrain, test and open a PR. Issue form `Rate a design`.

### Skills: 317 bundled
- 196 more vetted MIT skills via `scripts/vendor-skills.ts` (text only, commit-pinned, security and prompt-injection scanned; two flagged skills were left out): Meng To web design, UI and illustration; brand building; motion graphics; UX/UI agent skills; logo design; interface-design; LottieFiles motion; refactoring-ui; Material 3; design-dna; motion-ref; reanimate; extract-design-system; oil-ui; garden-skills.
- 8 new DI packs: `di-creative-director`, `di-brand-identity`, `di-typography`, `di-layout-responsive`, `di-ux-principles`, `di-web-design`, `di-graphic-design`, `di-learning`.
- Router topics for layout, UX, graphic design and motion graphics.

### Install
- `scripts/install.sh` one-liner, Claude Code plugin marketplace manifests (`.claude-plugin/`).

## Unreleased

### Type one thing
- **Intent engine** (`src/skills/intent.ts`): one free-text request becomes the right DI action.
  - **Jobs:** design a project; fix, audit or critique a page; a motion-graphics video; a 3D scene; a palette, typography, tokens or a logo; a spring or motion system; creative directions; a skill plan.
  - **Values kept verbatim:** brand colours (hex or words like teal or sage), dark or light, motion level, hero visual (3D/shader/mockup/art), labelled copy (`headline "…"` or `headline: …`), file paths and URLs, the video template, the 3D scene and AAA.
  - **Context-aware:** "for a wellness app" is context, not a deliverable, and a file path's folder names are never read as intent.
  - **Honest about gaps:** it reports what's missing (e.g. which page to fix) instead of guessing.
- **`di_do` tool:** the first tool in the registry (28 tools; 27 REST operations).
  - Each job type pins its own skill topics, so a palette job gets colour specialists, then `di_do` runs the right tool and returns what it understood, the result and the skills used.
  - `dry_run` shows the plan without running anything.
- **Everywhere:**
  - The CLI accepts `di "<anything>"` and `di do "<request>" [--dry-run]`.
  - A new MCP prompt, `design`, takes one argument.
  - The MCP instructions and DI's agent use `di_do` first.
- **Verified end to end:** one sentence produced a dark landing page with the headline kept verbatim, the teal accent and a 3D globe hero, with QA 99/100 in 18 s. 18 real requests all route correctly.

### More skills: 109 vetted, bundled in the repo
- **64 new skills**, each reviewed for injection, secret access, network and exec instructions, then vendored text-only and commit-pinned:
  - three.js (13)
  - web quality: accessibility, performance, Core Web Vitals, SEO (6)
  - UI/UX intelligence data: styles, colour and UX guidelines (7)
  - canvas design, generative art, theme building and web app testing
  - view transitions, composition patterns, React and React Native best practices
  - design-system and DESIGN.md tooling (8 more)
  - GSAP frameworks and utilities
  - interface craft (7 more)
  - conversion and UX-copy skills (12)
- **Upgraded:** the 7 `better-*` skills and 6 GSAP skills now include their full reference folders.
- **Excluded:** scripts, fonts, images and data catalogues over 500 KB, each recorded with its reason in `SOURCE.json`. Remotion's skills were not vendored because they have no open licence.
- **`external-skills/catalog.json`** is the single source of truth for vetted skills. Tests check that the catalog and folders match in both directions.
- **UI/UX intelligence data:** DI's importer now reads the vetted, vendored copy first, so it works in any clone.
- **Registry:** 1,803 skills (4 DI, 109 vetted, 1,690 local), with 1,076 fully indexed.
  - The frontmatter parser now handles plain multi-line YAML descriptions.
  - The category classifier knows typography, layout, onboarding, pricing, conversion, Core Web Vitals and component states.
  - The router recognises springs, easing and gestures as motion, and gives specialists a name-match boost.

### Skill intelligence
- **Skill router** (`src/skills/router.ts`): turns a brief or task into a skill plan.
  - It works out which topics are involved: UI craft, anti-slop, motion, 3D, accessibility, typography, colour, brand, mobile, data, review, copy, or image-to-UI.
  - It ranks skills by relevance × quality × trust (DI > vetted > local), keeps no more than two per pack, and drops meta "router" skills.
  - It extracts each skill's strongest rules from its principle and checklist sections, and names the DI check that enforces each topic.
- **Fixed precedence in every plan:** the user's explicit instructions, then accessibility and legal requirements, then DI's verified system, then skill guidance. The AI brain's copy and critique prompts and DI's agent loop are told to keep the user's command intact.
- **Pipeline:** `di_design_project` routes every brief (`use_skills`, default on).
  - The plan steers art direction, copy and the vision critique.
  - It's recorded in `manifest.json`, the project README and the review board ("Skills applied"), and returned to the calling AI with load hints.
- **Everywhere:**
  - A new `di_skill_plan` tool (27 tools; 26 REST operations).
  - The CLI gains `di skills plan "<task>"`.
  - MCP prompts `design_with_skills` and `use_skill` (any skill with its full instructions attached).
  - DI and vetted packs are listed as `di://skills/<name>` resources.
  - Skill names autocomplete over MCP `completion/complete`, and the `completions` capability is now declared.
- **Security:** only rules from DI and vetted packs are injected into model prompts. Local skills are suggested by name ("unreviewed — load and judge"). A test proves a planted local rule never reaches a prompt.
- **Portable registry:** repo skills are stored as `@di/…`, so the committed registry works in any clone. Older home-relative entries are re-anchored automatically.

### Docs
- **README redesigned** with a new banner:
  - a "why DI" section, quick start, how-it-works diagram, and setup for every AI;
  - a skills section (tiers, routing, precedence, use anywhere) and copy-paste recipes;
  - quality categories, a tool and CLI reference, configuration, project layout and credits.
- **SECURITY.md rewritten** with a checklist, skill trust tiers, vendoring policy, router precedence, rendering and supply chain notes, and how to report.

### Skills
- **Vendored 29 more third-party design skills** into `external-skills/`, each reviewed before inclusion and pinned to an upstream commit:
  - frontend design and interface polish (Apache-2.0)
  - designed-not-generated layout rules (MIT)
  - UI examples, image-to-UI and anti-slop UI skills (MIT / Apache-2.0)
  - 20 design-engineering and animation skills (MIT)
  - web design guidelines (MIT)
  - frontend taste, with its references and library
- **Text-only vendoring.** Only instructions, references, data and licences are copied in. About 43 MB of executable tooling and demo assets stays out, including a launcher that downloads and runs a native binary. Each `SOURCE.json` lists what was excluded, why, and the DI tool that replaces it.
- **Vendored skills are first-class.** `external-skills/` is now indexed by `di_search_skills` and `di_load_skill`. Loading a vendored skill returns its provenance: licence, commit, exclusions and DI equivalents.
- **Fixes:**
  - The frontmatter parser now reads YAML block scalars (`>-`, `|`) and quoted strings, so long descriptions are no longer indexed as ">-".
  - Native-tool hints match the skill name first, and review/critique skills map to the audit, fix and critique tools.
- **Tests:** a new suite (`tests/skills.test.ts`) enforces provenance, licences and the no-executables policy.

## 0.5.0 — 2026-11-28 — "Motion, 3D and taste"

### Motion for the web
- **Spring physics.** Analytic under-, critically- and over-damped solutions compiled to CSS `linear()`, with true settling time, overshoot and a cubic-bezier fallback. Six presets.
- **Per-archetype motion language** across 13 archetypes and 4 intensities:
  - reveal styles (fade-up, blur-up, scale-in, clip-up, mask-wipe);
  - split-text headlines (words or lines) that keep one screen-reader copy;
  - count-ups that keep the final value in the DOM;
  - chart draw-ons, magnetic CTAs, and lift/tilt/spotlight card physics;
  - scroll-driven parallax and a progress bar in pure CSS;
  - a pausable logo marquee and View Transitions.
- **Runtime.** It is dependency-free (~6 KB) and compositor-only. Content stays visible without JS, and `prefers-reduced-motion` gets still states.
- **Site-wide pause control (WCAG 2.2.2).** It is remembered across pages, and the shader, 3D and marquee runtimes all honour it.

### Live shaders and real-time 3D
- **Seven WebGL shader backgrounds:** mesh, aurora, flow, halftone, topographic, grain and waves.
  - WebGL2 with WebGL1 fallback, DPR and resolution caps, and an fps throttle.
  - They pause off-screen and in background tabs, and render one still frame under reduced motion.
- **Contrast is guaranteed over animated backgrounds.**
  - Each shader output is a convex mix of the palette in linear light plus bounded grain.
  - The scrim opacity is solved per channel in encoded sRGB, which is how browsers composite, and covers the canvas fade-in.
  - QA re-derives the bound from the live page and fails any text that misses it.
- **Six art-directed Three.js scenes:** orb, glass knot, particles, globe, device (phone with live brand UI) and clay shapes.
  - three.js 0.187 is tree-shaken by esbuild into one cached classic script (~140 KB gzip) and lazy-loaded near the viewport.
  - Scenes work offline and from `file://`.
- **Hero planning by archetype and industry:** mockup, art, shader or 3D. Briefs that say "3D/WebGL/immersive" or "shader/gradient mesh" opt in, and `hero_visual` overrides.

### Motion graphics → MP4
- **Five templates:** logo sting, kinetic type, product reel, stat counter and 9:16 story. Each exports as a verified H.264 MP4 with a settled poster frame, next to its editable HTML timeline, brand loaders and a Lottie badge. Story end cards carry the brand mark.
- **Frame-exact export without ffmpeg.**
  - Web Animations and WebGL frames are seeked deterministically, then encoded in the capture page with WebCodecs, using back-pressure on `dequeue` events.
  - An in-house faststart MP4 muxer packages the result, and DI plays the file back in a browser to verify it.
- **Fixed:** encoding in a second tab stalled because Chromium throttles rendering in background tabs, and the capture timed out.

### Quality
- **New audit categories.**
  - `performance`: LCP, CLS and long tasks are captured from first paint. Gzip page weight is measured from what the DOM references, against JS and page budgets. Timings from a software GPU are reported, never failed.
  - `motion` hygiene: layout-thrashing keyframes and transitions, `transition: all`, and endless motion without a pause control.
- **Visual anti-slop lint:** gradient and glass overuse, centred-everything layouts, emoji icons, weak hierarchy, monotonous section rhythm, mixed icon styles and placeholder copy.
- **Settled captures.** QA screenshots and previews now wait for entrance animations, count-ups and WebGL first frames.
- **Design-director rules in the vision critic.** The AI critic reviews against the same anti-slop and motion rules the deterministic audit enforces.
- **Fixed: clip-path reveals never fired.** Chromium measures intersection through an element's own `clip-path`, so `clip-up`/`mask-wipe` reveals stayed hidden for good. These elements are now observed through their unclipped parent, and a regression test covers all six reveal styles.
- **Fixed: wrong industry for publications.** A brief for "a magazine about food" was classified as a restaurant. What a business *is* now beats what it is *about*, and a new publishing content bank adds editorial copy, membership tiers and a "Story" record type.
- **Globe art direction.** Flat brand colours skip tone mapping, the body uses a brand tone, and a Fresnel halo composites correctly on light and dark pages.

### Tools, skills, interop
- **Four new tools** (26 in total, 25 over REST/OpenAPI): `di_motion_system`, `di_spring_easing`, `di_3d_scene` and `di_motion_video`.
- **`di_design_project` gains** `motion`, `hero_visual` and `motion_templates`. The CLI gains `--motion`, `--hero` and `--motion-templates`.
- **DI's own skill packs ship with the repo** and are indexed first: `di-motion-design`, `di-web-3d` and `di-anti-slop-design`. Also fixed: discovery skipped `skills/design-intelligence` because the folder shares the repo's name.
- **Tests:** 35 in total, 12 of them new for motion, 3D, video, the scrim proof and reveals.
- **Skill search ranks by relevance × a deterministic quality score**, and classification now checks the skill name first.
- **Expanded native mapping** for 3D/WebGL, springs, video and motion skills.
- **Dependencies:** `three` 0.187.0 and `esbuild` 0.28.2, both pinned.

## 0.4.0 — 2026-11-28 — "Any AI, real deliverables"

### Design engines
- OKLCH color engine with gamut mapping, seed-anchored tonal scales, contrast-*solved* light/dark semantic themes, CVD-tuned status colors (Machado 2009 simulation), and chart palettes.
- Typography engine: 24 SIL OFL pairings with overuse penalty; fluid `clamp()` modular scales per context.
- Layout and motion foundations.
- 13 creative-direction archetypes; brief analysis (industry, people-only audience, tone, deliverables, WCAG level, RTL); three distinct concepts scored with learned preferences.
- Token export: W3C DTCG 2025.10 JSON plus CSS, SCSS, Tailwind v4/v3, SwiftUI, Android XML (light/night) and Jetpack Compose.
- Parametric vector logo system (12 marks, suite, lockups).

### Production
- Composition engine: landing, portfolio, product, dashboard, mobile app screens, living style guide, brand guidelines PDF, business card with bleed, A3 poster, social set in 7 sizes, 16:9 deck, HTML email, motion title card (APNG + Lottie), generative art.
- Exports: zero-dependency CDP browser engine producing PNG/JPEG, PDF via CSS `@page`, APNG assembled without decoding, PNG-in-ICO favicons and a PWA manifest.
- Rendered QA (computed contrast, 2.5.8, names, structure, focus, reduced motion, overflow at 3 breakpoints, grid-blowout detection, runtime errors, consistency) with automatic remediation.
- Autonomous pipeline with review board, manifest, learning entry and optional QA-guarded AI vision critique.

### Universal AI interop
- One tool registry (22 tools) exposed as:
  - MCP over stdio and Streamable HTTP, dual-era (2026-07-28 stateless + 2024-11-05…2025-11-25)
  - REST plus OpenAPI 3.1
  - OpenAI, Anthropic and Gemini function schemas
  - the CLI and a provider-agnostic agent loop
- 35 LLM providers (Anthropic, OpenAI, Gemini, DeepSeek, GLM, Qwen, Kimi, MiniMax, Mistral, xAI, Groq, OpenRouter, Ollama, LM Studio, vLLM… plus `custom`) through the official Anthropic and OpenAI SDKs. LLM use is opt-in.
- Creative brain (strategy, art direction, copy with an anti-slop rewrite pass, vision critique).
- `di connect` configs for 20 clients; `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot and Cursor rules, `llms.txt`, and DI as an Agent Skill.

### Skills, security, fixes
- Skill runtime: full-text search, progressive loading, confined resource reads, honest executability classification, approval-gated sandboxed scripts.
- Security:
  - The server binds localhost by default and requires a token for network binds.
  - File access is confined (realpath-checked).
  - Secrets and home paths are redacted from outbound text.
  - Private knowledge never goes over HTTP.
  - `/api/search` no longer leaks private domains.
- Fixes:
  - The anti-slop gate now checks visible text only, so `<input placeholder>` is no longer flagged.
  - DI resolves its data folder independently of the working directory, so MCP clients can launch it from anywhere.
  - `.env` values now reach every module.
- 17 new tests (23 total).

## 0.3.0 — 2026-11-28
- Added Permanent Research & Source Intelligence Engine (`src/research/source-registry.ts`) tracking 44+ vetted design, motion, 3D, token, accessibility, and QA projects with SHA-256 incremental change detection.
- Added Global Brand & Design Systems Intelligence Database (`src/research/brand-systems.ts`) covering Apple HIG, Material Design 3, Fluent 2, IBM Carbon, Shopify Polaris, Stripe, Linear, Vercel Geist, Airbnb, Atlassian, Figma, Notion, GOV.UK, GitHub Primer, Raycast, and Spotify.
- Added Honest Capability Matrix & Readiness Dashboard (`src/capabilities/capability-matrix.ts`) + `di matrix` CLI + `/api/matrix` Studio UI.
- Added `extract-design-md` and `manage-design-system` to the vetted MIT/Apache-2.0 skills.
- Upgraded `SkillDiscoveryEngine` to inspect `references/`, `resources/`, `examples/`, and `templates/` directories.
- Built `motion-engine.ts` (spring and GSAP-style easing, Lottie JSON generation), upgraded `multi-discipline.ts` across all 13 workflows (Brand Identity, SaaS Workspace, Motion, Social, UX Audit & Remediation, Generative Canvas 2D, Reference Design), and added `autonomous-runner.ts` self-healing quality loop.
- Upgraded `browser-renderer.ts` to capture both Desktop (`1280x800`) and Mobile (`390x844`) live `msedge.exe` screenshots and DOM checks.
- Created DI visual identity (`assets/di-logo.svg`, `assets/di-banner.svg`) and comprehensive documentation (`README.md`, `ARCHITECTURE.md`, `CAPABILITIES.md`).

## 0.2.0 — 2026-11-28
- Unified 835 active local skills + 14 MIT library skills + UI/UX design data CSVs + Knowledge Graph edges + Anti-AI-Slop detector + Figma deep ingestion.

## 0.1.0 — 2026-11-28
- Initial DESIGN INTELLIGENCE (DI) platform, SQLite dual-partition knowledge engine, 25 specialists, production, and WCAG 2.2 evaluation.
