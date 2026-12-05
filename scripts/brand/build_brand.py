"""
Builds the DESIGN INTELLIGENCE brand pack into assets/brand/.

  pip install fonttools uharfbuzz
  python3 scripts/brand/build_brand.py

Wordmarks are converted to outlines (kerned with HarfBuzz), so every SVG renders the same everywhere, GitHub
included, with no font installed. Fonts (SIL OFL) are fetched from Google Fonts into a cache folder.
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
INK, INK2, INK3, LINE = '#07080F', '#0E1119', '#1A1F2C', '#262C3C'
PAPER, MIST, SLATE = '#F5F7FB', '#A7B0C2', '#6E7891'
AQUA, INDIGO, MAGENTA = '#02FEDC', '#5A5CFF', '#F502FD'
GRAD = f'<linearGradient id="dig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{AQUA}"/><stop offset=".5" stop-color="{INDIGO}"/><stop offset="1" stop-color="{MAGENTA}"/></linearGradient>'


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


def mark(size=128, tile=True, mono=None):
    """The lens: a ring that sees, a pupil that thinks. Drawn on a 128 grid."""
    stroke = mono or 'url(#dig)'
    pupil = mono or PAPER
    g = []
    if tile:
        g.append(f'<rect x="8" y="8" width="112" height="112" rx="30" fill="{INK if not mono else "none"}" stroke="{stroke}" stroke-width="4"/>')
    g.append(f'<circle cx="64" cy="64" r="28" fill="none" stroke="{stroke}" stroke-width="6"/>')
    g.append(f'<circle cx="64" cy="64" r="9" fill="{pupil}"/>')
    return '\n'.join(g)


def svg(w, h, body, label, defs=GRAD):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" role="img" aria-label="{label}">\n<defs>{defs}</defs>\n{body}\n</svg>\n'


def write(name, data):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(data)


WORD = 'Design Intelligence'
# ------------------------------------------------------------------------------------------------------ marks
write('di-mark.svg', svg(128, 128, mark(), 'Design Intelligence mark'))
write('di-mark-glyph.svg', svg(128, 128, mark(tile=False), 'Design Intelligence mark'))
write('di-mark-white.svg', svg(128, 128, mark(mono=PAPER), 'Design Intelligence mark', ''))
write('di-mark-ink.svg', svg(128, 128, mark(mono=INK), 'Design Intelligence mark', ''))
# Favicon: the tile at small sizes needs a heavier ring.
write('favicon.svg', svg(64, 64, f'<rect x="2" y="2" width="60" height="60" rx="16" fill="{INK}" stroke="url(#dig)" stroke-width="3"/><circle cx="32" cy="32" r="14.5" fill="none" stroke="url(#dig)" stroke-width="5"/><circle cx="32" cy="32" r="5" fill="{PAPER}"/>', 'Design Intelligence'))

# -------------------------------------------------------------------------------------------------- wordmarks
d, w = outline(WORD, 'Funnel Display', 600, 64, -0.025)
for theme, col in (('dark', PAPER), ('light', INK)):
    write(f'di-wordmark-{theme}.svg', svg(round(w + 4), 80, f'<path transform="translate(2 60)" fill="{col}" d="{d}"/>', 'Design Intelligence'))
    # Horizontal lockup: mark at cap-height x 1.6, gap = ring radius.
    H = 120; m = 120 / 128; gap = 26
    body = f'<g transform="translate(0 0) scale({m:.4f})">{mark()}</g><path transform="translate({120 + gap} 82)" fill="{col}" d="{d}"/>'
    write(f'di-lockup-{theme}.svg', svg(round(120 + gap + w + 4), H, body, 'Design Intelligence'))
    # Stacked lockup.
    d2, w2 = outline('Design', 'Funnel Display', 600, 64, -0.025)
    d3, w3 = outline('Intelligence', 'Funnel Display', 600, 64, -0.025)
    W = max(w2, w3) + 8
    body = f'<g transform="translate({(W - 140) / 2:.1f} 0) scale({140/128:.4f})">{mark()}</g><path transform="translate({(W - w2) / 2:.1f} 214)" fill="{col}" d="{d2}"/><path transform="translate({(W - w3) / 2:.1f} 282)" fill="{col}" d="{d3}"/>'
    write(f'di-lockup-stacked-{theme}.svg', svg(round(W), 300, body, 'Design Intelligence'))

# Gradient wordmark for hero moments.
dg, wg = outline('Intelligence', 'Funnel Display', 600, 64, -0.025)
da, wa = outline('Design ', 'Funnel Display', 600, 64, -0.025)
gl = f'<linearGradient id="dgt" gradientUnits="userSpaceOnUse" x1="{wa:.0f}" y1="0" x2="{wa + wg:.0f}" y2="0"><stop offset="0" stop-color="{AQUA}"/><stop offset=".5" stop-color="{INDIGO}"/><stop offset="1" stop-color="{MAGENTA}"/></linearGradient>'
write('di-wordmark-gradient.svg', svg(round(wa + wg + 4), 80, f'<g transform="translate(2 60)"><path fill="{PAPER}" d="{da}"/><path transform="translate({wa:.2f} 0)" fill="url(#dgt)" d="{dg}"/></g>', 'Design Intelligence', gl.replace(f'x1="{wa:.0f}"', 'x1="0"').replace(f'x2="{wa + wg:.0f}"', f'x2="{wg:.0f}"')))

# ------------------------------------------------------------------------------------------------------ tokens
tokens = {
    'color': {
        'ink': INK, 'ink-2': INK2, 'ink-3': INK3, 'line': LINE, 'paper': PAPER, 'mist': MIST, 'slate': SLATE,
        'aqua': AQUA, 'indigo': INDIGO, 'magenta': MAGENTA,
        'gradient': f'linear-gradient(110deg, {AQUA} 0%, {INDIGO} 50%, {MAGENTA} 100%)',
    },
    'font': {'display': 'Funnel Display', 'body': 'Geist', 'mono': 'Geist Mono'},
    'radius': {'sm': '8px', 'md': '14px', 'lg': '22px', 'tile': '30/128 of the tile'},
}
write('tokens.json', json.dumps(tokens, indent=2) + '\n')
write('tokens.css', ':root{\n' + '\n'.join(f'  --di-{k}: {v};' for k, v in tokens['color'].items()) + f"\n  --di-font-display: '{tokens['font']['display']}', 'Geist', system-ui, sans-serif;\n  --di-font-body: 'Geist', system-ui, sans-serif;\n  --di-font-mono: 'Geist Mono', ui-monospace, monospace;\n}}\n")
print('brand pack written to', OUT)
