#!/usr/bin/env python3
"""Vehicle blueprints: orthographic side / front / rear / top drawings that props_cars.py and props_trucks.py project onto the lofted bodies.
Every view is split by surface class, one transparent PNG each in $GZ_ART_CACHE/bp:
  <veh>_<view>_glass  (windows)   _trim (rubber, mouldings, grilles, gaps)   _lamp (lenses)   _chrome   _mark (paint: numbers, stripes)
    python3 tools/blender/blueprints.py [vehicle…]"""
import os, sys, math, random
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decals import font, text, erode, CACHE

OUT = os.path.join(CACHE, 'bp'); os.makedirs(OUT, exist_ok=True)
S = 420                                     # px per metre
GL, GL2, RUB, GAP, BLK = (10, 13, 15, 255), (24, 30, 33, 255), (16, 16, 17, 255), (5, 5, 6, 235), (9, 9, 10, 255)
RED, AMB, CLR, CHR, WHT = (120, 8, 8, 255), (190, 92, 14, 255), (206, 208, 204, 255), (170, 172, 174, 255), (222, 222, 216, 255)
REG = {}


class View:
    """Drawing board in metres: x to the right as seen by the viewer, y up. x0 / w = left edge and width."""
    def __init__(self, x0, w, h, y0=0.0, flip=False):
        self.flip = flip; self.x0, self.y0, self.w, self.h = x0, y0, w, h; self.im = {k: Image.new('RGBA', (int(w * S), int(h * S)), (0, 0, 0, 0)) for k in ('glass', 'trim', 'lamp', 'chrome', 'mark')}; self.d = {k: ImageDraw.Draw(v) for k, v in self.im.items()}
        for k, c in (('glass', GL), ('trim', RUB), ('lamp', CLR), ('chrome', CHR), ('mark', WHT)):       # transparent texels carry the class colour (no dark halos)
            self.im[k].paste((*c[:3], 0), (0, 0, *self.im[k].size))

    def p(self, x, y): return ((self.w - (x - self.x0) if self.flip else x - self.x0) * S, (self.h - (y - self.y0)) * S)

    def poly(self, k, pts, col, r=0.0):
        """Filled polygon with rounded corners (metres)."""
        P = [self.p(*q) for q in pts]
        if r > 0:
            Q = []; n = len(P)
            for i in range(n):
                a, b, c = P[i - 1], P[i], P[(i + 1) % n]; la, lc = math.dist(a, b), math.dist(b, c); k_ = min(r * S, la * 0.49, lc * 0.49)
                s, e = (b[0] + (a[0] - b[0]) * k_ / la, b[1] + (a[1] - b[1]) * k_ / la), (b[0] + (c[0] - b[0]) * k_ / lc, b[1] + (c[1] - b[1]) * k_ / lc)
                for t in range(7): u = t / 6; Q.append(((1 - u) ** 2 * s[0] + 2 * u * (1 - u) * b[0] + u * u * e[0], (1 - u) ** 2 * s[1] + 2 * u * (1 - u) * b[1] + u * u * e[1]))
            P = Q
        self.d[k].polygon(P, fill=col); return P

    def line(self, k, pts, col, w=0.006, closed=False):
        P = [self.p(*q) for q in pts]
        if closed: P.append(P[0])
        self.d[k].line(P, fill=col, width=max(2, round(w * S)), joint='curve')

    def ring(self, k, pts, col, w, r):
        """Rounded outline."""
        P = self.poly('glass', pts, (0, 0, 0, 0), r) if False else None
        q = View(self.x0, self.w, self.h, self.y0, self.flip); Q = q.poly('glass', pts, GL, r); self.d[k].line(Q + [Q[0], Q[1]], fill=col, width=max(2, round(w * S)), joint='curve')

    def window(self, pts, r=0.05, seal=0.022):
        self.ring('trim', pts, RUB, seal * 2, r); P = self.poly('glass', pts, GL, r); return P

    def rect(self, k, x0, y0, x1, y1, col, r=0.0): self.poly(k, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], col, r)

    def disc(self, k, x, y, r, col): a = self.p(x, y); self.d[k].ellipse([a[0] - r * S, a[1] - r * S, a[0] + r * S, a[1] + r * S], fill=col)

    def arc(self, k, x, y, r, a0, a1, col, w=0.02): self.line(k, [(x + r * math.cos(math.radians(a0 + (a1 - a0) * i / 24)), y + r * math.sin(math.radians(a0 + (a1 - a0) * i / 24))) for i in range(25)], col, w)

    def label(self, k, x, y, s, size, col, kind='jp', w=None):
        f = font(kind, max(8, int(size * S))); a = self.p(x, y); text(self.d[k], a, s, f, col, maxw=w * S if w else None)

    def lens(self, pts, r, ribs='v', base=CLR):
        """Head / tail lamp: dark housing, reflector shading, ribs."""
        self.poly('trim', [(x + (0.012 if x > sum(q[0] for q in pts) / len(pts) else -0.012), y + (0.012 if y > sum(q[1] for q in pts) / len(pts) else -0.012)) for x, y in pts], BLK, r); P = self.poly('lamp', pts, base, r)
        m = Image.new('L', self.im['lamp'].size, 0); ImageDraw.Draw(m).polygon(P, fill=255); ov = Image.new('RGBA', self.im['lamp'].size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        x0, x1 = min(p[0] for p in P), max(p[0] for p in P); y0, y1 = min(p[1] for p in P), max(p[1] for p in P)
        if ribs == 'v':
            for i in range(int(x0), int(x1), 5): d.line([i, y0, i, y1], fill=(0, 0, 0, 46), width=2)
        elif ribs == 'g':
            for i in range(int(x0), int(x1), 6): d.line([i, y0, i, y1], fill=(0, 0, 0, 44), width=2)
            for i in range(int(y0), int(y1), 6): d.line([x0, i, x1, i], fill=(0, 0, 0, 44), width=2)
        for i in range(int(y0), int(y1)): d.line([x0, i, x1, i], fill=(0, 0, 0, int(70 * abs((i - y0) / max(1, y1 - y0) - 0.4) ** 1.2)))
        self.im['lamp'].paste(Image.alpha_composite(self.im['lamp'], ov), (0, 0), m)

    def save(self, veh, view):
        for k, im in self.im.items():
            p = os.path.join(OUT, f'{veh}_{view}_{k}.png')
            if im.getbbox() is None or im.getchannel('A').getbbox() is None:
                if os.path.exists(p): os.remove(p)
                continue
            im.save(p)


def veh(fn): REG[fn.__name__] = fn; return fn


def door(v, pts, handle=None, r=0.04, w=0.0065):
    v.ring('trim', pts, GAP, w, r)
    if handle: x, y = handle; v.rect('trim', x - 0.072, y - 0.022, x + 0.072, y + 0.022, BLK, 0.02); v.rect('chrome' if False else 'trim', x - 0.062, y - 0.004, x + 0.062, y + 0.016, (30, 30, 31, 255), 0.01)


def plate(v, x, y, s1='灰域 500', s2='さ 41-70', col=(226, 228, 222, 255), ink=(20, 66, 44, 255)):
    v.rect('mark', x - 0.165, y - 0.0825, x + 0.165, y + 0.0825, col, 0.01); v.ring('trim', [(x - 0.17, y - 0.087), (x + 0.17, y - 0.087), (x + 0.17, y + 0.087), (x - 0.17, y + 0.087)], (90, 90, 88, 255), 0.004, 0.01); v.label('mark', x, y + 0.047, s1, 0.038, ink, 'jp6'); v.label('mark', x, y - 0.024, s2, 0.082, ink, 'jp', 0.30)


# ------------------------------------------------------------------ side views: x = distance to the FRONT on the right-hand side of the car seen from its right (-x side is the driver's side in Japan … both use one drawing, mirrored)
@veh
def sedan():
    """Compact four-door sedan, 4.40 x 1.70 x 1.44 (wheelbase 2.60, front axle z +1.36, rear -1.24)."""
    v = View(-2.3, 4.6, 1.6)                                                                             # x = z (front to the right)
    v.window([(-1.42, 0.945), (-0.76, 0.945), (-0.76, 1.355), (-0.92, 1.355), (-1.16, 1.24)], 0.05, 0.016); v.window([(-0.70, 0.945), (0.08, 0.945), (0.08, 1.37), (-0.70, 1.365)], 0.035, 0.016)
    v.window([(0.16, 0.945), (1.06, 0.945), (0.99, 1.02), (0.56, 1.32), (0.44, 1.37), (0.16, 1.375)], 0.04, 0.016)
    v.rect('trim', 0.075, 0.93, 0.165, 1.385, (17, 17, 18, 255)); v.rect('trim', -0.765, 0.93, -0.695, 1.37, (17, 17, 18, 255)); v.line('trim', [(-1.24, 0.945), (-1.24, 1.205)], RUB, 0.022)
    door(v, [(0.125, 0.235), (1.03, 0.235), (1.13, 0.60), (1.09, 0.925), (0.52, 1.375), (0.125, 1.40)], (0.27, 0.845)); door(v, [(0.105, 0.235), (0.105, 1.40), (-0.78, 1.385), (-0.92, 1.375), (-0.93, 0.92), (-0.93, 0.70), (-0.80, 0.45), (-0.78, 0.235)], (-0.76, 0.845))
    v.line('trim', [(1.13, 0.60), (1.16, 0.90), (1.14, 0.925)], GAP, 0.006); v.line('trim', [(-1.76, 0.41), (-1.80, 0.60), (-2.06, 0.62)], GAP, 0.006); v.line('trim', [(1.78, 0.42), (1.84, 0.56), (2.12, 0.58)], GAP, 0.006); v.line('trim', [(-1.10, 0.215), (1.02, 0.215)], GAP, 0.005)
    v.rect('trim', -0.90, 0.545, 1.00, 0.585, (30, 30, 31, 255), 0.015); v.ring('trim', [(-1.62, 0.76), (-1.44, 0.76), (-1.44, 0.90), (-1.62, 0.90)], GAP, 0.005, 0.03)                                    # side moulding, fuel flap
    v.lens([(1.90, 0.615), (2.12, 0.60), (2.10, 0.71), (1.88, 0.735)], 0.02); v.lens([(1.66, 0.665), (1.74, 0.665), (1.74, 0.700), (1.66, 0.700)], 0.01, base=AMB); v.lens([(-2.13, 0.665), (-1.98, 0.68), (-2.00, 0.845), (-2.13, 0.84)], 0.02, base=RED)
    v.rect('trim', -2.3, 0.14, 2.3, 0.225, (22, 22, 23, 255)); v.save('sedan', 'side')
    f = View(-1.0, 2.0, 1.6)                                                                             # front (x to the viewer's right = the car's left)
    f.poly('glass', [(-0.60, 0.975), (0.60, 0.975), (0.505, 1.365), (-0.505, 1.365)], GL, 0.05); f.ring('trim', [(-0.60, 0.975), (0.60, 0.975), (0.505, 1.365), (-0.505, 1.365)], RUB, 0.03, 0.05)
    for s in (1, -1): f.lens([(s * 0.46, 0.605), (s * 0.79, 0.615), (s * 0.78, 0.725), (s * 0.46, 0.715)], 0.025); f.rect('lamp', min(s * 0.705, s * 0.775), 0.625, max(s * 0.705, s * 0.775), 0.705, AMB, 0.01); f.rect('trim', min(s * 0.50, s * 0.74), 0.27, max(s * 0.50, s * 0.74), 0.345, BLK, 0.03); f.disc('lamp', s * 0.62, 0.307, 0.032, CLR)
    f.rect('trim', -0.43, 0.612, 0.43, 0.712, BLK, 0.02)
    for i in range(5): f.rect('chrome', -0.42, 0.622 + i * 0.018, 0.42, 0.628 + i * 0.018, (120, 122, 124, 255))
    f.rect('trim', -0.44, 0.235, 0.44, 0.335, BLK, 0.03); f.line('trim', [(-0.84, 0.575), (0.84, 0.575)], GAP, 0.007); f.line('trim', [(-0.80, 0.735), (-0.43, 0.728), (0.43, 0.728), (0.80, 0.735)], GAP, 0.007); plate(f, 0, 0.445); f.rect('trim', -0.9, 0.12, 0.9, 0.205, (22, 22, 23, 255)); f.save('sedan', 'front')
    r = View(-1.0, 2.0, 1.6)
    r.poly('glass', [(-0.58, 1.01), (0.58, 1.01), (0.50, 1.33), (-0.50, 1.33)], GL, 0.05); r.ring('trim', [(-0.58, 1.01), (0.58, 1.01), (0.50, 1.33), (-0.50, 1.33)], RUB, 0.03, 0.05)
    for i in range(9): r.line('trim', [(-0.52, 1.045 + i * 0.03), (0.52, 1.045 + i * 0.03)], (60, 36, 24, 130), 0.003)
    for s in (1, -1): r.lens([(s * 0.44, 0.665), (s * 0.79, 0.665), (s * 0.78, 0.84), (s * 0.44, 0.835)], 0.025, 'g', RED); r.rect('lamp', min(s * 0.46, s * 0.60), 0.675, max(s * 0.46, s * 0.60), 0.735, (196, 196, 190, 255), 0.01); r.rect('lamp', min(s * 0.62, s * 0.775), 0.675, max(s * 0.62, s * 0.775), 0.735, AMB, 0.01)
    r.line('trim', [(-0.82, 0.605), (0.82, 0.605)], GAP, 0.007); r.line('trim', [(-0.42, 0.62), (-0.42, 0.86), (-0.60, 0.93)], GAP, 0.006); r.line('trim', [(0.42, 0.62), (0.42, 0.86), (0.60, 0.93)], GAP, 0.006); plate(r, 0, 0.735); r.disc('trim', 0.25, 0.80, 0.014, (120, 120, 120, 255)); r.rect('trim', -0.9, 0.12, 0.9, 0.235, (22, 22, 23, 255)); r.label('chrome', -0.27, 0.80, 'ORION', 0.045, CHR, 'dina'); r.save('sedan', 'rear')
    t = View(-1.0, 2.0, 4.6, -2.3)                                                                       # top (y = z, front up)
    t.poly('glass', [(-0.63, 1.02), (0.63, 1.02), (0.53, 0.40), (-0.53, 0.40)], GL, 0.06); t.ring('trim', [(-0.63, 1.02), (0.63, 1.02), (0.53, 0.40), (-0.53, 0.40)], RUB, 0.03, 0.06); t.poly('glass', [(-0.60, -1.52), (0.60, -1.52), (0.52, -1.06), (-0.52, -1.06)], GL, 0.06); t.ring('trim', [(-0.60, -1.52), (0.60, -1.52), (0.52, -1.06), (-0.52, -1.06)], RUB, 0.03, 0.06)
    t.line('trim', [(-0.70, 1.10), (-0.71, 1.95), (-0.66, 2.10)], GAP, 0.007); t.line('trim', [(0.70, 1.10), (0.71, 1.95), (0.66, 2.10)], GAP, 0.007); t.rect('trim', -0.66, 1.055, 0.66, 1.115, BLK, 0.02); t.line('trim', [(-0.64, -1.60), (-0.66, -2.06)], GAP, 0.007); t.line('trim', [(0.64, -1.60), (0.66, -2.06)], GAP, 0.007); t.line('trim', [(-0.64, -1.60), (0.64, -1.60)], GAP, 0.007)
    for s in (1, -1): t.line('trim', [(s * 0.545, 0.36), (s * 0.545, -1.02)], (22, 22, 23, 255), 0.014)
    t.save('sedan', 'top')


@veh
def van():
    """Cab-over one-box van, 4.80 x 1.70 x 2.00 -> drawn at 5.2 x 2.0 x 2.25 (long, high roof). Front axle z +1.72, rear -1.45."""
    v = View(-2.7, 5.4, 2.4)
    v.window([(1.36, 1.26), (2.13, 1.26), (1.83, 1.86), (1.70, 1.93), (1.36, 1.93)], 0.05, 0.018); v.line('trim', [(1.98, 1.26), (1.76, 1.90)], RUB, 0.022); v.rect('trim', 1.22, 1.24, 1.355, 1.95, (18, 18, 19, 255))
    door(v, [(1.27, 0.42), (2.00, 0.42), (2.05, 0.80), (2.20, 1.10), (2.18, 1.26), (1.84, 1.95), (1.27, 1.97)], (1.42, 1.13)); door(v, [(0.02, 0.42), (1.24, 0.42), (1.24, 1.97), (0.02, 1.97)], (1.06, 1.13)); v.line('trim', [(-1.30, 1.02), (0.02, 1.02)], RUB, 0.022)          # sliding door + its rail
    v.window([(0.12, 1.30), (1.16, 1.30), (1.16, 1.88), (0.12, 1.88)], 0.05, 0.018); v.window([(-1.02, 1.30), (-0.08, 1.30), (-0.08, 1.88), (-1.02, 1.88)], 0.05, 0.018); v.window([(-2.30, 1.30), (-1.12, 1.30), (-1.12, 1.88), (-2.22, 1.88)], 0.05, 0.018)
    v.line('trim', [(-2.36, 0.50), (-2.36, 1.98)], GAP, 0.007); v.line('trim', [(-2.55, 2.04), (2.0, 2.04)], GAP, 0.006); v.ring('trim', [(-0.95, 0.80), (-0.75, 0.80), (-0.75, 0.95), (-0.95, 0.95)], GAP, 0.005, 0.03)
    v.lens([(2.28, 0.80), (2.50, 0.80), (2.50, 0.97), (2.30, 0.97)], 0.02); v.lens([(-2.52, 0.86), (-2.44, 0.86), (-2.44, 1.24), (-2.52, 1.24)], 0.015, base=RED); v.lens([(1.08, 0.72), (1.16, 0.72), (1.16, 0.755), (1.08, 0.755)], 0.01, base=AMB); v.rect('trim', -2.7, 0.28, 2.7, 0.44, (24, 24, 25, 255)); v.save('van', 'side')
    f = View(-1.15, 2.3, 2.4)
    f.poly('glass', [(-0.80, 1.22), (0.80, 1.22), (0.70, 1.90), (-0.70, 1.90)], GL, 0.07); f.ring('trim', [(-0.80, 1.22), (0.80, 1.22), (0.70, 1.90), (-0.70, 1.90)], RUB, 0.04, 0.07); f.rect('trim', -0.82, 1.13, 0.82, 1.20, BLK, 0.02)
    for s in (1, -1): f.lens([(s * 0.60, 0.80), (s * 0.92, 0.80), (s * 0.92, 0.97), (s * 0.58, 0.97)], 0.03); f.rect('lamp', min(s * 0.60, s * 0.92), 0.755, max(s * 0.60, s * 0.92), 0.790, AMB, 0.01); f.rect('trim', min(s * 0.62, s * 0.88), 0.46, max(s * 0.62, s * 0.88), 0.54, BLK, 0.02)
    f.rect('trim', -0.55, 0.805, 0.55, 0.965, BLK, 0.02); [f.rect('chrome', -0.54, 0.82 + i * 0.036, 0.54, 0.829 + i * 0.036, (118, 120, 122, 255)) for i in range(4)]; f.rect('trim', -1.05, 0.40, 1.05, 0.70, (34, 34, 35, 255), 0.03); f.rect('trim', -0.50, 0.44, 0.50, 0.53, BLK, 0.02); plate(f, 0, 0.61, col=(228, 226, 214, 255)); f.line('trim', [(-1.0, 1.04), (1.0, 1.04)], GAP, 0.007); f.save('van', 'front')
    r = View(-1.15, 2.3, 2.4)
    r.window([(-0.78, 1.32), (0.78, 1.32), (0.72, 1.90), (-0.72, 1.90)], 0.06, 0.02); r.ring('trim', [(-0.86, 0.72), (0.86, 0.72), (0.84, 2.04), (-0.84, 2.04)], GAP, 0.008, 0.07)
    for s in (1, -1): r.lens([(s * 0.885, 0.86), (s * 0.985, 0.86), (s * 0.985, 1.24), (s * 0.885, 1.24)], 0.02, 'g', RED); r.rect('lamp', min(s * 0.89, s * 0.98), 1.12, max(s * 0.89, s * 0.98), 1.23, AMB, 0.01); r.rect('lamp', min(s * 0.89, s * 0.98), 0.87, max(s * 0.89, s * 0.98), 0.95, (196, 196, 190, 255), 0.01)
    r.rect('trim', -1.05, 0.40, 1.05, 0.66, (34, 34, 35, 255), 0.03); plate(r, 0, 0.93, col=(228, 226, 214, 255)); r.rect('trim', -0.14, 1.09, 0.14, 1.14, BLK, 0.02); r.save('van', 'rear')
    t = View(-1.15, 2.3, 5.4, -2.7); t.poly('glass', [(-0.82, 2.28), (0.82, 2.28), (0.72, 1.96), (-0.72, 1.96)], GL, 0.05); [t.line('trim', [(s * 0.78, 1.8), (s * 0.78, -2.4)], (26, 26, 27, 255), 0.012) for s in (1, -1)]; [t.line('trim', [(-0.70, z), (0.70, z)], (0, 0, 0, 60), 0.02) for z in (1.2, 0.6, 0.0, -0.6, -1.2, -1.8)]; t.save('van', 'top')


@veh
def kei():
    """Kei truck cab (360 kg class), 1.44 wide: cab from z +0.35 to +1.62, 1.75 high."""
    v = View(-1.8, 3.6, 1.9)
    v.window([(0.48, 1.12), (1.36, 1.12), (1.13, 1.56), (1.02, 1.62), (0.48, 1.62)], 0.05, 0.016); door(v, [(0.40, 0.38), (1.18, 0.38), (1.26, 0.70), (1.42, 0.95), (1.40, 1.10), (1.15, 1.63), (0.40, 1.66)], (0.53, 1.01))
    v.lens([(1.50, 0.70), (1.66, 0.70), (1.66, 0.86), (1.50, 0.86)], 0.02); v.lens([(0.98, 0.66), (1.05, 0.66), (1.05, 0.69), (0.98, 0.69)], 0.01, base=AMB); v.save('kei', 'side')
    f = View(-0.9, 1.8, 1.9); f.poly('glass', [(-0.60, 1.06), (0.60, 1.06), (0.53, 1.58), (-0.53, 1.58)], GL, 0.06); f.ring('trim', [(-0.60, 1.06), (0.60, 1.06), (0.53, 1.58), (-0.53, 1.58)], RUB, 0.035, 0.06)
    for s in (1, -1): f.lens([(s * 0.42, 0.70), (s * 0.66, 0.70), (s * 0.66, 0.86), (s * 0.42, 0.86)], 0.025); f.rect('lamp', min(s * 0.42, s * 0.66), 0.655, max(s * 0.42, s * 0.66), 0.688, AMB, 0.01)
    f.rect('trim', -0.40, 0.72, 0.40, 0.84, BLK, 0.02); f.rect('trim', -0.72, 0.34, 0.72, 0.60, (34, 34, 35, 255), 0.03); f.rect('trim', -0.38, 0.38, 0.38, 0.45, BLK, 0.02); plate(f, 0, 0.525, '灰域 480', 'そ 73-28', (222, 190, 34, 255), (18, 18, 18, 255)); f.line('trim', [(-0.70, 0.93), (0.70, 0.93)], GAP, 0.007); f.save('kei', 'front')
    r = View(-0.9, 1.8, 1.9); r.window([(-0.52, 1.20), (0.52, 1.20), (0.50, 1.56), (-0.50, 1.56)], 0.05, 0.018); r.save('kei', 'rear')


@veh
def pickup():
    """Double-cab free: single-cab 4x4 pickup, 5.2 x 1.9 x 1.70: cab z +0.10 … +1.50, bonnet to +2.6, bed behind."""
    v = View(-2.7, 5.4, 1.9)
    v.window([(0.24, 1.10), (1.30, 1.10), (0.92, 1.60), (0.80, 1.645), (0.24, 1.645)], 0.05, 0.018); v.line('trim', [(1.10, 1.10), (0.83, 1.62)], RUB, 0.02); door(v, [(0.17, 0.46), (1.16, 0.46), (1.30, 0.80), (1.38, 1.06), (0.94, 1.66), (0.17, 1.69)], (0.34, 0.98)); v.line('trim', [(1.38, 1.06), (1.34, 0.44)], GAP, 0.006)
    v.lens([(2.34, 0.84), (2.56, 0.84), (2.54, 0.99), (2.32, 1.00)], 0.02); v.lens([(1.55, 0.90), (1.64, 0.90), (1.64, 0.935), (1.55, 0.935)], 0.01, base=AMB); v.rect('trim', -0.2, 0.40, 1.32, 0.455, (22, 22, 23, 255)); v.save('pickup', 'side')
    f = View(-1.1, 2.2, 1.9); f.poly('glass', [(-0.70, 1.12), (0.70, 1.12), (0.60, 1.60), (-0.60, 1.60)], GL, 0.06); f.ring('trim', [(-0.70, 1.12), (0.70, 1.12), (0.60, 1.60), (-0.60, 1.60)], RUB, 0.035, 0.06)
    for s in (1, -1): f.lens([(s * 0.56, 0.84), (s * 0.86, 0.84), (s * 0.86, 0.99), (s * 0.56, 0.99)], 0.025); f.rect('lamp', min(s * 0.79, s * 0.86), 0.85, max(s * 0.79, s * 0.86), 0.98, AMB, 0.01); f.disc('lamp', s * 0.66, 0.60, 0.055, CLR)
    f.rect('trim', -0.52, 0.80, 0.52, 1.00, BLK, 0.03); [f.rect('chrome', -0.50, 0.82 + i * 0.042, 0.50, 0.830 + i * 0.042, (100, 102, 104, 255)) for i in range(4)]; f.rect('trim', -0.98, 0.46, 0.98, 0.72, (30, 30, 31, 255), 0.03); f.rect('trim', -0.46, 0.50, 0.46, 0.56, BLK, 0.02); plate(f, 0, 0.635); f.save('pickup', 'front')
    r = View(-1.1, 2.2, 1.9); r.window([(-0.56, 1.18), (0.56, 1.18), (0.54, 1.58), (-0.54, 1.58)], 0.05, 0.018); r.save('pickup', 'rear')


@veh
def bus():
    """Route bus, 10.98 x 2.49 x 3.0: axles z +3.6 / -3.6 … destination boards, folding doors on the left side (+x)."""
    for fl in (False, True): _busside(fl)
    _busrest()


def _busside(fl):
    v = View(-5.6, 11.2, 3.1, flip=fl)
    xs = [-5.10, -4.02, -2.94, -1.86, -0.78, 0.30, 1.38, 2.46]
    for a in xs: v.window([(a, 1.52), (a + 1.00, 1.52), (a + 1.00, 2.38), (a, 2.38)], 0.06, 0.02); v.line('trim', [(a + 0.02, 2.10), (a + 0.98, 2.10)], (30, 31, 32, 255), 0.02)
    v.window([(3.56, 1.40), (4.36, 1.40), (4.36, 2.38), (3.56, 2.38)], 0.06, 0.02); v.poly('mark', [(-5.6, 0.86), (5.6, 0.86), (5.6, 1.06), (-5.6, 1.06)], (46, 96, 70, 255)); v.poly('mark', [(-5.6, 1.10), (5.6, 1.10), (5.6, 1.15), (-5.6, 1.15)], (196, 150, 46, 255)); v.label('mark', -3.2, 1.31, '灰域交通', 0.20, (46, 96, 70, 255)); v.label('mark', 1.6, 1.31, 'HAIIKI KOTSU', 0.16, (46, 96, 70, 255), 'dina')
    for x in (-5.0, -2.7, -1.6, -0.5, 0.6, 1.7, 2.6): v.line('trim', [(x, 0.44), (x, 0.84)], GAP, 0.007)
    v.line('trim', [(-5.5, 0.84), (5.4, 0.84)], GAP, 0.006); v.line('trim', [(-5.4, 2.52), (5.3, 2.52)], GAP, 0.006); [v.rect('trim', -4.9 + i * 0.05, 0.52, -4.875 + i * 0.05, 0.78, BLK) for i in range(16)]
    if not fl: v.save('bus', 'side'); return
    w = v                                                                            # left side with two door sets: drawn over the plain one
    for a in (4.36, -0.80):
        w.rect('trim', a - 0.02, 0.36, a + 1.06, 2.46, (20, 20, 21, 255), 0.03)
        for b in (0.0, 0.52): w.window([(a + b + 0.05, 0.62), (a + b + 0.47, 0.62), (a + b + 0.47, 2.36), (a + b + 0.05, 2.36)], 0.03, 0.012)
    v.save('bus', 'sidel')


def _busrest():
    f = View(-1.4, 2.8, 3.1); f.poly('glass', [(-1.12, 1.22), (1.12, 1.22), (1.08, 2.36), (-1.08, 2.36)], GL, 0.10); f.ring('trim', [(-1.12, 1.22), (1.12, 1.22), (1.08, 2.36), (-1.08, 2.36)], RUB, 0.045, 0.10); f.line('trim', [(0, 1.22), (0, 2.36)], RUB, 0.03); f.rect('glass', -0.86, 2.47, 0.86, 2.80, (12, 12, 13, 255), 0.03); f.label('mark', 0.18, 2.635, '霧ヶ崎駅前', 0.20, (222, 140, 40, 255), 'jp', 1.1); f.label('mark', -0.64, 2.635, '17', 0.24, (222, 140, 40, 255), 'dina')
    for s in (1, -1): f.lens([(s * 0.72, 0.70), (s * 1.06, 0.70), (s * 1.06, 0.88), (s * 0.72, 0.88)], 0.03); f.rect('lamp', min(s * 1.08, s * 1.15), 0.70, max(s * 1.08, s * 1.15), 0.88, AMB, 0.01)
    f.rect('trim', -1.2, 0.36, 1.2, 0.60, (36, 36, 37, 255), 0.04); f.poly('mark', [(-1.4, 0.90), (1.4, 0.90), (1.4, 1.08), (-1.4, 1.08)], (46, 96, 70, 255)); plate(f, 0, 0.48, '灰域 200', 'か 10-93', (226, 228, 222, 255), (20, 66, 44, 255)); f.save('bus', 'front')
    r = View(-1.4, 2.8, 3.1); r.window([(-0.95, 1.75), (0.95, 1.75), (0.92, 2.36), (-0.92, 2.36)], 0.08, 0.025); r.rect('glass', -0.60, 2.47, 0.60, 2.74, (12, 12, 13, 255), 0.03); r.label('mark', 0, 2.605, '17 霧ヶ崎駅前', 0.15, (222, 140, 40, 255), 'jp', 1.1); r.ring('trim', [(-0.90, 0.66), (0.90, 0.66), (0.90, 1.62), (-0.90, 1.62)], GAP, 0.009, 0.05); [r.rect('trim', -0.8, 0.74 + i * 0.05, 0.8, 0.765 + i * 0.05, BLK) for i in range(9)]
    for s in (1, -1):
        for k, c in enumerate((RED, AMB, (196, 196, 190, 255))): r.lens([(s * 0.98, 0.72 + k * 0.17), (s * 1.12, 0.72 + k * 0.17), (s * 1.12, 0.86 + k * 0.17), (s * 0.98, 0.86 + k * 0.17)], 0.03, 'g', c)
    r.rect('trim', -1.2, 0.36, 1.2, 0.60, (36, 36, 37, 255), 0.04); plate(r, 0, 0.48, '灰域 200', 'か 10-93'); r.save('bus', 'rear')


@veh
def cab():
    """Cab-over truck cab (4-10 t), 2.3 wide, z 0 … 1.85 (front at +1.85), 0.7 … 2.65 high: used by the box truck, the tanker and the tractor."""
    v = View(-0.1, 2.2, 2.9)
    v.window([(0.42, 1.68), (1.40, 1.68), (1.22, 2.36), (1.12, 2.42), (0.42, 2.42)], 0.05, 0.02); v.line('trim', [(1.24, 1.68), (1.12, 2.38)], RUB, 0.022); door(v, [(0.32, 0.92), (1.42, 0.92), (1.52, 1.20), (1.50, 1.64), (1.26, 2.46), (0.32, 2.50)], (0.50, 1.52)); v.rect('trim', 0.36, 0.70, 1.40, 0.90, (28, 28, 29, 255), 0.02); v.rect('trim', 0.52, 0.76, 1.26, 0.80, BLK); v.lens([(1.58, 1.30), (1.66, 1.30), (1.66, 1.42), (1.58, 1.42)], 0.01, base=AMB); v.save('cab', 'side')
    f = View(-1.3, 2.6, 2.9); f.poly('glass', [(-1.00, 1.60), (1.00, 1.60), (0.93, 2.36), (-0.93, 2.36)], GL, 0.08); f.ring('trim', [(-1.00, 1.60), (1.00, 1.60), (0.93, 2.36), (-0.93, 2.36)], RUB, 0.045, 0.08); f.rect('trim', -1.02, 1.46, 1.02, 1.56, BLK, 0.02)
    for s in (1, -1): f.lens([(s * 0.70, 0.78), (s * 1.04, 0.78), (s * 1.04, 0.95), (s * 0.70, 0.95)], 0.03); f.lens([(s * 1.02, 1.22), (s * 1.10, 1.22), (s * 1.10, 1.42), (s * 1.02, 1.42)], 0.015, base=AMB)
    f.rect('trim', -0.80, 1.06, 0.80, 1.36, BLK, 0.03); [f.rect('chrome', -0.78, 1.09 + i * 0.06, 0.78, 1.105 + i * 0.06, (110, 112, 114, 255)) for i in range(5)]; f.rect('trim', -0.62, 0.72, 0.62, 0.92, (30, 30, 31, 255), 0.02); plate(f, 0, 0.82, '灰域 100', 'い 38-06', (30, 92, 58, 255), (226, 226, 220, 255)); f.line('trim', [(-1.12, 1.00), (1.12, 1.00)], GAP, 0.008); [f.disc('lamp', s * x, 2.52, 0.03, AMB) for s in (1, -1) for x in (0.3, 0.62)]; f.save('cab', 'front')
    r = View(-1.3, 2.6, 2.9); r.window([(-0.55, 1.82), (0.55, 1.82), (0.55, 2.30), (-0.55, 2.30)], 0.06, 0.02); r.save('cab', 'rear')


@veh
def milcab():
    """Bonneted-over military cab (3.5 t class), flat panels: z 0 … 2.9."""
    for fl in (False, True): _milside(fl)
    _milfront()


def _milside(fl):
    v = View(-0.1, 3.2, 3.0, flip=fl)
    v.window([(0.22, 1.92), (1.38, 1.92), (1.30, 2.66), (0.22, 2.66)], 0.03, 0.02); v.line('trim', [(0.98, 1.92), (0.98, 2.66)], RUB, 0.025); door(v, [(0.14, 1.00), (1.36, 1.00), (1.52, 1.40), (1.48, 1.88), (1.36, 2.74), (0.14, 2.76)], (0.32, 1.74)); [v.line('trim', [(1.75, 1.30 + i * 0.045), (2.35, 1.30 + i * 0.045)], BLK, 0.02) for i in range(5)]
    v.label('mark', 0.74, 1.50, '灰域防衛隊', 0.13, (206, 196, 140, 255), 'jp'); v.label('mark', 0.74, 1.33, '07-1186', 0.12, (206, 196, 140, 255), 'dina'); v.save('milcab', 'sidel' if fl else 'side')


def _milfront():
    f = View(-1.35, 2.7, 3.0)
    for s in (1, -1): f.window([(s * 0.06, 1.96), (s * 1.02, 1.96), (s * 1.00, 2.62), (s * 0.06, 2.62)], 0.05, 0.025); f.lens([(s * 0.86, 1.16), (s * 1.06, 1.16), (s * 1.06, 1.36), (s * 0.86, 1.36)], 0.09); f.lens([(s * 0.86, 1.42), (s * 1.02, 1.42), (s * 1.02, 1.50), (s * 0.86, 1.50)], 0.02, base=AMB)
    f.rect('trim', -0.60, 1.08, 0.60, 1.62, BLK, 0.03); [f.rect('mark', -0.56 + i * 0.125, 1.10, -0.50 + i * 0.125, 1.60, (70, 78, 50, 255)) for i in range(10)]; f.label('mark', 0.0, 0.86, '07-1186', 0.10, (206, 196, 140, 255), 'dina'); f.save('milcab', 'front')


if __name__ == '__main__':
    for n in (sys.argv[1:] or REG): REG[n](); print('blueprint', n)
