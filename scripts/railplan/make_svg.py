"""
On-screen copies of the railway's line diagrams: public/plans/railway/<Name>_Line_Diagram.svg.

Each is the railway's PDF page as issued, converted to SVG for the browser (PyMuPDF
get_svg_image(text_as_path=True)), with only the sheet frame lines left out (the outer border
rectangles), so the plan fills the screen edge to edge. Every line, symbol and word of the drawing
itself is kept. The PDF export embeds the original PDF page, not this copy.

    python3 scripts/railplan/make_svg.py            # Devlali, Odha, Kasbe Sukene
    python3 scripts/railplan/make_svg.py Odha       # one station

Nasik Road's SVG (made 17-12-2026, frame and heading box left out) is not regenerated here.
"""
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'public' / 'plans' / 'railway'
STATIONS = ['Devlali', 'Odha', 'Kasbe_Sukene']
NUM = re.compile(r'-?\d*\.?\d+(?:[eE][-+]?\d+)?')


def frames(page):
    """The sheet frame rectangles: single closed outlines nearly as wide as the page."""
    out = []
    for d in page.get_drawings():
        r = d['rect']
        kinds = [i[0] for i in d['items']]
        if r.width > 0.9 * page.rect.width and r.height > 300 and kinds in (['qu'], ['re']) and d.get('fill') is None:
            out.append(r)
    return out


def path_bbox(el):
    """Page bbox of an SVG <path> drawn with PyMuPDF's matrix(a,0,0,d,e,f) transform."""
    m = re.search(r'transform="matrix\(([^)]*)\)"', el)
    d = re.search(r'\sd="([^"]*)"', el)
    if not m or not d:
        return None
    a, b, c, dd, e, f = [float(v) for v in m.group(1).split(',')]
    if b or c:
        return None
    toks = re.findall(r'[MLHVCZmlhvcz]|' + NUM.pattern, d.group(1))
    xs, ys, cmd, cur, i = [], [], 'M', [0.0, 0.0], 0
    while i < len(toks):
        t = toks[i]
        if t.isalpha():
            cmd = t
            i += 1
            continue
        if cmd in 'ML':
            cur = [float(toks[i]), float(toks[i + 1])]
            i += 2
        elif cmd == 'H':
            cur[0] = float(t)
            i += 1
        elif cmd == 'V':
            cur[1] = float(t)
            i += 1
        elif cmd == 'C':
            cur = [float(toks[i + 4]), float(toks[i + 5])]
            i += 6
        else:
            return None
        xs.append(a * cur[0] + e)
        ys.append(dd * cur[1] + f)
    if not xs:
        return None
    return min(xs), min(ys), max(xs), max(ys)


def make(name):
    pdf = DIR / f'{name}_Line_Diagram.pdf'
    page = pymupdf.open(pdf)[0]
    svg = page.get_svg_image(text_as_path=True)
    fr = frames(page)
    removed = 0

    def drop(mo):
        nonlocal removed
        el = mo.group(0)
        if 'stroke' not in el or 'fill="none"' not in el and 'fill=' in el:
            return el
        bb = path_bbox(el)
        if bb and any(abs(bb[0] - r.x0) < 1.5 and abs(bb[1] - r.y0) < 1.5 and abs(bb[2] - r.x1) < 1.5 and abs(bb[3] - r.y1) < 1.5 for r in fr):
            removed += 1
            return ''
        return el

    out = re.sub(r'<path [^>]*?/>', drop, svg)
    (DIR / f'{name}_Line_Diagram.svg').write_text(out)
    print(f'{name}: frames {len(fr)}, frame paths removed {removed}, {len(out) // 1024} KB')


if __name__ == '__main__':
    for n in sys.argv[1:] or STATIONS:
        make(n)
