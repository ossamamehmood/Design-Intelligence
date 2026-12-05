"""
Builds the DESIGN INTELLIGENCE brand pack (v2) into assets/brand/.

  pip install fonttools uharfbuzz
  python3 scripts/brand/build_brand.py
  node scripts/brand/render_png.mjs        # app icons and the social card, from these SVGs

Wordmarks are converted to outlines (kerned with HarfBuzz), so every SVG renders the same everywhere, GitHub
included, with no font installed. Fonts (SIL OFL) are fetched from Google Fonts into a cache folder.

The mark: a square (design) and a half circle (intelligence) with a cursor-wide gap. Together they read as a D,
the gap is the I, and it is also the text cursor where every brief begins.
"""
import os, re, json, urllib.request
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'brand')
CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'di-brand-fonts')
os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)

# ----------------------------------------------------------------------------------------------- brand tokens
AQUA, INDIGO, MAGENTA = '#02FEDC', '#5A5CFF', '#F502FD'
DARK = {'canvas': '#07080F', 'surface': '#0D0F17', 'well': '#151925', 'raised': '#222838', 'text': '#F2F4F8',
        'muted': '#A3ABBD', 'faint': '#737B90', 'accent': '#7577FF', 'verified': '#2BF5D8', 'measure': '#F24DF7'}
LIGHT = {'canvas': '#F7F8FA', 'surface': '#FFFFFF', 'well': '#EEF0F4', 'raised': '#DFE3EA', 'text': '#0B0D14',
         'muted': '#4A5266', 'faint': '#6A7287', 'accent': '#4446E8', 'verified': '#00806D', 'measure': '#B000B8'}
INK, PAPER, TILE = DARK['canvas'], DARK['text'], '#0B0D14'
GRAD = f'<linearGradient id="dig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{AQUA}"/><stop offset=".5" stop-color="{INDIGO}"/><stop offset="1" stop-color="{MAGENTA}"/></linearGradient>'
WORD_FONT, WORD_WEIGHT, WORD_TRACK = 'Host Grotesk', 600, -0.035


def font(family, weight):
    path = os.path.join(CACHE, f'{family.replace(" ", "")}-{weight}.ttf')
    if not os.path.exists(path):
        css = urllib.request.urlopen(f'https://fonts.googleapis.com/css2?family={family.replace(" ", "+")}:wght@{weight}').read().decode()
        url = re.search(r'url\((https://[^)]+\.ttf)\)', css).group(1)
        urllib.request.urlretrieve(url, path)
    return path


def outline(text, family, weight, size, tracking=0.0):
    """SVG path data for `text` at `size` px, baseline at y=0, plus its advance width."""
    p = font(family, weight)
    blob = hb.Blob.from_file_path(p)
    face = hb.Face(blob); f = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(f, buf, {'kern': True, 'liga': True})
    tt = TTFont(p); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    upm = tt['head'].unitsPerEm; s = size / upm
    x = 0.0; d = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = SVGPathPen(gs)
        gs[order[info.codepoint]].draw(TransformPen(pen, (s, 0, 0, -s, x + pos.x_offset * s, -pos.y_offset * s)))
        d.append(pen.getCommands())
        x += pos.x_advance * s + tracking * size
    return ' '.join(c for c in d if c), x - tracking * size


def glyph(square=PAPER, arc='url(#dig)'):
    """The mark without a tile, on a 128 grid: square 52x60, a 8-unit gap, half circle of radius 30."""
    return f'<rect x="19" y="34" width="52" height="60" fill="{square}"/><path d="M79 34a30 30 0 0 1 0 60z" fill="{arc}"/>'


def tile(arc='url(#dig)'):
    """The app tile: same idea, sized for a rounded square."""
    return f'<rect width="128" height="128" rx="28" fill="{TILE}"/><rect x="24" y="40" width="40" height="48" fill="{PAPER}"/><path d="M71 40a24 24 0 0 1 0 48z" fill="{arc}"/>'


def svg(w, h, body, label, defs=GRAD):
    d = f'\n<defs>{defs}</defs>' if defs else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" role="img" aria-label="{label}">{d}\n{body}\n</svg>\n'


def write(name, data):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(data)


WORD = 'Design Intelligence'
# ------------------------------------------------------------------------------------------------------ marks
write('di-mark.svg', svg(128, 128, tile(), 'Design Intelligence'))
write('di-mark-glyph.svg', svg(128, 128, glyph(PAPER), 'Design Intelligence mark, for dark grounds'))
write('di-mark-glyph-light.svg', svg(128, 128, glyph(TILE), 'Design Intelligence mark, for light grounds'))
write('di-mark-white.svg', svg(128, 128, glyph(PAPER, PAPER), 'Design Intelligence mark', ''))
write('di-mark-ink.svg', svg(128, 128, glyph(TILE, TILE), 'Design Intelligence mark', ''))
# Favicon: the tile, with the shapes enlarged so the gap survives at 16 px.
write('favicon.svg', svg(64, 64, f'<rect width="64" height="64" rx="14" fill="{TILE}"/><rect x="10" y="17" width="22" height="30" fill="{PAPER}"/><path d="M36 17a15 15 0 0 1 0 30z" fill="url(#dig)"/>', 'Design Intelligence'))

# -------------------------------------------------------------------------------------------------- wordmarks
d, w = outline(WORD, WORD_FONT, WORD_WEIGHT, 64, WORD_TRACK)
d2, w2 = outline('Design', WORD_FONT, WORD_WEIGHT, 64, WORD_TRACK)
d3, w3 = outline('Intelligence', WORD_FONT, WORD_WEIGHT, 64, WORD_TRACK)
for theme, col in (('dark', PAPER), ('light', TILE)):
    write(f'di-wordmark-{theme}.svg', svg(round(w + 4), 80, f'<path transform="translate(2 60)" fill="{col}" d="{d}"/>', 'Design Intelligence', ''))
    # Horizontal lockup: the glyph's square matches the wordmark's cap height plus descender room; gap = square width / 2.
    m = 96 / 128
    body = f'<g transform="translate(-14 -4.5) scale({m:.4f})">{glyph(col)}</g><path transform="translate({96 - 14 + 6} 66)" fill="{col}" d="{d}"/>'
    write(f'di-lockup-{theme}.svg', svg(round(96 - 14 + 6 + w + 4), 96, body, 'Design Intelligence'))
    # Stacked lockup, with the app tile.
    W = max(w2, w3) + 8
    body = f'<g transform="translate({(W - 140) / 2:.1f} 0) scale({140/128:.4f})">{tile()}</g><path transform="translate({(W - w2) / 2:.1f} 214)" fill="{col}" d="{d2}"/><path transform="translate({(W - w3) / 2:.1f} 282)" fill="{col}" d="{d3}"/>'
    write(f'di-lockup-stacked-{theme}.svg', svg(round(W), 300, body, 'Design Intelligence'))
stale = os.path.join(OUT, 'di-wordmark-gradient.svg')
if os.path.exists(stale):
    os.remove(stale)

# ------------------------------------------------------------------------------------------------------ tokens
tokens = {
    'color': {
        'dark': DARK, 'light': LIGHT,
        'brand': {'aqua': AQUA, 'indigo': INDIGO, 'magenta': MAGENTA,
                  'gradient': f'linear-gradient(135deg, {AQUA} 0%, {INDIGO} 50%, {MAGENTA} 100%)'},
    },
    'usage': {
        'gradient': 'The mark and one signature moment per view. Never a fill for buttons, cards or backgrounds.',
        'accent': 'Interactive: links, buttons, focus, selection.',
        'verified': 'Passed checks and live states.',
        'measure': 'Measurements, rulers and redlines.',
    },
    'font': {'display': 'Host Grotesk', 'body': 'Host Grotesk', 'mono': 'Geist Mono'},
    'radius': {'sm': '6px', 'md': '12px', 'lg': '18px', 'tile': '28/128 of the tile'},
}
write('tokens.json', json.dumps(tokens, indent=2) + '\n')
css = [':root,', "[data-theme='dark'] {"] + [f'  --di-{k}: {v};' for k, v in DARK.items()] + ['}', "[data-theme='light'] {"] + [f'  --di-{k}: {v};' for k, v in LIGHT.items()] + ['}', ':root {']
css += [f'  --di-aqua: {AQUA};', f'  --di-indigo: {INDIGO};', f'  --di-magenta: {MAGENTA};', f"  --di-gradient: {tokens['color']['brand']['gradient']};",
        "  --di-font-display: 'Host Grotesk', ui-sans-serif, system-ui, sans-serif;", "  --di-font-body: 'Host Grotesk', ui-sans-serif, system-ui, sans-serif;",
        "  --di-font-mono: 'Geist Mono', ui-monospace, monospace;", '}']
write('tokens.css', '\n'.join(css) + '\n')
print('brand pack written to', OUT)
