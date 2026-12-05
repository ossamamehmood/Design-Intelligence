"""
The README banner, in a dark and a light version (GitHub shows the one that matches the reader's theme).

    pip install fonttools uharfbuzz
    python3 scripts/brand/build_banner.py

All text is outlined with the brand fonts (Host Grotesk, Geist Mono), so the banner looks the same everywhere
with no font installed. Writes assets/di-banner-dark.svg and assets/di-banner-light.svg.
"""
import os
import re
import urllib.request

import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'di-brand-fonts')
os.makedirs(CACHE, exist_ok=True)

AQUA, INDIGO, MAGENTA = '#02FEDC', '#5A5CFF', '#F502FD'
THEMES = {
    'dark': {'canvas': '#07080F', 'surface': '#0D0F17', 'well': '#151925', 'raised': '#222838', 'text': '#F2F4F8',
             'muted': '#A3ABBD', 'faint': '#737B90', 'accent': '#7577FF', 'verified': '#2BF5D8', 'measure': '#F24DF7',
             'dot': '#1C2130', 'line': '#232A3B'},
    'light': {'canvas': '#F7F8FA', 'surface': '#FFFFFF', 'well': '#EEF0F4', 'raised': '#DFE3EA', 'text': '#0B0D14',
              'muted': '#4A5266', 'faint': '#6A7287', 'accent': '#4446E8', 'verified': '#00806D', 'measure': '#B000B8',
              'dot': '#D9DDE5', 'line': '#DFE3EA'},
}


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
    f = hb.Font(hb.Face(hb.Blob.from_file_path(p)))
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(f, buf, {'kern': True, 'liga': True})
    tt = TTFont(p); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    s = size / tt['head'].unitsPerEm
    x = 0.0; d = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = SVGPathPen(gs)
        gs[order[info.codepoint]].draw(TransformPen(pen, (s, 0, 0, -s, x + pos.x_offset * s, -pos.y_offset * s)))
        d.append(pen.getCommands())
        x += pos.x_advance * s + tracking * size
    return ' '.join(c for c in d if c), x - tracking * size


def text(t, x, y, size, fill, family='Host Grotesk', weight=600, tracking=0.0, anchor='start'):
    d, w = outline(t, family, weight, size, tracking)
    if anchor == 'middle':
        x -= w / 2
    elif anchor == 'end':
        x -= w
    return f'<path transform="translate({x:.1f} {y:.1f})" fill="{fill}" d="{d}"/>', w


def banner(theme):
    c = THEMES[theme]
    W, H = 1280, 440
    out = []
    # canvas: rounded card, dotted grid, hairline frame
    out.append(f'<rect width="{W}" height="{H}" rx="24" fill="{c["canvas"]}"/>')
    out.append(f'<rect width="{W}" height="{H}" rx="24" fill="url(#dots)"/>')
    out.append(f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="23.5" fill="none" stroke="{c["line"]}"/>')

    # left: lockup, headline, tag line
    x0 = 72
    mark = 0.40  # the 128-unit mark at 51 px
    out.append(f'<g transform="translate({x0 - 19 * mark:.1f} {64 - 34 * mark:.1f}) scale({mark})">'
               f'<rect x="19" y="34" width="52" height="60" fill="{c["text"]}"/><path d="M79 34a30 30 0 0 1 0 60z" fill="url(#dig)"/></g>')
    p, _ = text('Design Intelligence', x0 + 54, 83, 25, c['text'], tracking=-0.035)
    out.append(p)
    p, w1 = text('Brief in.', x0 - 3, 198, 76, c['text'], tracking=-0.05)
    out.append(p)
    # the text cursor after "Brief in." (the I of the mark), blinking where motion is welcome
    out.append(f'<rect class="caret" x="{x0 + w1 + 6:.1f}" y="138" width="6.5" height="65" fill="url(#dig)"/>')
    p, _ = text('Finished design out.', x0 - 3, 284, 76, c['muted'], tracking=-0.05)
    out.append(p)
    tag = 'FREE MODELS  ·  NO API KEYS  ·  WORKS INSIDE ANY AI'
    out.append(f'<circle cx="{x0 + 5}" cy="355" r="5" fill="{c["verified"]}"/>')
    p, _ = text(tag, x0 + 20, 360, 13.5, c['faint'], family='Geist Mono', weight=500, tracking=0.08)
    out.append(p)

    # right: an artboard with selection handles and a measurement redline, like the site's canvas
    ax, ay, aw, ah = 786, 96, 422, 276
    p, lw = text('1440', ax + aw / 2, ay - 26, 12, c['measure'], family='Geist Mono', weight=500, tracking=0.06, anchor='middle')
    mid = ax + aw / 2
    out.append(f'<g stroke="{c["measure"]}" stroke-width="1.2"><path d="M{ax} {ay - 30}H{mid - lw / 2 - 10}M{mid + lw / 2 + 10} {ay - 30}H{ax + aw}"/>'
               f'<path d="M{ax} {ay - 36}v12M{ax + aw} {ay - 36}v12"/></g>')
    out.append(p)
    out.append(f'<rect x="{ax}" y="{ay}" width="{aw}" height="{ah}" rx="10" fill="{c["surface"]}" stroke="{c["line"]}"/>')
    # page chrome
    out.append(f'<rect x="{ax + 22}" y="{ay + 22}" width="14" height="14" rx="3" fill="{c["text"]}"/>')
    out.append(f'<rect x="{ax + 44}" y="{ay + 26}" width="54" height="6" rx="3" fill="{c["raised"]}"/>')
    for i, wd in enumerate((30, 36, 28)):
        out.append(f'<rect x="{ax + 222 + i * 46}" y="{ay + 26}" width="{wd}" height="6" rx="3" fill="{c["raised"]}"/>')
    out.append(f'<rect x="{ax + 352}" y="{ay + 19}" width="48" height="20" rx="10" fill="{c["accent"]}"/>')
    # hero copy and buttons
    out.append(f'<rect x="{ax + 22}" y="{ay + 70}" width="196" height="18" rx="4" fill="{c["text"]}"/>')
    out.append(f'<rect x="{ax + 22}" y="{ay + 96}" width="150" height="18" rx="4" fill="{c["text"]}"/>')
    for i, wd in enumerate((182, 168, 120)):
        out.append(f'<rect x="{ax + 22}" y="{ay + 132 + i * 14}" width="{wd}" height="6" rx="3" fill="{c["raised"]}"/>')
    out.append(f'<rect x="{ax + 22}" y="{ay + 188}" width="78" height="26" rx="13" fill="{c["accent"]}"/>')
    out.append(f'<rect x="{ax + 108.5}" y="{ay + 188.5}" width="69" height="25" rx="12.5" fill="none" stroke="{c["raised"]}"/>')
    # stats row
    for i in range(3):
        out.append(f'<rect x="{ax + 22 + i * 64}" y="{ay + 236}" width="34" height="10" rx="3" fill="{c["muted"]}"/>')
    # photo well with a soft horizon, and a selection on it
    px, py, pw, ph = ax + 238, ay + 66, 162, 186
    out.append(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="8" fill="{c["well"]}"/>')
    out.append(f'<path d="M{px} {py + ph - 64}q{pw * 0.3} -26 {pw * 0.55} -10t{pw * 0.45} -8V{py + ph - 8}a8 8 0 0 1 -8 8H{px + 8}a8 8 0 0 1 -8 -8z" fill="{c["raised"]}"/>')
    out.append(f'<circle cx="{px + pw - 44}" cy="{py + 52}" r="16" fill="{c["raised"]}"/>')
    sel = c['accent']
    out.append(f'<rect x="{px - 6}" y="{py - 6}" width="{pw + 12}" height="{ph + 12}" fill="none" stroke="{sel}" stroke-width="1.4"/>')
    for hx in (px - 6, px + pw + 6):
        for hy in (py - 6, py + ph + 6):
            out.append(f'<rect x="{hx - 4}" y="{hy - 4}" width="8" height="8" fill="{c["surface"]}" stroke="{sel}" stroke-width="1.4"/>')
    # "checked" chip under the artboard
    chip_y = ay + ah + 22
    p, cw = text('0 ISSUES  ·  390  820  1440', 0, 0, 11, c['verified'], family='Geist Mono', weight=500, tracking=0.06)
    cx0 = ax + aw - cw - 30
    out.append(f'<rect x="{cx0 - 14}" y="{chip_y - 15}" width="{cw + 44}" height="26" rx="13" fill="none" stroke="{c["line"]}"/>')
    out.append(f'<path d="M{cx0} {chip_y - 2}l4 4 7-8" fill="none" stroke="{c["verified"]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
    out.append(p.replace('translate(0.0 0.0)', f'translate({cx0 + 18:.1f} {chip_y + 2:.1f})'))

    defs = (f'<linearGradient id="dig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{AQUA}"/><stop offset=".5" stop-color="{INDIGO}"/><stop offset="1" stop-color="{MAGENTA}"/></linearGradient>'
            f'<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1.2" fill="{c["dot"]}"/></pattern>'
            '<style>.caret{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}@media (prefers-reduced-motion:reduce){.caret{animation:none}}</style>')
    label = 'Design Intelligence. Brief in. Finished design out. Free models, no API keys, works inside any AI.'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{label}">\n'
            f'<defs>{defs}</defs>\n' + '\n'.join(out) + '\n</svg>\n')


for theme in THEMES:
    path = os.path.join(ROOT, 'assets', f'di-banner-{theme}.svg')
    with open(path, 'w') as fh:
        fh.write(banner(theme))
    print('wrote', os.path.relpath(path, ROOT), os.path.getsize(path), 'bytes')
