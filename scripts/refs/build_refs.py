#!/usr/bin/env python3
"""
Builds DI's design reference library (apps/studio/lib/refs.json) from the DESIGN.md files vendored in
data/design-refs (MIT, see data/design-refs/NOTICE.md).

Each reference becomes a compact card: its mode, core colours, fonts with free Google Fonts substitutes, type
scale, shape and spacing, and a condensed guide (overview, palette, type, components, layout rules, do's and
don'ts) short enough for a free model's prompt. DI's agents design *from* these references: they borrow the
system (rhythm, type scale, density, component treatment), never the brand.

    python3 scripts/refs/build_refs.py

Needs PyYAML (pip install pyyaml). Run it again after updating the vendored files.
"""
import json, os, re, sys
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'data', 'design-refs')
OUT = os.path.join(ROOT, 'apps', 'studio', 'lib', 'refs.json')
GUIDE_MAX = 3600

# Free Google Fonts families DI can load. A reference's own font is kept when it is one of these.
GOOGLE = {f.lower(): f for f in [
    'Inter', 'Inter Tight', 'DM Sans', 'Open Sans', 'Sora', 'Geist', 'Geist Mono', 'Mona Sans', 'Hubot Sans', 'Poppins', 'Nunito Sans', 'Nunito',
    'IBM Plex Sans', 'IBM Plex Mono', 'IBM Plex Serif', 'Source Sans 3', 'Source Serif 4', 'Manrope', 'Space Grotesk', 'Space Mono', 'JetBrains Mono',
    'Playfair Display', 'Fraunces', 'Instrument Serif', 'Instrument Sans', 'Montserrat', 'Roboto', 'Roboto Mono', 'Roboto Flex', 'Lato', 'Work Sans',
    'Outfit', 'Plus Jakarta Sans', 'Figtree', 'Rubik', 'Archivo', 'Bricolage Grotesque', 'Syne', 'Unbounded', 'EB Garamond', 'Cormorant Garamond',
    'Libre Baskerville', 'Lora', 'Newsreader', 'Hanken Grotesk', 'Schibsted Grotesk', 'Public Sans', 'Onest', 'Albert Sans', 'Urbanist', 'Lexend',
    'Bebas Neue', 'Oswald', 'Anton', 'Barlow', 'Barlow Condensed', 'Familjen Grotesk', 'Funnel Display', 'Funnel Sans', 'Red Hat Display',
    'Red Hat Text', 'Noto Sans', 'Noto Serif', 'Merriweather', 'PT Serif', 'Crimson Pro', 'Spectral', 'Bodoni Moda', 'Cormorant', 'Gloock',
    'Young Serif', 'DM Serif Display', 'Literata', 'Atkinson Hyperlegible', 'Karla', 'Epilogue', 'Chivo', 'Sometype Mono', 'Fira Code', 'Fira Sans',
]}
# Proprietary families seen in the references, mapped to the closest free one.
SUBST = {
    'sf pro': 'Inter', 'sf pro display': 'Inter', 'sf pro text': 'Inter', '-apple-system': 'Inter', 'system-ui': 'Inter', 'helvetica': 'Inter',
    'helvetica neue': 'Inter', 'arial': 'Inter', 'graphik': 'Inter', 'saans': 'Inter Tight', 'sohne': 'Inter Tight', 'söhne': 'Inter Tight',
    'sohne-var': 'Inter Tight', 'neue montreal': 'Hanken Grotesk', 'pp neue montreal': 'Hanken Grotesk', 'pp mori': 'Manrope', 'gt planar': 'Space Grotesk',
    'gt america': 'Inter Tight', 'gt walsheim': 'Outfit', 'gt super': 'Fraunces', 'gt sectra': 'Newsreader', 'tiempos': 'Newsreader', 'tiempos headline': 'Newsreader',
    'tiempos text': 'Source Serif 4', 'canela': 'Gloock', 'copernicus': 'Newsreader', 'styrene': 'Inter Tight', 'styrene a': 'Inter Tight', 'styrene b': 'Inter Tight',
    'circular': 'DM Sans', 'circular std': 'DM Sans', 'euclid circular a': 'DM Sans', 'cereal': 'DM Sans', 'airbnb cereal vf': 'DM Sans', 'roobert': 'Space Grotesk',
    'roobert pro': 'Space Grotesk', 'general sans': 'Plus Jakarta Sans', 'satoshi': 'Plus Jakarta Sans', 'cabinet grotesk': 'Bricolage Grotesque',
    'clash display': 'Syne', ' abc diatype': 'Inter Tight', 'abcdiatype': 'Inter Tight', 'diatype': 'Inter Tight', 'replit diatype': 'Inter Tight',
    'ft kunst grotesk': 'Hanken Grotesk', 'aeonik': 'Manrope', 'calibre': 'Inter Tight', 'founders grotesk': 'Inter Tight', 'atlas grotesk': 'Inter',
    'akzidenz-grotesk': 'Inter Tight', 'neue haas grotesk': 'Inter', 'nhaas grotesk': 'Inter', 'alliance no.1': 'Manrope', 'alliance no.2': 'Manrope',
    'texta': 'Figtree', 'garnett': 'Outfit', 'charlie text': 'DM Sans', 'charlie display': 'DM Sans', 'mona sans': 'Mona Sans', 'hubot sans': 'Hubot Sans',
    'ibm plex sans variable': 'IBM Plex Sans', 'inter variable': 'Inter', 'inter display': 'Inter Tight', 'notion sans': 'Inter', 'gitlab sans': 'Inter',
    'optimistic vf': 'Inter', 'optimistic display': 'Inter', 'wf visual sans variable': 'Inter', 'forma djr micro': 'Inter', 'source sans pro': 'Source Sans 3',
    'nvidia-emea': 'Inter', 'oracle sans': 'Inter', 'abc oracle': 'Inter', 'playstation sst': 'Inter', 'vodafone': 'Inter', 'systemia': 'Inter',
    'athauss': 'Inter', 'nouvelr': 'Inter Tight', 'pin sans': 'Figtree', 'pplxsans': 'Inter', 'cursorgothic': 'Inter Tight', 'ferrarisans': 'Barlow',
    'futura': 'Outfit', 'futura pt': 'Outfit', 'avenir': 'Nunito Sans', 'avenir next': 'Nunito Sans', 'proxima nova': 'Montserrat', 'gotham': 'Montserrat',
    'brandon grotesque': 'Montserrat', 'didot': 'Bodoni Moda', 'bodoni': 'Bodoni Moda', 'garamond': 'EB Garamond', 'times new roman': 'Newsreader',
    'georgia': 'Newsreader', 'ui-monospace': 'JetBrains Mono', 'sf mono': 'JetBrains Mono', 'menlo': 'JetBrains Mono', 'monaco': 'JetBrains Mono',
    'consolas': 'JetBrains Mono', 'berkeley mono': 'JetBrains Mono', 'geist mono': 'Geist Mono', 'commit mono': 'JetBrains Mono', 'courier new': 'Space Mono',
    'linear display': 'Inter Tight', 'linear text': 'Inter', 'stripe sans': 'Inter', 'sohne breit': 'Inter Tight', 'nike futura': 'Bebas Neue',
    'trade gothic': 'Barlow Condensed', 'helvetica now': 'Inter', 'manrope': 'Manrope', 'universal sans': 'Inter', 'polysans': 'Space Grotesk',
}
SERIF = re.compile(r'serif|garamond|tiempos|canela|copernicus|baskerville|playfair|fraunces|newsreader|lora|caslon|didot|bodoni|georgia|times|gt super|sectra|merriweather|spectral|crimson|literata|gloock|lyon|ivar|signifier|domaine|editorial', re.I)
MONO = re.compile(r'mono|code|courier|menlo|consolas|monaco', re.I)
CONDENSED = re.compile(r'condensed|compressed|narrow|bebas|oswald|anton|trade gothic|futura condensed|nike', re.I)

# How the reference library maps to DI's 13 directions (curated: each direction gets references with the same
# temperament). The matcher uses it, with the brief's industry, to pick a reference for each direction.
DIRECTION_REFS = {
    'swiss-precision': ['stripe', 'awesome-claude-design/mercury-x-linear', 'vercel', 'wise', 'ibm', 'mercury', 'cal', 'resend', 'weft/enterprise-saas'],
    'editorial-warmth': ['claude', 'awesome-claude-design/tavus', 'awesome-claude-design/granola-x-criterion', 'anthropic', 'wired', 'theverge', 'ghost', 'notion', 'weft/media-editorial', 'medium'],
    'dark-tech-luxe': ['linear.app', 'raycast', 'cursor', 'warp', 'x.ai', 'supabase', 'runwayml', 'elevenlabs', 'nvidia', 'weft/developer-tools', 'awesome-claude-design/warp-x-sentry', 'awesome-claude-design/ollama-x-elevenlabs'],
    'neo-brutalist': ['figma', 'gumroad', 'miro', 'dribbble', 'weft/creative-agency', 'v0'],
    'quiet-luxury': ['ysl', 'bugatti', 'apple', 'ferrari', 'lamborghini', 'oura', 'bmw'],
    'soft-organic': ['airbnb', 'starbucks', 'weft/health-wellness', 'headspace', 'oura', 'todoist', 'weft/african-mobile-first'],
    'playful-pop': ['figma', 'awesome-claude-design/canva', 'awesome-claude-design/notion-x-duolingo', 'awesome-claude-design/toss', 'spotify', 'pinterest', 'miro', 'duolingo', 'gamma', 'lovable', 'nintendo-2001'],
    'nordic-calm': ['notion', 'apple', 'cal', 'superhuman', 'awesome-claude-design/granola', 'weft/e-commerce-minimal', 'arc', 'loom'],
    'data-dense-pro': ['weft/fintech-dashboard', 'posthog', 'clickhouse', 'sentry', 'mixpanel', 'awesome-claude-design/datadog', 'retool', 'kraken'],
    'bold-sport': ['nike', 'playstation', 'bmw-m', 'lamborghini', 'spacex', 'tesla'],
    'civic-accessible': ['weft/african-mobile-first', 'wise', 'ibm', 'gitbook', 'mintlify', 'weft/enterprise-saas'],
    'retro-modern': ['dell-1996', 'nintendo-2001', 'mydealz', 'figma', 'gumroad', 'spotify'],
    'gallery-avant': ['weft/creative-agency', 'awesome-claude-design/stripe-x-a24', 'awesome-claude-design/vercel-x-pitchfork', 'framer', 'runwayml', 'midjourney', 'webflow', 'apple'],
}

CATEGORY_WORDS = [
    ('AI & LLM Platforms', r'\b(ai|llm|model|agent|inference|gpt|chatbot)\b'),
    ('Developer Tools & IDEs', r'\b(developer|ide|code|terminal|git|api|sdk|cli)\b'),
    ('Fintech & Crypto', r'\b(bank|payment|finance|fintech|crypto|trading|card|invest)\b'),
    ('E-commerce & Retail', r'\b(shop|retail|commerce|store|fashion|luxury|beauty)\b'),
    ('Automotive', r'\b(car|automotive|vehicle|motor)\b'),
    ('Media & Consumer Tech', r'\b(media|news|music|video|social|consumer|game|gaming|streaming)\b'),
    ('Enterprise & Consulting', r'\b(enterprise|consulting|b2b)\b'),
    ('Productivity & SaaS', r'\b(productivity|workspace|saas|team|project|calendar|docs)\b'),
]


def hexes(s):
    return re.findall(r'#[0-9a-fA-F]{6}\b', s or '')


def lum(h):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def font_of(name):
    """(original family, free substitute, kind) for a font-family value."""
    first = re.split(r',', str(name or ''))[0].strip().strip('"\'').strip()
    low = first.lower()
    kind = 'mono' if MONO.search(first) else 'serif' if SERIF.search(first) else 'condensed' if CONDENSED.search(first) else 'sans'
    if low in GOOGLE:
        return first, GOOGLE[low], kind, True
    for k, v in SUBST.items():
        if low == k or low.startswith(k + ' ') or low.replace('-', ' ') == k:
            return first, v, kind, True
    return first, {'serif': 'Newsreader', 'mono': 'JetBrains Mono', 'condensed': 'Barlow Condensed'}.get(kind, 'Inter'), kind, False


def sections(body):
    """[(level, title, text)] for every markdown heading."""
    out, cur = [], [0, '', []]
    for line in body.splitlines():
        m = re.match(r'^(#{1,4})\s+(.*)', line)
        if m:
            out.append((cur[0], cur[1], '\n'.join(cur[2]).strip()))
            cur = [len(m.group(1)), re.sub(r'^[\d.]+\s*', '', m.group(2)).strip(), []]
        else:
            cur[2].append(line)
    out.append((cur[0], cur[1], '\n'.join(cur[2]).strip()))
    return [s for s in out if s[1] or s[2]]


def chapters(body):
    """[(title, text)] where each chapter's text includes its sub-sections (palettes often live under ### Primary)."""
    secs = sections(body)
    out = []
    for i, (lvl, title, text) in enumerate(secs):
        parts = [text]
        for lvl2, t2, x2 in secs[i + 1:]:
            if lvl2 <= lvl:
                break
            parts.append(f'{t2}\n{x2}')
        out.append((title, '\n'.join(p for p in parts if p)))
    return out


def squeeze(text, limit):
    """Keeps bullets and short paragraphs, drops tables, code and long prose, within a character budget."""
    keep, n = [], 0
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith('|') or s.startswith('```') or s.startswith('>') or s == '---':
            continue
        s = re.sub(r'\*\*(.+?)\*\*', r'\1', s)
        s = re.sub(r'`([^`]+)`', r'\1', s)
        if len(s) > 260:
            s = s[:257].rsplit(' ', 1)[0] + '...'
        if n + len(s) > limit:
            break
        keep.append(s)
        n += len(s) + 1
    return '\n'.join(keep)


PICK = [  # (heading pattern, budget): the parts of a DESIGN.md that change what a designer does
    (r'overview|design overview|visual theme|atmosphere', 520),
    (r'whitespace|layout|grid|spacing philosophy|composition', 380),
    (r'component|button|card|navigation|hero', 620),
    (r'elevation|depth|decorative|imagery|iconography|illustration', 300),
    (r'motion|animation', 200),
    (r"^do$|do's|^dos|guardrail|principles", 420),
    (r"^don'?t|don'ts|avoid|anti-pattern", 380),
    (r'agent instructions|iteration guide|how to use', 300),
]


def build_card(slug, source, text, meta):
    fm, body = {}, text
    if text.startswith('---'):
        try:
            parts = text.split('---', 2)
            fm = yaml.safe_load(parts[1]) or {}
            body = parts[2]
        except Exception:
            fm, body = {}, text
    colors = {k: str(v) for k, v in (fm.get('colors') or {}).items() if re.match(r'^#[0-9a-fA-F]{6}$', str(v))}
    pick = lambda *names: next((colors[n] for n in names if n in colors), None)
    canvas = pick('canvas', 'background', 'bg', 'surface', 'canvas-light')
    ink = pick('ink', 'text', 'foreground', 'body-strong', 'ink-strong')
    primary = pick('primary', 'brand', 'accent')
    if not (canvas and ink and primary):
        # Prose-only DESIGN.md: read the palette section's hex values in order (labels decide where they can).
        pal = next((t for h, t in chapters(body) if re.search(r'colou?r', h, re.I) and hexes(t)), '')
        cands = []  # (label, hex) for every hex in the palette chapter, in order
        for l in pal.splitlines():
            for hx in hexes(l):
                cands.append((l.lower(), hx))
        def best(score):
            ranked = sorted(((score(l, h), i, h) for i, (l, h) in enumerate(cands)), key=lambda x: (-x[0], x[1]))
            return ranked[0][2] if ranked and ranked[0][0] > 0 else None
        # Canvas: named as the page or background AND very light or very dark (tints named "background" lose).
        canvas = canvas or best(lambda l, h: (3 if re.search(r'page|canvas|\bbg\b|color-bg|base background', l) else 2 if re.search(r'background|surface', l) else 0) * (1 if lum(h) > 0.8 or lum(h) < 0.03 else 0)) or '#FFFFFF'
        cr = lambda h: (max(lum(h), lum(canvas)) + 0.05) / (min(lum(h), lum(canvas)) + 0.05)
        ink = ink or best(lambda l, h: (3 if re.search(r'text[- ]primary|primary text|\bink\b|heading|foreground', l) else 2 if re.search(r'\btext\b|body', l) else 0) * (1 if cr(h) >= 7 else 0)) or ('#F5F5F5' if lum(canvas) < 0.2 else '#111111')
        primary = primary or best(lambda l, h: (3 if re.search(r'cta|button|primary action|brand', l) else 2 if re.search(r'primary|accent', l) else 0) * (1 if h.lower() not in (canvas.lower(), ink.lower()) and cr(h) >= 2 else 0)) or (cands[0][1] if cands else '#2563EB')
    mode = 'dark' if lum(canvas) < 0.2 else 'light'
    surface = pick('surface-1', 'surface', 'surface-card', 'surface-soft', 'canvas-soft') or canvas
    muted = pick('ink-muted', 'muted', 'mute', 'body', 'ink-subtle', 'ink-soft', 'slate') or ink
    border = pick('hairline', 'hairline-soft', 'border', 'divider') or None

    typo = fm.get('typography') or {}
    styles = [(k, v) for k, v in typo.items() if isinstance(v, dict)]
    px = lambda v: float(re.sub(r'[^\d.]', '', str(v)) or 0)
    display = max(styles, key=lambda kv: px(kv[1].get('fontSize')), default=(None, {}))[1]
    bodyst = next((v for k, v in styles if k in ('body', 'body-md', 'body-base', 'paragraph')), None) or next((v for k, v in styles if 'body' in k), {})
    monost = next((v for k, v in styles if 'mono' in k or 'code' in k), {})
    if not display:
        # Prose files: the first font family named in the typography section.
        tsec = next((t for h, t in chapters(body) if re.search(r'typograph|type', h, re.I)), '')
        fams = [f for f in re.findall(r'[`"]\s*"?([A-Z][A-Za-z0-9 .-]{2,40}?)"?\s*[,`"]', tsec) if not MONO.search(f) and f.lower() not in ('helvetica neue', 'helvetica', 'arial')]
        display = {'fontFamily': fams[0] if fams else 'Inter'}
        bodyst = {'fontFamily': fams[1] if len(fams) > 1 else display['fontFamily']}
    d_orig, d_free, d_kind, d_known = font_of(display.get('fontFamily'))
    b_orig, b_free, b_kind, _ = font_of(bodyst.get('fontFamily') or display.get('fontFamily'))
    m_orig, m_free, _, _ = font_of(monost.get('fontFamily') or 'JetBrains Mono')
    # A DESIGN.md that names a free substitute for its display face is followed.
    subs = next((t for h, t in chapters(body) if re.search(r'substitut', h, re.I)), '')
    if subs and not d_known:
        same_kind = [f for f in GOOGLE.values() if re.search(r'\b' + re.escape(f) + r'\b', subs) and (d_kind != 'serif' or SERIF.search(f))]
        if same_kind:
            d_free = min(same_kind, key=lambda f: subs.index(f))

    rounded = fm.get('rounded') or {}
    spacing = fm.get('spacing') or {}
    radius = {k: str(rounded[k]) for k in ('sm', 'md', 'lg', 'xl', 'pill') if k in rounded}

    lines = []
    desc = str(fm.get('description') or meta.get('blurb') or '').strip()
    if desc:
        lines.append(desc[:600])
    lines.append(f"Mode: {mode}. Canvas {canvas}, surface {surface}, text {ink}, muted {muted}{', hairline ' + border if border else ''}, accent {primary}{' (on accent ' + colors['on-primary'] + ')' if 'on-primary' in colors else ''}.")
    if styles:
        scale = []
        for k, v in styles[:9]:
            scale.append(f"{k} {v.get('fontSize', '?')}/{v.get('fontWeight', '?')}{(' ' + str(v.get('letterSpacing'))) if v.get('letterSpacing') not in (None, '0', '0px', 0) else ''}")
        lines.append('Type scale: ' + '; '.join(scale) + '.')
    lines.append(f"Fonts: display {d_orig} (use {d_free}), body {b_orig} (use {b_free}).")
    if radius:
        lines.append('Radius: ' + ', '.join(f'{k} {v}' for k, v in radius.items()) + (f". Section spacing {spacing.get('section')}." if spacing.get('section') else '.'))
    comps = fm.get('components') or {}
    if comps:
        def res(v):
            return re.sub(r'\{colors\.([\w-]+)\}', lambda m: colors.get(m.group(1), m.group(1)), re.sub(r'\{rounded\.([\w-]+)\}', lambda m: str(rounded.get(m.group(1), m.group(1))), str(v)))
        cl = []
        for name, spec in list(comps.items()):
            if not isinstance(spec, dict) or re.search(r'hover|pressed|active|focus|disabled', name):
                continue
            bits = [f"{k.replace('backgroundColor', 'bg').replace('textColor', 'text').replace('rounded', 'radius')} {res(v)}" for k, v in spec.items() if k in ('backgroundColor', 'textColor', 'rounded', 'padding', 'border', 'height')]
            if bits:
                cl.append(f"{name}: {', '.join(bits)}")
            if len(cl) >= 9:
                break
        if cl:
            lines.append('Components: ' + ' | '.join(cl))
    secs = chapters(body)
    used = set()
    for pat, budget in PICK:
        got = []
        for i, (h, t) in enumerate(secs):
            if i not in used and t and re.search(pat, h, re.I):
                got.append(t)
                used.add(i)
                break
        if got:
            txt = squeeze('\n'.join(got), budget)
            if txt:
                title = re.sub(r'\\|\^|\$', '', pat.split('|')[0]).replace("'", '').strip() or 'Notes'
                lines.append(f"{title.capitalize()}:\n{txt}")
    guide = '\n'.join(lines)
    if len(guide) > GUIDE_MAX:
        guide = guide[:GUIDE_MAX].rsplit('\n', 1)[0]

    name = meta.get('name') or str(fm.get('name') or slug).replace('-design-analysis', '').replace('-', ' ').title()
    category = meta.get('category')
    if not category:
        hay = (desc + ' ' + slug).lower()
        category = next((c for c, p in CATEGORY_WORDS if re.search(p, hay)), 'Productivity & SaaS')
    if source == 'weft':
        category = 'Principles'
    if source == 'awesome-claude-design':
        # The H1 reads "Stripe × A24 — Fintech Pitch With Personality": the part before the dash is the name.
        h1 = re.search(r'^#\s+(.+)$', text, re.M)
        name = re.split(r'\s+[—-]\s+', h1.group(1))[0].strip() if h1 else name
        if '-x-' in slug:
            name += ' (remix)'
    return {
        'id': slug if source == 'awesome-design-md' else f'{source}/{slug}',
        'name': f'{slug.replace("-", " ").title()} (principles)' if source == 'weft' else name,
        'source': source,
        'category': category,
        'blurb': meta.get('blurb') or desc[:140],
        'mode': mode,
        'colors': {'canvas': canvas, 'surface': surface, 'text': ink, 'muted': muted, 'border': border, 'accent': primary, 'onAccent': colors.get('on-primary')},
        'fonts': {'display': d_free, 'body': b_free, 'mono': m_free, 'displayKind': d_kind, 'original': d_orig},
        'radius': radius,
        'guide': guide,
    }


def main():
    cards = []
    idx = json.load(open(os.path.join(SRC, 'awesome-design-md', 'index.json')))
    for source in ('awesome-design-md', 'weft', 'awesome-claude-design'):
        d = os.path.join(SRC, source)
        for f in sorted(os.listdir(d)):
            if not f.endswith('.md') or f in ('NOTICE.md',):
                continue
            slug = f[:-3]
            cards.append(build_card(slug, source, open(os.path.join(d, f)).read(), idx.get(slug, {}) if source == 'awesome-design-md' else {}))
    ids = {c['id'] for c in cards}
    directions = {k: [r for r in v if r in ids] for k, v in DIRECTION_REFS.items()}
    missing = sorted({r for v in DIRECTION_REFS.values() for r in v} - ids)
    json.dump({'version': 1, 'cards': cards, 'directions': directions}, open(OUT, 'w'), separators=(',', ':'))
    print(f'{len(cards)} references -> {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) // 1024} KB); direction refs not in the library: {missing}')


if __name__ == '__main__':
    sys.exit(main())
