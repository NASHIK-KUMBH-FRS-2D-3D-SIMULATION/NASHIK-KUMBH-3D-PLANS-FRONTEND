#!/usr/bin/env python3
"""
CCTV layout plans (AutoCAD DXF + PDF) for the five Kumbh stations, drawn from the app's own
station data (exported to cad/data/<station>.json by scripts/cad/export-cad-data.mjs).

Model space is in metres, 1 unit = 1 m:  X = chainage from the station building (m),
Y = -(plan y) x 0.4 (the plan's cross-track unit is 0.4 m), so the drawing reads like the 2D plan.
Paper space: A1 sheets (mm) - a key plan, 1:500 detail sheets along the station, and schedules.

    node scripts/cad/export-cad-data.mjs all          (refresh the data from the app)
    python3 scripts/cad/make_cad.py [station ...]      (default: all five; --no-pdf to skip PDFs)
Writes cad/plans/<Station>_CCTV_Plan.dxf and .pdf.   Needs:  pip install ezdxf pymupdf
"""
import json
import re
import math
import os
import sys
from datetime import date

import ezdxf
from ezdxf import colors
from ezdxf.enums import TextEntityAlignment, MTextEntityAlignment
from ezdxf.math import Vec2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.path.join(ROOT, 'cad', 'data')
OUT = os.path.join(ROOT, 'cad', 'plans')
KY = 0.4
STATIONS = ['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe']
DET_SCALE = 500  # detail sheets 1:500
TODAY = date.today().strftime('%d-%m-%Y')
GAUGE = 1.676  # BG, between running faces
RAIL_OFF = (GAUGE + 0.074) / 2  # rail centre lines (head ~74 mm)

# ---------------------------------------------------------------- layers
L = {
    # name: (rgb, linetype, lineweight 1/100 mm, description)
    'G-BORDER': ((0, 0, 0), 'CONTINUOUS', 70, 'Sheet border'),
    'G-TITLE': ((0, 0, 0), 'CONTINUOUS', 25, 'Title block, legend, tables'),
    'G-VIEWPORT': ((160, 160, 160), 'CONTINUOUS', 13, 'Viewport frames (no plot)'),
    'G-MASK': ((255, 255, 255), 'CONTINUOUS', 0, 'White masks behind sheet labels'),
    'G-MODELPANEL': ((0, 0, 0), 'CONTINUOUS', 25, 'Title / legend panel in model space'),
    'G-KEYPLAN': ((30, 64, 175), 'DASHED2', 35, 'Key plan: sheet areas'),
    'C-CHAINAGE': ((90, 90, 90), 'CONTINUOUS', 18, 'Chainage scale (m)'),
    'A-ROAD': ((120, 120, 120), 'CONTINUOUS', 25, 'Roads'),
    'A-AREA': ((168, 130, 60), 'DASHED2', 18, 'Forecourts, parking, holding areas'),
    'A-BLDG': ((123, 46, 36), 'CONTINUOUS', 35, 'Buildings'),
    'A-BLDG-FILL': ((243, 228, 224), 'CONTINUOUS', 0, 'Building fill'),
    'A-WALK': ((100, 116, 139), 'DASHED2', 18, 'Walkways'),
    'A-TEXT': ((60, 60, 60), 'CONTINUOUS', 18, 'Area / building / platform names'),
    'R-PLAT': ((70, 70, 70), 'CONTINUOUS', 35, 'Platforms (coping edge)'),
    'R-PLAT-FILL': ((226, 230, 236), 'CONTINUOUS', 0, 'Platform fill'),
    'R-YELLOW': ((202, 138, 4), 'DASHED2', 25, 'Yellow safety line 1.8 m from edge'),
    'R-TRACK-CL': ((150, 150, 150), 'CENTER2', 13, 'Track centre lines'),
    'R-RAIL': ((40, 40, 40), 'CONTINUOUS', 18, 'Rails (BG 1676 mm)'),
    'R-BUFFER': ((220, 38, 38), 'CONTINUOUS', 25, 'Buffer stops'),
    'R-LC': ((220, 38, 38), 'CONTINUOUS', 35, 'Level crossings'),
    'R-FOB': ((124, 58, 237), 'CONTINUOUS', 35, 'Foot over bridges, stairs, lifts, escalators, ramps'),
    'R-CROSSING': ((124, 58, 237), 'CONTINUOUS', 25, 'Foot crossing (rail level)'),
    'E-CR': ((30, 64, 175), 'CONTINUOUS', 50, 'CCTV control room'),
    'CCTV-BULLET': ((220, 38, 38), 'CONTINUOUS', 18, 'Bullet cameras (Full HD)'),
    'CCTV-DOME': ((37, 99, 235), 'CONTINUOUS', 18, 'Dome cameras (Full HD)'),
    'CCTV-PTZ': ((124, 58, 237), 'CONTINUOUS', 18, 'PTZ cameras'),
    'CCTV-4K': ((219, 39, 119), 'CONTINUOUS', 18, '4K UHD analytics cameras (FRS)'),
    'CCTV-POLE': ((21, 128, 61), 'CONTINUOUS', 25, 'GI poles'),
    'CCTV-MOUNT': ((40, 40, 40), 'CONTINUOUS', 13, 'Wall / column mount point'),
    'CCTV-ID': ((40, 40, 40), 'CONTINUOUS', 13, 'Camera point IDs'),
    'NET-JB': ((217, 119, 6), 'CONTINUOUS', 25, 'Junction boxes (PoE switch + LIU)'),
    'NET-JB-ID': ((146, 64, 14), 'CONTINUOUS', 13, 'Junction box IDs'),
    'NET-CAT6': ((13, 148, 136), 'CONTINUOUS', 18, 'Cat-6E drops (JB to camera)'),
    'NET-OFC': ((234, 88, 12), 'CONTINUOUS', 50, 'OFC route - surveyed'),
    'NET-OFC-EST': ((245, 158, 11), 'OFC_EST', 50, 'OFC route - estimated'),
    'NET-OFC-TAP': ((234, 88, 12), 'TAP', 25, 'OFC tap to JB'),
    'NET-OFC-JOINT': ((194, 65, 12), 'CONTINUOUS', 25, 'OFC joints / splices'),
    'NET-OFC-ID': ((194, 65, 12), 'CONTINUOUS', 18, 'OFC route labels'),
    'DIM': ((30, 64, 175), 'CONTINUOUS', 13, 'Dimensions (m)'),
}
# Layers frozen in each kind of viewport
FREEZE_IN_DETAIL = ['G-KEYPLAN']
FREEZE_IN_KEY = ['CCTV-ID', 'NET-JB-ID', 'NET-CAT6', 'DIM', 'R-RAIL', 'R-YELLOW', 'CCTV-MOUNT', 'NET-OFC-TAP']

CAM_NAMES = {'B': 'Bullet', 'D': 'Dome', 'P': 'PTZ', 'F': '4K analytics'}


def M(x, y):
    """Plan (x, y) -> model metres."""
    return (float(x), -float(y) * KY)


# ---------------------------------------------------------------- document set-up
def new_doc():
    doc = ezdxf.new('R2018', setup=True, units=6)  # 6 = metres
    doc.header['$INSUNITS'] = 6
    doc.header['$MEASUREMENT'] = 1
    doc.header['$LUNITS'] = 2
    doc.header['$LUPREC'] = 3
    doc.header['$LTSCALE'] = 1.0
    doc.header['$PSLTSCALE'] = 0
    doc.header['$LWDISPLAY'] = 1
    lt = doc.linetypes
    if 'OFC_EST' not in lt:
        lt.add('OFC_EST', pattern=[4.5, 3.0, -1.5], description='OFC estimated __ __ __')
    if 'TAP' not in lt:
        lt.add('TAP', pattern=[1.6, 1.0, -0.6], description='OFC tap _ _ _')
    for name, (rgb, ltype, lw, desc) in L.items():
        lay = doc.layers.add(name)
        if max(rgb) <= 70:
            lay.color = 7  # black on paper, white on a dark CAD screen
        else:
            lay.rgb = rgb
        lay.linetype = ltype if ltype in doc.linetypes else 'CONTINUOUS'
        lay.lineweight = lw
        lay.description = desc
    doc.layers.get('G-VIEWPORT').dxf.plot = 0
    doc.styles.add('RLY', font='arial.ttf')
    doc.styles.add('RLYB', font='arialbd.ttf')
    for name, dec in (('RLY-M1', 1), ('RLY-M3', 3)):
        ds = doc.dimstyles.new(name)
        ds.dxf.dimtxsty = 'RLY'
        ds.dxf.dimtxt = 1.1
        ds.dxf.dimasz = 0.9
        ds.dxf.dimexe = 0.6
        ds.dxf.dimexo = 0.5
        ds.dxf.dimgap = 0.3
        ds.dxf.dimdec = dec
        ds.dxf.dimpost = '<> m'
        ds.dxf.dimtad = 1
        ds.dxf.dimtih = 0
        ds.dxf.dimtoh = 0
        ds.dxf.dimzin = 0
        ds.dxf.dimdsep = ord('.')
        ds.dxf.dimlunit = 2
        ds.dxf.dimclrd = 256
        ds.dxf.dimclre = 256
        ds.dxf.dimclrt = 256
        ds.set_arrows(blk='ARCHTICK')
    make_blocks(doc)
    return doc


def solid_fill(target, pts, layer='0'):
    h = target.add_hatch(color=256, dxfattribs={'layer': layer})
    h.paths.add_polyline_path(pts, is_closed=True)
    return h


def circle_fill(target, c, r, layer='0'):
    h = target.add_hatch(color=256, dxfattribs={'layer': layer})
    ep = h.paths.add_edge_path()
    ep.add_arc(c, r, 0, 360)
    return h


def make_blocks(doc):
    """Symbols sized for a 1:500 print (metres)."""
    b = doc.blocks.new('CAM_BULLET')  # body along +X from the mount
    body = [(0.4, -0.6), (2.6, -0.6), (2.6, 0.6), (0.4, 0.6)]
    solid_fill(b, body)
    b.add_lwpolyline(body, close=True)
    b.add_lwpolyline([(2.6, -0.35), (3.1, -0.6), (3.1, 0.6), (2.6, 0.35)], close=True)
    b = doc.blocks.new('CAM_4K')
    body = [(0.3, -0.8), (2.3, -0.8), (2.3, 0.8), (0.3, 0.8)]
    solid_fill(b, body)
    b.add_lwpolyline(body, close=True)
    b.add_circle((2.75, 0), 0.45)
    b.add_circle((2.75, 0), 0.2)
    b = doc.blocks.new('CAM_DOME')
    circle_fill(b, (0, 0), 1.0)
    b.add_circle((0, 0), 1.0)
    b.add_circle((0, 0), 1.35)
    b = doc.blocks.new('CAM_PTZ')
    circle_fill(b, (0, 0), 1.25)
    b.add_circle((0, 0), 1.25)
    b.add_line((-1.7, 0), (1.7, 0))
    b.add_line((0, -1.7), (0, 1.7))
    b = doc.blocks.new('GI_POLE')
    sq = [(-0.6, -0.6), (0.6, -0.6), (0.6, 0.6), (-0.6, 0.6)]
    solid_fill(b, sq)
    b.add_lwpolyline(sq, close=True)
    b.add_circle((0, 0), 0.95)
    b = doc.blocks.new('MOUNT')
    circle_fill(b, (0, 0), 0.35)
    b = doc.blocks.new('JB')
    r = [(-1.6, -1.1), (1.6, -1.1), (1.6, 1.1), (-1.6, 1.1)]
    solid_fill(b, r)
    b.add_lwpolyline(r, close=True)
    b.add_text('JB', height=0.9, dxfattribs={'style': 'RLYB', 'color': 7}).set_placement((0, 0), align=TextEntityAlignment.MIDDLE_CENTER)
    b = doc.blocks.new('JOINT_BRANCH')
    d = [(0, -1.1), (1.1, 0), (0, 1.1), (-1.1, 0)]
    solid_fill(b, d)
    b.add_lwpolyline(d, close=True)
    b = doc.blocks.new('JOINT_THROUGH')
    b.add_lwpolyline(d, close=True)
    b.add_lwpolyline([(0, -0.5), (0.5, 0), (0, 0.5), (-0.5, 0)], close=True)
    b = doc.blocks.new('SPLICE')
    b.add_circle((0, 0), 1.0)
    b.add_circle((0, 0), 0.45)
    b = doc.blocks.new('CONTROL_ROOM')
    b.add_lwpolyline([(-1.5, -1.5), (1.5, -1.5), (1.5, 1.5), (-1.5, 1.5)], close=True)


# ---------------------------------------------------------------- helpers
def text(msp, s, x, y, h, layer, align=TextEntityAlignment.LEFT, rot=0.0, style='RLY'):
    t = msp.add_text(s, height=h, rotation=rot, dxfattribs={'layer': layer, 'style': style})
    t.set_placement((x, y), align=align)
    return t


def rect(msp, x0, y0, x1, y1, layer, **kw):
    return msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], close=True, dxfattribs={'layer': layer, **kw})


def prect(msp, x0, y0, x1, y1, layer, fill=None):
    """Rectangle given in plan coordinates."""
    a, b = M(x0, y0), M(x1, y1)
    X0, X1 = min(a[0], b[0]), max(a[0], b[0])
    Y0, Y1 = min(a[1], b[1]), max(a[1], b[1])
    if fill:
        solid_fill(msp, [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)], fill)
    rect(msp, X0, Y0, X1, Y1, layer)
    return X0, Y0, X1, Y1


def offset_poly(pts, d):
    """Offset an open polyline sideways by d (left of travel)."""
    out = []
    n = len(pts)
    for i in range(n):
        if i == 0:
            tx, ty = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
        elif i == n - 1:
            tx, ty = pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]
        else:
            ax, ay = pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]
            bx, by = pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]
            la, lb = math.hypot(ax, ay) or 1, math.hypot(bx, by) or 1
            tx, ty = ax / la + bx / lb, ay / la + by / lb
        l = math.hypot(tx, ty) or 1
        out.append((pts[i][0] - ty / l * d, pts[i][1] + tx / l * d))
    return out


def track(msp, plan_pts):
    pts = [M(*p) for p in plan_pts]
    msp.add_lwpolyline(pts, dxfattribs={'layer': 'R-TRACK-CL'})
    for d in (RAIL_OFF, -RAIL_OFF):
        msp.add_lwpolyline(offset_poly(pts, d), dxfattribs={'layer': 'R-RAIL'})


def placed_label(msp, placed, s, x, y, h, layer, dx=1.6, dy=1.2):
    """Text near (x, y) at the first free spot of a few candidates."""
    w = len(s) * h * 0.62
    cands = [(x + dx, y + dy, TextEntityAlignment.LEFT), (x + dx, y - dy - h, TextEntityAlignment.LEFT),
             (x - dx, y + dy, TextEntityAlignment.RIGHT), (x - dx, y - dy - h, TextEntityAlignment.RIGHT),
             (x + dx, y + dy + 1.4 * h, TextEntityAlignment.LEFT), (x - dx, y - dy - 2.4 * h, TextEntityAlignment.RIGHT)]
    for (tx, ty, al) in cands:
        bx = tx if al == TextEntityAlignment.LEFT else tx - w
        box = (bx, ty - 0.1, bx + w, ty + h + 0.1)
        if not any(box[0] < o[2] and box[2] > o[0] and box[1] < o[3] and box[3] > o[1] for o in placed):
            placed.append(box)
            return text(msp, s, tx, ty, h, layer, al)
    tx, ty, al = cands[0]
    placed.append((tx, ty, tx + w, ty + h))
    return text(msp, s, tx, ty, h, layer, al)


# ---------------------------------------------------------------- model space
def draw_model(doc, d):
    msp = doc.modelspace()
    f, s, st = d['frame'], d['site'], d['structures']
    plan = d['plan']
    is_nk = d['id'] == 'nashik'
    X0, X1 = f['X_LIMITS']
    W = f['WORLD']  # x0, y0, x1, y1 (plan)
    cb = content_box(d)
    top_y = cb[3]

    placed = []  # boxes (model m) already taken, for label placement

    # Chainage scale just above the station
    cy0 = top_y + 6
    msp.add_line((X0, cy0), (X1, cy0), dxfattribs={'layer': 'C-CHAINAGE'})
    m = math.ceil(X0 / 10) * 10
    while m <= X1:
        major = m % 50 == 0
        msp.add_line((m, cy0), (m, cy0 + (2.2 if major else 1.0)), dxfattribs={'layer': 'C-CHAINAGE'})
        if m % 100 == 0:
            text(msp, ('CH 0 (station)' if m == 0 else f'{m:+d} m'), m, cy0 + 3.0, 1.6, 'C-CHAINAGE', TextEntityAlignment.BOTTOM_CENTER)
        m += 10
    text(msp, 'CHAINAGE (m) FROM THE STATION BUILDING', X0, cy0 + 7.5, 1.8, 'C-CHAINAGE')
    ends = f['ENDS']
    text(msp, ends[0].replace('←', '<-').replace('→', '->'), X0, cy0 + 11, 2.6, 'A-TEXT', style='RLYB')
    text(msp, ends[1].replace('←', '<-').replace('→', '->'), X1, cy0 + 11, 2.6, 'A-TEXT', TextEntityAlignment.RIGHT, style='RLYB')

    # Roads
    for (x0, y0, x1, y1, name) in s['ROADS']:
        a, b = prect(msp, x0, y0, x1, y1, 'A-ROAD')[0:2], None
        if name:
            cx, cy = M((x0 + x1) / 2, (y0 + y1) / 2)
            horizontal = abs(x1 - x0) > abs(y1 - y0) * KY
            for k in range(int(abs(x1 - x0) // 300) + 1 if horizontal else 1):
                xx = (x0 + 150 + k * 300) if horizontal and abs(x1 - x0) > 300 else (x0 + x1) / 2
                text(msp, name, xx, cy, 1.8, 'A-TEXT', TextEntityAlignment.MIDDLE_CENTER, rot=0 if horizontal else 90)

    # Areas (forecourt, parking, holding areas, yards)
    for a in s['AREAS']:
        z, x0, y0, x1, y1, k = a[:6]
        lab = a[6] if len(a) > 6 else ''
        X0_, Y0_, X1_, Y1_ = prect(msp, x0, y0, x1, y1, 'A-AREA')
        lab = lab or z
        text(msp, lab, (X0_ + X1_) / 2, Y1_ - 1.5, 1.6, 'A-TEXT', TextEntityAlignment.TOP_CENTER)
        text(msp, f'{X1_ - X0_:.0f} x {Y1_ - Y0_:.0f} m', (X0_ + X1_) / 2, Y1_ - 3.8, 1.1, 'A-TEXT', TextEntityAlignment.TOP_CENTER)

    # Walkways
    for w in s['WALKS']:
        msp.add_lwpolyline([M(*p) for p in w['pts']], dxfattribs={'layer': 'A-WALK'})
        if w.get('lab'):
            p0 = M(*w['pts'][0])
            text(msp, w['lab'].replace('→', '->'), p0[0] + 1.5, p0[1] - 2.5, 1.0, 'A-TEXT')

    # Buildings
    for bd in s['BLDS']:
        X0_, Y0_, X1_, Y1_ = prect(msp, bd['x0'], bd['y0'], bd['x1'], bd['y1'], 'A-BLDG', fill='A-BLDG-FILL')
        name = bd.get('n', '').replace(' · ', ' - ').replace('·', '-')
        size = f'{X1_ - X0_:.1f} x {Y1_ - Y0_:.1f} m'
        mt = msp.add_mtext(f'{name}\\P{size}', dxfattribs={'layer': 'A-TEXT', 'style': 'RLY', 'char_height': 1.2})
        mt.set_location(((X0_ + X1_) / 2, (Y0_ + Y1_) / 2), attachment_point=MTextEntityAlignment.MIDDLE_CENTER)
        mt.dxf.width = max(4.0, X1_ - X0_ - 1.0)
    for key in ('MAIN_HALL', 'WASHROOM_PF1', 'RPF_PF1', 'POST_PF1'):
        b = st.get(key)
        if b and b.get('x0') is not None and key != 'MAIN_HALL':
            prect(msp, b['x0'], b['y0'], b['x1'], b['y1'], 'A-BLDG', fill='A-BLDG-FILL')
            cx, cy = M((b['x0'] + b['x1']) / 2, (b['y0'] + b['y1']) / 2)
            text(msp, {'WASHROOM_PF1': 'Washroom', 'RPF_PF1': 'RPF post', 'POST_PF1': 'Post office'}[key], cx, cy, 1.0, 'A-TEXT', TextEntityAlignment.MIDDLE_CENTER)

    # Tracks
    mains = f['MAIN_LINES_Y']
    names = f.get('LINE_NAMES') or []
    for i, y in enumerate(mains):
        track(msp, [[X0, y], [X1, y]])
        lab = names[i] if i < len(names) else 'Running line'
        for xx in (X0 + 20, X1 - 120):
            text(msp, f'{lab} - BG 1676 mm', xx, M(0, y)[1] + 1.4, 1.2, 'A-TEXT')
    for t in s.get('YARD_TRACKS', []) + s.get('STABLING_LINES', []):
        track(msp, [[t['x0'], t['y']], [t['x1'], t['y']]])
        for key, xx in (('stop0', t['x0'] - 1.5), ('stop1', t['x1'] + 1.5)):
            if t.get(key):
                yy = M(0, t['y'])[1]
                rect(msp, xx - 0.6, yy - 1.4, xx + 0.6, yy + 1.4, 'R-BUFFER')
    for yl in s.get('YARD_LINKS', []):
        track(msp, yl['pts'])
    if s.get('PARCEL_SIDING'):
        track(msp, s['PARCEL_SIDING'])
    for gp in s.get('GOODS_PLATFORMS', []):
        prect(msp, gp['x0'], gp['y0'], gp['x1'], gp['y1'], 'R-PLAT', fill='R-PLAT-FILL')
    for gs in s.get('GOODS_SHEDS', []):
        X0_, Y0_, X1_, Y1_ = prect(msp, gs['x0'], gs['y0'], gs['x1'], gs['y1'], 'A-BLDG')
        text(msp, 'GOODS SHED (roofed)', (X0_ + X1_) / 2, Y1_ - 1.5, 1.4, 'A-TEXT', TextEntityAlignment.TOP_CENTER)

    # Level crossings
    tb0, tb1 = f['TRACK_BAND']
    for lc in f.get('LCS', []):
        prect(msp, lc['x'] - 6, tb0 + 4, lc['x'] + 6, tb1 - 4, 'R-LC')
        yy = M(0, tb0)[1] + 2.5
        text(msp, lc['name'], lc['x'], yy, 1.6, 'A-TEXT', TextEntityAlignment.BOTTOM_CENTER, style='RLYB')

    # Platforms
    faces_all = []
    plat_labels = []
    for p in s['PLATS']:
        X0_, Y0_, X1_, Y1_ = prect(msp, p['x0'], p['y0'], p['x1'], p['y1'], 'R-PLAT', fill='R-PLAT-FILL')
        faces = []
        for yk in ('y0', 'y1'):
            yv = p[yk]
            outward = -1 if yk == 'y0' else 1
            near = [t for t in mains if 0 < (t - yv) * outward * KY < 6]
            if near:
                t = min(near, key=lambda t: abs(t - yv))
                faces.append((yv, t, outward))
        faces_all.append((p, faces))
        for (yv, t, outward) in faces:
            yl = M(0, yv - outward * 1.8 / KY)[1]
            msp.add_line((X0_ + 1, yl), (X1_ - 1, yl), dxfattribs={'layer': 'R-YELLOW'})
        lab = (p.get('lab') or '').replace(' · ', ' - ')
        if lab:
            plat_labels.append((lab, X0_, Y0_, X1_, Y1_))
        # Length and width
        msp.add_linear_dim(base=(0, Y1_ + 3.5), p1=(X0_, Y1_), p2=(X1_, Y1_), dimstyle='RLY-M1', dxfattribs={'layer': 'DIM'}).render()
        msp.add_linear_dim(base=(X0_ - 4, 0), p1=(X0_, Y0_), p2=(X0_, Y1_), angle=90, dimstyle='RLY-M1', dxfattribs={'layer': 'DIM'}).render()
        # Track centre to platform edge (IRSOD coping) at both ends
        for (yv, t, outward) in faces:
            if not 1.5 < abs(yv - t) * KY < 2.0:
                continue  # Nasik Road's surveyed frame: offsets not to IRSOD scale, so not dimensioned
            for xx in (X0_ + 12, X1_ - 12):
                msp.add_linear_dim(base=(xx, 0), p1=(xx, M(0, yv)[1]), p2=(xx, M(0, t)[1]), angle=90, dimstyle='RLY-M3', dxfattribs={'layer': 'DIM'}).render()

    # Track centre spacings, left of the platforms
    xs = min(p['x0'] for p in s['PLATS']) - 25
    ms = sorted(mains)
    for a, b in zip(ms, ms[1:]):
        msp.add_linear_dim(base=(xs, 0), p1=(xs, M(0, a)[1]), p2=(xs, M(0, b)[1]), angle=90, dimstyle='RLY-M3', dxfattribs={'layer': 'DIM'}).render()

    # Foot crossings at rail level
    for cw in s.get('CROSS_WALKS', []):
        a0, a1 = cw['deck']
        prect(msp, cw['x'] - 1.25, a0, cw['x'] + 1.25, a1, 'R-CROSSING')
        cx, cy = M(cw['x'], (a0 + a1) / 2)
        text(msp, 'FOOT CROSSING (rail level)', cx + 2.0, cy, 1.2, 'A-TEXT', TextEntityAlignment.MIDDLE_LEFT)
    for n in st.get('CROSSINGS', []) or []:
        prect(msp, min(n['ramp'][0], n['land'][0]), n['y0'], max(n['ramp'][1], n['land'][1]), n['y1'], 'R-CROSSING')

    # FOBs
    for fob in d['fobs']:
        X0_, Y0_, X1_, Y1_ = prect(msp, fob['x'] - 4, fob['top'], fob['x'] + 4, fob['bot'], 'R-FOB')
        text(msp, fob['id'].replace('FOB', 'FOB-') + f'  (deck {X1_ - X0_:.1f} m wide, {Y1_ - Y0_:.1f} m span)', X1_ + 1.0, Y1_ + 1.0, 1.4, 'A-TEXT', style='RLYB')
    for c in d['conn']:
        X0_, Y0_, X1_, Y1_ = prect(msp, c['x0'], c['y0'], c['x1'], c['y1'], 'R-FOB')
        placed.append((X0_, Y0_, X1_, Y1_ + 1.4))
        if c['kind'] == 'lift':
            msp.add_line((X0_, Y0_), (X1_, Y1_), dxfattribs={'layer': 'R-FOB'})
            msp.add_line((X0_, Y1_), (X1_, Y0_), dxfattribs={'layer': 'R-FOB'})
        elif c['kind'] in ('stair', 'esc'):
            step = 1.0 if c['kind'] == 'stair' else 1.5
            xx = X0_ + step
            while xx < X1_ - 0.2:
                msp.add_line((xx, Y0_), (xx, Y1_), dxfattribs={'layer': 'R-FOB'})
                xx += step
        if c['lab']:
            text(msp, c['lab'], (X0_ + X1_) / 2, Y1_ + 0.4, 0.9, 'A-TEXT', TextEntityAlignment.BOTTOM_CENTER)

    # Control room
    cr = d['ofc']['CR']
    X0_, Y0_, X1_, Y1_ = prect(msp, cr['x'], cr['y'], cr['x'] + cr['w'], cr['y'] + cr['h'], 'E-CR')
    rect(msp, X0_ + 0.4, Y0_ + 0.4, X1_ - 0.4, Y1_ - 0.4, 'E-CR')
    if X1_ - X0_ >= 15:
        mt = msp.add_mtext('CCTV CONTROL ROOM\\PVMS / NVR / FR server', dxfattribs={'layer': 'E-CR', 'style': 'RLYB', 'char_height': 1.1})
        mt.set_location(((X0_ + X1_) / 2, (Y0_ + Y1_) / 2), attachment_point=MTextEntityAlignment.MIDDLE_CENTER)
        mt.dxf.width = max(6, X1_ - X0_)
    else:
        # Small room inside a building: label it outside, with a leader
        lx, ly = X1_ + 3, Y0_ - 4
        msp.add_lwpolyline([((X0_ + X1_) / 2, Y0_), (lx - 0.5, ly + 0.5), (lx + 16, ly + 0.5)], dxfattribs={'layer': 'E-CR'})
        text(msp, 'CCTV CONTROL ROOM', lx, ly + 0.9, 1.1, 'E-CR', style='RLYB')
        text(msp, 'VMS / NVR / FR server', lx, ly - 1.3, 0.9, 'E-CR')
        placed.append((lx - 1, ly - 1.6, lx + 17, ly + 2.2))
    placed.append((X0_, Y0_, X1_, Y1_))

    # ---------------- network
    # OFC routes
    ofc_labels = []
    for r in plan['ofcRoutes']:
        lay = 'NET-OFC' if r['basis'] == 'survey' else 'NET-OFC-EST'
        best = None
        for seg in r['segments']:
            pts = [M(*q) for q in seg]
            msp.add_lwpolyline(pts, dxfattribs={'layer': lay})
            for a, b in zip(pts, pts[1:]):
                l = math.hypot(b[0] - a[0], b[1] - a[1])
                if best is None or l > best[0]:
                    best = (l, a, b)
        if best:
            basis = 'surveyed' if r['basis'] == 'survey' else 'estimated'
            ofc_labels.append((f"{r['id']} - {r['name']} - {r['lengthM']:.0f} m ({basis})", r))
    # Cat-6E drops
    pts_by = {p['id']: p for p in plan['points']}
    for jb in plan['jbs']:
        for pid in jb['pointIds']:
            p = pts_by.get(pid)
            if not p:
                continue
            msp.add_lwpolyline([M(jb['x'], jb['y']), M(p['x'], jb['y']), M(p['x'], p['y'])], dxfattribs={'layer': 'NET-CAT6'})
        if jb.get('tap'):
            msp.add_line(M(jb['tap']['x'], jb['tap']['y']), M(jb['x'], jb['y']), dxfattribs={'layer': 'NET-OFC-TAP'})
    # Joints
    for j in d['joints']:
        blk = {'branch': 'JOINT_BRANCH', 'through': 'JOINT_THROUGH', 'splice': 'SPLICE'}[j['kind']]
        msp.add_blockref(blk, M(j['x'], j['y']), dxfattribs={'layer': 'NET-OFC-JOINT'})
        if j['kind'] != 'splice':
            x, y = M(j['x'], j['y'])
            placed_label(msp, placed, j['id'], x, y, 0.9, 'NET-OFC-ID', dx=1.4, dy=1.0)
    # JBs
    for jb in plan['jbs']:
        x, y = M(jb['x'], jb['y'])
        msp.add_blockref('JB', (x, y), dxfattribs={'layer': 'NET-JB'})
        placed.append((x - 1.6, y - 1.1, x + 1.6, y + 1.1))
    for jb in plan['jbs']:
        x, y = M(jb['x'], jb['y'])
        placed_label(msp, placed, jb['id'], x, y, 0.75, 'NET-JB-ID', dx=1.9, dy=0.9)
    # Cameras
    for p in plan['points']:
        x, y = M(p['x'], p['y'])
        if p.get('pole'):
            msp.add_blockref('GI_POLE', (x, y), dxfattribs={'layer': 'CCTV-POLE'})
        for dr in p.get('bullets', []):
            msp.add_blockref('CAM_BULLET', (x, y), dxfattribs={'layer': 'CCTV-BULLET', 'rotation': -dr})
        for dr in p.get('frs', []) or []:
            msp.add_blockref('CAM_4K', (x, y), dxfattribs={'layer': 'CCTV-4K', 'rotation': -dr})
        others = [('CAM_DOME', 'CCTV-DOME')] * p.get('domes', 0) + [('CAM_PTZ', 'CCTV-PTZ')] * p.get('ptz', 0)
        n = len(others)
        for i, (blk, lay) in enumerate(others):
            ox = (i - (n - 1) / 2) * 2.8 if n > 1 else 0
            msp.add_blockref(blk, (x + ox, y), dxfattribs={'layer': lay})
        if not p.get('pole') and not n:
            msp.add_blockref('MOUNT', (x, y), dxfattribs={'layer': 'CCTV-MOUNT'})
        rr = 3.2 if (p.get('bullets') or p.get('frs')) else 1.6
        placed.append((x - rr, y - 1.4, x + rr, y + 1.4))
    for p in plan['points']:
        x, y = M(p['x'], p['y'])
        placed_label(msp, placed, f"{p['id']} {cam_code(p)}", x, y, 0.7, 'CCTV-ID', dx=2.0, dy=1.1)
    # OFC route labels: along the route, on a clear stretch
    for (lab, r) in ofc_labels:
        h = 1.0
        w = len(lab) * h * 0.6
        segs = []
        for seg in r['segments']:
            pts = [M(*q) for q in seg]
            segs += [(math.hypot(b[0] - a[0], b[1] - a[1]), a, b) for a, b in zip(pts, pts[1:])]
        segs.sort(key=lambda t: -t[0])
        done = False
        for (l, a, b) in segs[:4]:
            if l < w * 0.6:
                continue
            ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            if ang > 90.01 or ang < -89.99:
                ang += 180
                a, b = b, a
            ux, uy = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            nx, ny = -uy, ux
            for frac in (0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9):
                for side in (1, -1):
                    mx, my = a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac
                    off = 0.6 if side > 0 else -0.6 - h
                    ox, oy = mx + nx * off, my + ny * off
                    cs = [(ox - ux * w / 2, oy - uy * w / 2), (ox + ux * w / 2, oy + uy * w / 2)]
                    cs += [(cx + nx * h, cy + ny * h) for cx, cy in cs]
                    box = (min(c[0] for c in cs), min(c[1] for c in cs), max(c[0] for c in cs), max(c[1] for c in cs))
                    if any(box[0] < o[2] and box[2] > o[0] and box[1] < o[3] and box[3] > o[1] for o in placed):
                        continue
                    placed.append(box)
                    text(msp, lab, ox, oy, h, 'NET-OFC-ID', TextEntityAlignment.BOTTOM_CENTER, rot=ang)
                    done = True
                    break
                if done:
                    break
            if done:
                break
        if not done and segs:
            l, a, b = segs[0]
            ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            if ang > 90.01 or ang < -89.99:
                ang += 180
            text(msp, lab, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.6, h, 'NET-OFC-ID', TextEntityAlignment.BOTTOM_CENTER, rot=ang)
    # Platform names: on a clear part of the platform
    for (lab, X0_, Y0_, X1_, Y1_) in plat_labels:
        h = min(2.2, (Y1_ - Y0_) * 0.3)
        w = len(lab) * h * 0.62
        cy = (Y0_ + Y1_) / 2
        cxm = (X0_ + X1_) / 2
        cands = [cxm]
        for k in range(1, 40):
            cands += [cxm + k * 8, cxm - k * 8]
        ok = False
        for cx in cands:
            if cx - w / 2 < X0_ + 2 or cx + w / 2 > X1_ - 2:
                continue
            for yy in (cy, cy + h, cy - h):
                box = (cx - w / 2, yy - h / 2, cx + w / 2, yy + h / 2)
                if any(box[0] < o[2] and box[2] > o[0] and box[1] < o[3] and box[3] > o[1] for o in placed):
                    continue
                placed.append(box)
                text(msp, lab, cx, yy, h, 'A-TEXT', TextEntityAlignment.MIDDLE_CENTER, style='RLYB')
                ok = True
                break
            if ok:
                break
        if not ok:
            text(msp, lab, cxm, cy, h, 'A-TEXT', TextEntityAlignment.MIDDLE_CENTER, style='RLYB')

    ext = (W[0], -W[3] * KY, W[2], max(-W[1] * KY, cy0 + 14))  # model extents (m)
    return ext, (cb[0], cb[1], cb[2], cy0 + 14)


def content_box(d):
    """Extents (model m) of what the CCTV sheets must show: x0, y0, x1, y1."""
    xs, ys = [], []
    def add(x, y):
        xs.append(x); ys.append(y)
    for p in d['plan']['points']:
        add(p['x'], p['y'])
    for j in d['plan']['jbs']:
        add(j['x'], j['y'])
    for r in d['plan']['ofcRoutes']:
        for seg in r['segments']:
            for q in seg:
                add(q[0], q[1])
    for p in d['site']['PLATS'] + d['site']['BLDS']:
        add(p['x0'], p['y0']); add(p['x1'], p['y1'])
    for f in d['fobs']:
        add(f['x'], f['top']); add(f['x'], f['bot'])
    for y in d['frame']['MAIN_LINES_Y']:
        ys.append(y)
    return (min(xs) - 15, -max(ys) * KY - 6, max(xs) + 15, -min(ys) * KY + 6)


def cam_code(p):
    out = []
    nb, nd, npz, nf = len(p.get('bullets', [])), p.get('domes', 0), p.get('ptz', 0), len(p.get('frs', []) or [])
    for n, c in ((nb, 'B'), (nd, 'D'), (npz, 'P'), (nf, '4K')):
        if n:
            out.append(f'{n}{c}')
    return '+'.join(out) if out else '-'


# ---------------------------------------------------------------- paper space
PW, PH = 841.0, 594.0  # A1
VP = (22.0, 12.0, 641.0, 582.0)  # viewport frame (paper mm)
PANEL_X = 646.0


def setup_layout(doc, name):
    lay = doc.layouts.new(name)
    lay.page_setup(size=(PW, PH), margins=(0, 0, 0, 0), units='mm', offset=(0, 0), rotation=0, scale=1)
    return lay


def ptext(ps, s, x, y, h, align=TextEntityAlignment.LEFT, style='RLY', layer='G-TITLE', rot=0.0):
    t = ps.add_text(s, height=h, rotation=rot, dxfattribs={'layer': layer, 'style': style})
    t.set_placement((x, y), align=align)
    return t


def border(ps):
    rect(ps, 0, 0, PW, PH, 'G-VIEWPORT')
    rect(ps, 20, 10, PW - 10, PH - 10, 'G-BORDER')
    rect(ps, 20.8, 10.8, PW - 10.8, PH - 10.8, 'G-TITLE')
    ps.add_line((PANEL_X - 3, 10), (PANEL_X - 3, PH - 10), dxfattribs={'layer': 'G-BORDER'})
    # grid reference letters / numbers
    for i in range(8):
        x = 20 + (PANEL_X - 23) * (i + 0.5) / 8
        ptext(ps, str(i + 1), x, PH - 7, 2.5, TextEntityAlignment.MIDDLE_CENTER)
        ptext(ps, str(i + 1), x, 6, 2.5, TextEntityAlignment.MIDDLE_CENTER)
    for i, ch in enumerate('ABCDEF'):
        y = PH - 10 - (PH - 20) * (i + 0.5) / 6
        ptext(ps, ch, 15, y, 2.5, TextEntityAlignment.MIDDLE_CENTER)


def title_block(ps, d, sheet_title, sheet_no, n_sheets, scale_txt, dwg_no):
    x0, x1 = PANEL_X, PW - 12
    y0, y1 = 12, 112
    rect(ps, x0, y0, x1, y1, 'G-BORDER')
    st = d['station']['STATION']
    rows = [
        (y1 - 14, 'SNR EDatas Private Limited', 4.2, 'RLYB'),
        (y1 - 20, 'Kumbh Stations CCTV Digital Twin', 2.6, 'RLY'),
    ]
    for (y, s, h, sty) in rows:
        ptext(ps, s, (x0 + x1) / 2, y, h, TextEntityAlignment.BOTTOM_CENTER, style=sty)
    ps.add_line((x0, y1 - 24), (x1, y1 - 24), dxfattribs={'layer': 'G-TITLE'})
    ptext(ps, 'PROJECT', x0 + 2, y1 - 28, 1.8)
    ptext(ps, 'CCTV surveillance - Nashik Simhastha Kumbh, Central Railway', x0 + 2, y1 - 33, 2.4, style='RLYB')
    ptext(ps, 'STATION', x0 + 2, y1 - 38, 1.8)
    ptext(ps, f"{st['en'].upper()} ({st.get('code', '')})", x0 + 2, y1 - 44.5, 4.0, style='RLYB')
    ptext(ps, 'DRAWING', x0 + 2, y1 - 49, 1.8)
    ptext(ps, sheet_title, x0 + 2, y1 - 54.5, 2.8, style='RLYB')
    ps.add_line((x0, y1 - 58), (x1, y1 - 58), dxfattribs={'layer': 'G-TITLE'})
    cells = [('DRAWING No.', dwg_no), ('SHEET', f'{sheet_no} of {n_sheets}'), ('SCALE', scale_txt), ('SIZE', 'A1 (841 x 594)'),
             ('UNITS', 'Metres'), ('DATE', TODAY), ('REVISION', 'R0 - first issue'), ('DRAWN', 'SNR EDatas (from plan model)'),
             ('CHECKED', ''), ('APPROVED', '')]
    cw = (x1 - x0) / 2
    for i, (k, v) in enumerate(cells):
        cx = x0 + (i % 2) * cw
        cy = y1 - 58 - (i // 2 + 1) * 8.8
        rect(ps, cx, cy, cx + cw, cy + 8.8, 'G-TITLE')
        ptext(ps, k, cx + 1.5, cy + 6.0, 1.6)
        ptext(ps, v, cx + 1.5, cy + 1.6, 2.2, style='RLYB')


def legend(ps, top):
    x0, x1 = PANEL_X, PW - 12
    items = [
        ('CAM_BULLET', 'CCTV-BULLET', 'Bullet camera (Full HD), arrow = view', 0),
        ('CAM_DOME', 'CCTV-DOME', 'Dome camera (Full HD)', None),
        ('CAM_PTZ', 'CCTV-PTZ', 'PTZ camera', None),
        ('CAM_4K', 'CCTV-4K', '4K UHD analytics camera (FRS)', 0),
        ('GI_POLE', 'CCTV-POLE', 'GI pole', None),
        ('MOUNT', 'CCTV-MOUNT', 'Wall / column / canopy mount', None),
        ('JB', 'NET-JB', 'Junction box (PoE switch + LIU)', None),
        ('line', 'NET-CAT6', 'Cat-6E drop, JB to camera', None),
        ('line', 'NET-OFC', 'OFC route - surveyed', None),
        ('line', 'NET-OFC-EST', 'OFC route - estimated', None),
        ('line', 'NET-OFC-TAP', 'OFC tap into JB', None),
        ('JOINT_BRANCH', 'NET-OFC-JOINT', 'OFC branch joint', None),
        ('JOINT_THROUGH', 'NET-OFC-JOINT', 'OFC straight-through joint', None),
        ('SPLICE', 'NET-OFC-JOINT', 'Fusion splice at JB (LIU)', None),
        ('rail', 'R-RAIL', 'Track, BG 1676 mm (centre line dashed)', None),
        ('fill', 'R-PLAT', 'Platform', None),
        ('line', 'R-YELLOW', 'Yellow safety line, 1.8 m from edge', None),
        ('box', 'R-FOB', 'FOB deck / stair / lift / escalator', None),
        ('box', 'A-BLDG', 'Building', None),
        ('box', 'E-CR', 'CCTV control room', None),
    ]
    rh = 6.6
    h = 10 + len(items) * rh
    rect(ps, x0, top - h, x1, top, 'G-TITLE')
    ptext(ps, 'LEGEND', x0 + 2, top - 6, 3.0, style='RLYB')
    for i, (sym, lay, lab, rot) in enumerate(items):
        y = top - 12 - i * rh
        sx = x0 + 9
        if sym == 'line':
            ps.add_line((sx - 6, y), (sx + 6, y), dxfattribs={'layer': lay})
        elif sym == 'rail':
            for dy in (-0.9, 0.9):
                ps.add_line((sx - 6, y + dy), (sx + 6, y + dy), dxfattribs={'layer': 'R-RAIL'})
            ps.add_line((sx - 6, y), (sx + 6, y), dxfattribs={'layer': 'R-TRACK-CL'})
        elif sym == 'fill':
            solid_fill(ps, [(sx - 6, y - 1.8), (sx + 6, y - 1.8), (sx + 6, y + 1.8), (sx - 6, y + 1.8)], 'R-PLAT-FILL')
            rect(ps, sx - 6, y - 1.8, sx + 6, y + 1.8, 'R-PLAT')
        elif sym == 'box':
            rect(ps, sx - 5, y - 2, sx + 5, y + 2, lay)
        else:
            ps.add_blockref(sym, (sx - (3 if rot is not None else 0), y), dxfattribs={'layer': lay, 'xscale': 1.6, 'yscale': 1.6})
        ptext(ps, lab, x0 + 19, y, 2.2, TextEntityAlignment.MIDDLE_LEFT)
    return top - h


def quantities(ps, d, top):
    x0, x1 = PANEL_X, PW - 12
    t = d['plan']['totals']
    a = t['all']
    joints = d['joints']
    nb = sum(1 for j in joints if j['kind'] == 'branch')
    nt = sum(1 for j in joints if j['kind'] == 'through')
    nsp = sum(1 for j in joints if j['kind'] == 'splice')
    rows = [
        ('Bullet cameras (Full HD)', a['B']), ('Dome cameras (Full HD)', a['D']), ('PTZ cameras', a['P']),
        ('4K UHD analytics cameras', a['F']), ('TOTAL CAMERAS', a['n']), ('Camera points', len(d['plan']['points'])),
        ('GI poles', t['poles']), ('Junction boxes', t['jbs']), ('Cat-6E cable (m)', f"{t['cat6TotalM']:,.0f}"),
        ('OFC - surveyed (m)', f"{t['ofc']['survey']:,.0f}"), ('OFC - estimated (m)', f"{t['ofc']['estimated']:,.0f}"),
        ('OFC - total (m)', f"{t['ofc']['total']:,.0f}"), ('OFC joints: branch / through', f'{nb} / {nt}'), ('Fusion splices at JBs', nsp),
    ]
    rh = 5.2
    h = 10 + len(rows) * rh
    rect(ps, x0, top - h, x1, top, 'G-TITLE')
    ptext(ps, 'QUANTITIES (whole station)', x0 + 2, top - 6, 3.0, style='RLYB')
    for i, (k, v) in enumerate(rows):
        y = top - 10 - (i + 1) * rh
        ps.add_line((x0, y), (x1, y), dxfattribs={'layer': 'G-TITLE'})
        bold = k.startswith('TOTAL')
        ptext(ps, k, x0 + 2, y + 1.4, 2.2, style='RLYB' if bold else 'RLY')
        ptext(ps, str(v), x1 - 2, y + 1.4, 2.2, TextEntityAlignment.RIGHT, style='RLYB')
    ps.add_line((x1 - 32, top - 10), (x1 - 32, top - h), dxfattribs={'layer': 'G-TITLE'})
    return top - h


def notes(ps, d, top, bottom):
    x0, x1 = PANEL_X, PW - 12
    rect(ps, x0, bottom, x1, top, 'G-TITLE')
    ptext(ps, 'NOTES', x0 + 2, top - 6, 3.0, style='RLYB')
    is_nk = d['id'] == 'nashik'
    lines = [
        '1. All dimensions and levels in metres. X = chainage from the station building.',
        '2. Track: broad gauge 1676 mm (IRSOD BG 2022). Platform height 0.840 m above rail.',
        ('3. Platform coping 1.675 m from track centre (IRSOD Ch II). Cross-track offsets at\n'
         '    Nasik Road follow the surveyed station frame; verify on site.' if is_nk else
         '3. Platform coping 1.675 m from track centre (IRSOD Ch II), as dimensioned.'),
        '4. Yellow safety line 1.8 m from the platform edge (IRWM-26 413(3)(d)(v)).',
        '5. Cameras per LOA Sch-A, RDSO/SPN/TC/65/2021 v6.0 Amd 1-3 (4K: FRS licence).',
        '6. Cat-6E drops <= 90 m horizontal (TIA-568). Routes drawn JB to camera, L-shaped.',
        '7. OFC: solid = surveyed route, dashed = estimated; lengths include slack / risers.',
        '8. Camera point IDs (P001 ...) cross-refer to the schedule sheet.',
        '9. Generated from the Kumbh Stations CCTV planning model; positions are planning',
        '    positions - to be confirmed by joint site survey before installation.',
    ]
    # Generated stations with a site survey (Devlali, Kherwadi): say where the cameras come from
    sv = sorted({m.group(1) for p in d['plan']['points'] if p.get('src') == 'S'
                 for m in [re.search(r'[Ss]ite survey (\d\d-\d\d-\d{4})', p.get('note', ''))] if m})
    if is_nk:
        lines.append("10. Cameras as per the department's Location Wise Camera Particulars")
        lines.append('    (17-12-2026): 269 (197 bullet, 30 PTZ, 18 dome, 24 4K), plus 44 SNR')
        lines.append('    additional cameras = 313 (the agreed maximum).')
    elif sv:
        lines.append(f'10. Bullet / dome / PTZ cameras from the site survey of {sv[0]}, drawn')
        lines.append('    within the LOA quantities (Sch-A 1, 2, 3, 31, 13 for all five stations).')
    y = top - 11
    for s in lines:
        for part in s.split('\n'):
            ptext(ps, part, x0 + 2, y, 1.9)
            y -= 4.0
            if y < bottom + 2:
                return


def add_viewport(ps, center_m, scale, freeze):
    x0, y0, x1, y1 = VP
    w, h = x1 - x0, y1 - y0
    vp = ps.add_viewport(center=((x0 + x1) / 2, (y0 + y1) / 2), size=(w, h), view_center_point=center_m, view_height=h * scale / 1000.0, dxfattribs={'layer': 'G-VIEWPORT'})
    vp.frozen_layers = freeze
    return vp


def add_viewport_box(ps, box, center_m, scale, freeze):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    vp = ps.add_viewport(center=((x0 + x1) / 2, (y0 + y1) / 2), size=(w, h), view_center_point=center_m, view_height=h * scale / 1000.0, dxfattribs={'layer': 'G-VIEWPORT'})
    vp.frozen_layers = freeze
    rect(ps, x0, y0, x1, y1, 'G-TITLE')
    return vp


def sheet_header(ps, title, sub):
    x0, x1 = PANEL_X, PW - 12
    rect(ps, x0, PH - 50, x1, PH - 12, 'G-TITLE')
    ptext(ps, title, x0 + 2, PH - 22, 5.0, style='RLYB')
    ptext(ps, sub, x0 + 2, PH - 30, 2.6)


def schedule_sheets(doc, d, start_no, n_total, dwg_base, st_name):
    pts = d['plan']['points']
    jbs = {j['id']: j for j in d['plan']['jbs']}
    rows = []
    for p in pts:
        x, y = M(p['x'], p['y'])
        loc = (p.get('label') or '')[:40]
        mount = ('GI pole' if p.get('pole') else (p.get('mount') or ''))[:26]
        rows.append([p['id'], f'{x:.1f}', f'{y:.1f}', p['zone'], loc, mount, cam_code(p), p.get('jbId') or '', p.get('routeId') or ''])
    cols = [('Point', 13), ('X (m)', 15), ('Y (m)', 13), ('Zone', 12), ('Location', 70), ('Mount', 44), ('Cameras', 20), ('JB', 26), ('OFC', 13)]
    jrows = []
    for j in d['plan']['jbs']:
        x, y = M(j['x'], j['y'])
        jrows.append([j['id'], f'{x:.1f}', f'{y:.1f}', j['zone'], str(j['cameras']), f"{j['cat6M']:.0f}", j.get('routeId') or '', 'roofed' if j.get('underRoof') else 'outdoor IP65'])
    jcols = [('Junction box', 30), ('X (m)', 16), ('Y (m)', 14), ('Zone', 14), ('Cameras', 16), ('Cat-6E (m)', 18), ('OFC', 14), ('Housing', 32)]
    tables = [('CAMERA POINT SCHEDULE', cols, rows), ('JUNCTION BOX SCHEDULE', jcols, jrows)]
    rh, th = 4.1, 1.9
    area_top, area_bot = PH - 22, 16
    per_col = int((area_top - area_bot - 8) // rh)
    col_w = (PANEL_X - 30) / 2
    blocks = []  # (title, cols, chunk)
    for title, cdef, rws in tables:
        for i in range(0, len(rws), per_col):
            blocks.append((title + (' (cont.)' if i else ''), cdef, rws[i:i + per_col]))
    sheets = [blocks[i:i + 2] for i in range(0, len(blocks), 2)]
    made = []
    for si, sh in enumerate(sheets):
        no = start_no + si
        name = f'{no:02d} Schedules {si + 1}'
        ps = setup_layout(doc, name)
        border(ps)
        for bi, (title, cdef, chunk) in enumerate(sh):
            bx = 24 + bi * (col_w + 6)
            total = sum(w for _, w in cdef)
            k = col_w / total
            ptext(ps, title, bx, area_top + 1, 3.0, style='RLYB')
            y = area_top - 2
            rect(ps, bx, y - rh - (len(chunk)) * rh, bx + col_w, y, 'G-TITLE')
            cx = bx
            for (cn, w) in cdef:
                ptext(ps, cn, cx + 1, y - rh + 1.1, th, style='RLYB')
                cx += w * k
            ps.add_line((bx, y - rh), (bx + col_w, y - rh), dxfattribs={'layer': 'G-TITLE'})
            for ri, r in enumerate(chunk):
                yy = y - rh * (ri + 2)
                cx = bx
                for ci, (cn, w) in enumerate(cdef):
                    ptext(ps, str(r[ci]), cx + 1, yy + 1.1, th)
                    cx += w * k
                if ri % 5 == 4:
                    ps.add_line((bx, yy), (bx + col_w, yy), dxfattribs={'layer': 'G-TITLE'})
            cx = bx
            for (cn, w) in cdef[:-1]:
                cx += w * k
                ps.add_line((cx, y), (cx, y - rh - len(chunk) * rh), dxfattribs={'layer': 'G-TITLE'})
        sheet_header(ps, st_name, 'Schedules: camera points and junction boxes')
        notes_y = legend_or_cams(ps, d)
        title_block(ps, d, 'CCTV SCHEDULES', no, n_total, 'N.T.S.', f'{dwg_base}-{no:02d}')
        made.append(name)
    return made


def legend_or_cams(ps, d):
    top = PH - 54
    y = quantities(ps, d, top)
    x0, x1 = PANEL_X, PW - 12
    rect(ps, x0, 116, x1, y - 4, 'G-TITLE')
    ptext(ps, 'CAMERA CODES', x0 + 2, y - 10, 3.0, style='RLYB')
    for i, s in enumerate(['B = bullet (Full HD)', 'D = dome (Full HD)', 'P = PTZ', '4K = 4K UHD analytics (FRS)', 'e.g. 2B+1D = two bullets and one dome', 'X / Y: drawing coordinates in metres', '(X = chainage from the station building)']):
        ptext(ps, s, x0 + 2, y - 17 - i * 4.4, 2.2)
    return y


# ---------------------------------------------------------------- per station
NICE = [1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000]


def build(sid):
    d = json.load(open(os.path.join(DATA, f'{sid}.json')))
    doc = new_doc()
    ext, cb = draw_model(doc, d)
    st = d['station']['STATION']
    st_name = f"{st['en'].upper()} STATION"
    code = st.get('code', sid.upper())
    dwg_base = f'SNR/KUMBH/CCTV/{code}'
    ex0, ey0, ex1, ey1 = ext
    cx0, cy0_, cx1, cy1_ = cb
    vp_w = VP[2] - VP[0]
    vp_h = VP[3] - VP[1]
    vw = vp_w * DET_SCALE / 1000.0  # metres across a detail viewport
    strip_h_m = (cy1_ - cy0_) + 6
    gap = 8.0  # mm between stacked viewports
    n_strips = max(1, min(3, int((vp_h + gap) // (strip_h_m * 1000 / DET_SCALE + gap))))
    strip_mm = (vp_h - gap * (n_strips - 1)) / n_strips
    vh = strip_mm * DET_SCALE / 1000.0
    step = vw - 15  # 15 m overlap between strips
    n_win = max(1, math.ceil((cx1 - cx0 - vw) / step) + 1)
    span = (n_win - 1) * step + vw
    start = (cx0 + cx1) / 2 - span / 2
    ycen = (cy0_ + cy1_) / 2
    windows = [(start + i * step + vw / 2, ycen) for i in range(n_win)]
    sheets = [windows[i:i + n_strips] for i in range(0, n_win, n_strips)]
    n_det = len(sheets)
    per_col = int(((PH - 22) - 16 - 8) // 4.1)
    nblocks = math.ceil(len(d['plan']['points']) / per_col) + math.ceil(len(d['plan']['jbs']) / per_col)
    n_sched = math.ceil(nblocks / 2)
    n_total = 1 + n_det + n_sched

    # Key plan: the areas of each detail sheet
    msp = doc.modelspace()
    for si, sh in enumerate(sheets):
        for k, (wx, wy) in enumerate(sh):
            rect(msp, wx - vw / 2, wy - vh / 2, wx + vw / 2, wy + vh / 2, 'G-KEYPLAN')
            tag = f'SHEET {si + 2:02d}' + (f'-{chr(65 + k)}' if n_strips > 1 else '')
            text(msp, tag, wx, wy + vh / 2 + 2, 7.0, 'G-KEYPLAN', TextEntityAlignment.BOTTOM_CENTER, style='RLYB')
    kx0 = min(ex0, start - 5); kx1 = max(ex1, start + span + 5)
    w_need, h_need = kx1 - kx0 + 20, ey1 - ey0 + 30
    sc_need = max(w_need / vp_w, h_need / vp_h) * 1000
    key_scale = next((n for n in NICE if n >= sc_need), 10000)
    ps = setup_layout(doc, '01 Key plan')
    border(ps)
    add_viewport(ps, ((kx0 + kx1) / 2, (ey0 + ey1) / 2 + 5), key_scale, FREEZE_IN_KEY)
    sheet_header(ps, st_name, f'CCTV layout - key plan, 1:{key_scale}')
    y = legend(ps, PH - 54)
    y = quantities(ps, d, y - 3)
    notes(ps, d, y - 3, 116)
    title_block(ps, d, 'CCTV LAYOUT - KEY PLAN', 1, n_total, f'1:{key_scale}', f'{dwg_base}-01')
    # Detail sheets, 1:500, one or more chainage strips each
    for si, sh in enumerate(sheets):
        no = si + 2
        ps = setup_layout(doc, f'{no:02d} Layout {si + 1}')
        border(ps)
        for k, (wx, wy) in enumerate(sh):
            top = VP[3] - k * (strip_mm + gap)
            box = (VP[0], top - strip_mm, VP[2], top)
            add_viewport_box(ps, box, (wx, wy), DET_SCALE, FREEZE_IN_DETAIL)
            a, b = wx - vw / 2, wx + vw / 2
            tag = f'{chr(65 + k)}: ' if n_strips > 1 else ''
            lab = f'{tag}CHAINAGE {a:+.0f} m TO {b:+.0f} m   (SCALE 1:{DET_SCALE})'
            tw = len(lab) * 2.0 + 4
            solid_fill(ps, [(box[0] + 2, top - 7), (box[0] + 2 + tw, top - 7), (box[0] + 2 + tw, top - 2), (box[0] + 2, top - 2)], 'G-MASK')
            rect(ps, box[0] + 2, top - 7, box[0] + 2 + tw, top - 2, 'G-TITLE')
            ptext(ps, lab, box[0] + 4, top - 6.0, 2.8, style='RLYB')
            if k:
                ps.add_line((VP[0], top + gap / 2), (VP[2], top + gap / 2), dxfattribs={'layer': 'G-BORDER'})
        a0 = sh[0][0] - vw / 2
        b1 = sh[-1][0] + vw / 2
        sheet_header(ps, st_name, f'CCTV layout - chainage {a0:+.0f} m to {b1:+.0f} m')
        y = legend(ps, PH - 54)
        y = quantities(ps, d, y - 3)
        notes(ps, d, y - 3, 116)
        title_block(ps, d, f'CCTV LAYOUT - SHEET {si + 1} OF {n_det}', no, n_total, f'1:{DET_SCALE}', f'{dwg_base}-{no:02d}')
        # scale bar, bottom left
        bx, by = VP[0] + 6, VP[1] + 5
        solid_fill(ps, [(bx - 2, by - 2), (bx + 130, by - 2), (bx + 130, by + 7), (bx - 2, by + 7)], 'G-MASK')
        for kk in range(5):
            x_ = bx + kk * 10 * 1000 / DET_SCALE
            if kk % 2 == 0:
                solid_fill(ps, [(x_, by), (x_ + 20, by), (x_ + 20, by + 1.6), (x_, by + 1.6)], 'G-TITLE')
            rect(ps, x_, by, x_ + 20, by + 1.6, 'G-TITLE')
            ptext(ps, f'{kk * 10}', x_, by + 2.6, 2.0, TextEntityAlignment.BOTTOM_CENTER)
        ptext(ps, '50 m', bx + 100, by + 2.6, 2.0, TextEntityAlignment.BOTTOM_CENTER)
        ptext(ps, f'SCALE 1:{DET_SCALE}', bx + 104, by + 0.2, 2.4, style='RLYB')
    schedule_sheets(doc, d, 2 + n_det, n_total, dwg_base, st_name)
    # The same title / legend / quantities panel in model space (for viewers that show model space
    # only, e.g. LibreCAD), below the drawing, at the 1:500 print size; frozen in every sheet viewport
    blk = doc.blocks.new('INFO_PANEL', base_point=(PANEL_X, 12))
    sheet_header(blk, st_name, 'CCTV layout plan - model space (1 unit = 1 m)')
    y = legend(blk, PH - 54)
    y = quantities(blk, d, y - 3)
    notes(blk, d, y - 3, 116)
    title_block(blk, d, 'CCTV LAYOUT PLAN', '-', n_total, f'Sheets 1:{DET_SCALE}', f'{dwg_base}')
    rect(blk, PANEL_X - 2, 10, PW - 10, PH - 10, 'G-BORDER')
    k = DET_SCALE / 1000.0
    msp.add_blockref('INFO_PANEL', (cx0, ey0 - 40 - (PH - 22) * k), dxfattribs={'layer': 'G-MODELPANEL', 'xscale': k, 'yscale': k})
    for lay in doc.layouts:
        if lay.name == 'Model':
            continue
        for vp in lay.viewports():
            if vp.dxf.id != 1:
                vp.frozen_layers = list(vp.frozen_layers) + ['G-MODELPANEL']
    if 'Layout1' in doc.layouts:
        doc.layouts.delete('Layout1')
    doc.set_modelspace_vport(height=(ey1 - ey0 + 40 + (PH - 22) * k) * 1.1, center=((ex0 + ex1) / 2, (ey1 + ey0 - 40 - (PH - 22) * k) / 2))
    return doc, d, n_total


def slug(sid, d):
    st = d['station']['STATION']
    return {'nashik': 'Nashik_Road', 'devlali': 'Devlali', 'odha': 'Odha', 'kherwadi': 'Kherwadi', 'kasbe': 'Kasbe_Sukene'}.get(sid, sid)


def to_pdf(doc, path):
    import pymupdf
    from ezdxf.addons.drawing import Frontend, RenderContext, layout as dlayout, config
    from ezdxf.addons.drawing import pymupdf as pmb
    out = pymupdf.open()
    names = [n for n in doc.layouts.names_in_taborder() if n != 'Model']
    cfg = config.Configuration(background_policy=config.BackgroundPolicy.WHITE, color_policy=config.ColorPolicy.COLOR,
                               lineweight_policy=config.LineweightPolicy.ABSOLUTE, lineweight_scaling=1.0, min_lineweight=0.08)
    for n in names:
        lay = doc.layouts.get(n)
        ctx = RenderContext(doc)
        ctx.set_current_layout(lay)
        be = pmb.PyMuPdfBackend()
        Frontend(ctx, be, config=cfg).draw_layout(lay, finalize=True)
        page = dlayout.Page(PW, PH, dlayout.Units.mm, margins=dlayout.Margins.all(0))
        data = be.get_pdf_bytes(page, settings=dlayout.Settings(fit_page=False, scale=1.0))
        out.insert_pdf(pymupdf.open('pdf', data))
    out.save(path, garbage=3, deflate=True)


def main():
    ids = [a for a in sys.argv[1:] if not a.startswith('--')] or STATIONS
    os.makedirs(OUT, exist_ok=True)
    for sid in ids:
        doc, d, n = build(sid)
        base = os.path.join(OUT, f'{slug(sid, d)}_CCTV_Plan')
        doc.saveas(base + '.dxf')
        auditor = doc.audit()
        print(sid, 'sheets', n, 'audit errors', len(auditor.errors), 'fixes', len(auditor.fixes))
        if '--no-pdf' not in sys.argv:
            to_pdf(doc, base + '.pdf')


if __name__ == '__main__':
    main()
