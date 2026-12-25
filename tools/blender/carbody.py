"""Lofted vehicle bodies: a few key curves -> a closed shell with rounded nose and tail, wheel arches cut out, blueprints (blueprints.py) projected on.
Used by props_cars.py / props_trucks.py. Frame: x = left of the car, y up, z = front."""
from proplib import *

BP = os.path.join(CACHE, 'bp')
X, Yv, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NZ = (-1, 0, 0), (0, 0, -1)
CLASSES = (('trim', dict(rough=0.62, metal=0.0, relief=-0.0016, shield=0.6)), ('glass', dict(rough=0.05, metal=0.0, relief=-0.004, shield=1.0)), ('mark', dict(rough=0.45, metal=0.0, shield=0.4, worn=0.12)), ('chrome', dict(rough=0.22, metal=1.0, shield=0.6)), ('lamp', dict(rough=0.10, metal=0.0, relief=-0.003, shield=1.0)))


def blue(veh, view, at, n, w, h, up=(0, 1, 0), depth=0.5, ncos=0.55, mir=False, worn=0.0):
    """Decal list for one projected view (all surface classes that exist)."""
    out = []
    for k, o in CLASSES:
        p = os.path.join(BP, f'{veh}_{view}_{k}.png')
        if os.path.exists(p): out.append(dict(img=p, at=at, n=n, up=up, w=w, h=h, a=1.0, depth=depth, ncos=ncos, mir=mir, worn=o.get('worn', worn), **{q: v for q, v in o.items() if q != 'worn'}))
    return out


class Loft:
    """Y: centre-line silhouette [(z, y)] · belt: height of the shoulder [(z, y)] · hw: greatest half width (number or [(z, hw)]) ·
    sill, ymid, bulge: side section x(y) = hw - bulge (y - ymid)^2 · tumble: how much the side glass leans in per metre of height ·
    cw: windscreen curvature [(z, metres the centre runs ahead of the sides)] · cap0 / cap1: length of the rounded tail / nose, n0 / n1 their squareness ·
    tail / nose: relief of the end faces [(y, dz)]"""
    def __init__(self, z0, z1, Y, belt, hw, sill=0.22, ymid=0.55, bulge=0.4, tumble=0.42, cw=((0, 0),), crown=0.05, cap0=0.4, cap1=0.4, n0=3.2, n1=3.0, tail=((0, 0),), nose=((0, 0),), rail=0.05, inset=0.022, stations=()):
        self.__dict__.update({k: v for k, v in locals().items() if k != 'self'})
        self.hwf = (lambda z: curve(hw, z)) if isinstance(hw, (list, tuple)) else (lambda z: hw)

    def section(self, z, nl=9, ng=7, nr=9):
        """Half section at z: [(x, y, dz)] from the bottom centre line over the sill, side, shoulder and glass to the roof centre."""
        Yc = lambda q: curve(self.Y, min(max(q, self.z0), self.z1)); hw = self.hwf(z); yb = curve(self.belt, z); top = Yc(z); c = curve(self.cw, z)
        sx = lambda y: hw - self.bulge * (y - self.ymid) ** 2 * (1 if y > self.ymid else 1.25)
        yr = max(yb + 0.004, Yc(z + c) - self.crown - self.rail); xb = sx(yb) - self.inset; g = yr - yb; xr = max(0.10, xb - self.tumble * max(0, g)); out = [(0.0, self.sill, 0), (hw * 0.55, self.sill, 0), (sx(self.sill) - 0.03, self.sill, 0)]
        for i in range(nl): y = lerp(self.sill + 0.02, yb - 0.018, i / (nl - 1)); out.append((sx(y), y, 0))
        out += [(sx(yb) - 0.006, yb - 0.004, 0), (xb, yb + min(0.003, g), 0)]
        for i in range(1, ng + 1):                                      # glass, slightly barrelled
            t = i / ng; out.append((lerp(xb, xr, t) + 0.018 * math.sin(PI * t) * min(1, g / 0.3), lerp(yb + min(0.003, g), yr, t), 0))
        for i in range(1, nr + 1):                                      # rail -> roof / bonnet / screen
            t = i / nr; a = t * PI / 2; k = math.cos(a) ** 0.85; x = xr * k; r = x / xr; out.append((x, min(top, Yc(z + c * r * r)) - self.crown * r ** 2.6 - self.rail * r ** 9, 0))
        out[-1] = (0.0, top, 0)
        return out

    def stationlist(self):
        ks = sorted({round(z, 3) for z, _ in self.Y} | {round(z, 3) for z, _ in self.belt} | {round(z, 3) for z in self.stations}); a, b = self.z0 + self.cap0, self.z1 - self.cap1; S = [a, b]
        for u, v in zip(ks, ks[1:]):
            n = max(1, round((v - u) / 0.14)); S += [lerp(u, v, i / n) for i in range(n + 1)]
        S = sorted({round(s, 3) for s in S if a <= s <= b}); S = [s for i, s in enumerate(S) if i == 0 or s - S[i - 1] > 0.035 or s == b]
        return S

    def mesh(self, P, material, part=None, open_=False, half=False):
        """Closed shell (both halves). open_ = leave the bottom off (burnt shells get a thickness instead)."""
        rows = [];
        for th in [90, 80, 68, 55, 42, 30, 18, 8]:                       # tail cap: the section slides inwards while the skin turns round the corner
            c, s = math.cos(RAD(th)), math.sin(RAD(th)); k = c ** (2 / self.n0) if th < 90 else 0.0; q = s ** (2 / self.n0); z = self.z0 + self.cap0 * (1 - q); rows.append([(x * k, y, z - curve(self.tail, y) * q ** 3) for x, y, _ in self.section(max(self.z0, z))])
        for z in self.stationlist(): rows.append([(x, y, z) for x, y, _ in self.section(z)])
        for th in [8, 18, 30, 42, 55, 68, 80, 90]:
            c, s = math.cos(RAD(th)), math.sin(RAD(th)); k = c ** (2 / self.n1) if th < 90 else 0.0; q = s ** (2 / self.n1); z = self.z1 - self.cap1 * (1 - q); rows.append([(x * k, y, z + curve(self.nose, y) * q ** 3) for x, y, _ in self.section(min(self.z1, z))])
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); n = len(rows[0]); st = 2 if open_ else 0
        for sx in ((1,) if half else (1, -1)):
            V = [[bm.verts.new((sx * p[0], p[1], p[2])) for p in r] for r in rows]
            for i in range(len(rows) - 1):
                for j in range(st, n - 1):
                    q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]]; q = q if sx > 0 else q[::-1]
                    try: f = bm.faces.new(q)
                    except ValueError: continue
                    for l in f.loops: l[lay].uv = (l.vert.co.z, l.vert.co.y + abs(l.vert.co.x))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
        return P._finish(bm, material, 0, 1, 38, part)

    def side_x(self, y, z): return self.hwf(z) - self.bulge * (y - self.ymid) ** 2 * (1 if y > self.ymid else 1.25)


def halve(ob):
    """Keep x >= 0 (the finished model mirrors it)."""
    bm = bmesh.new(); bm.from_mesh(ob.data); g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); bm.to_mesh(ob.data); bm.free(); mark_sharp(ob.data, 38); return ob


def wheel(P, r, w, part='wheel', rim='steel', dirty=0.7, burnt=False):
    """Wheel with its axis along x, outer face +x, hub at the origin."""
    old = P.cur; P.cur = part; ri = r * 0.655
    rub = mat('car_rub', None, base=(0.016, 0.016, 0.017), rough=0.88, bump=0.0004, bumpsc=160, grime=0.7, ground=0.0, noisec=0.25, wear=0.5, wearc=(0.045, 0.043, 0.040), wearm=0, wearr=0.95); st = mat('car_rim', None, base=(0.33, 0.33, 0.33), metal=0.55, rough=0.42, wear=0.6, wearc=(0.12, 0.07, 0.045), wearm=0.2, wearr=0.85, rust=0.36, rustsc=16, grime=0.85, aod=0.05)
    if burnt: rub = mat('car_ashrim', None, base=(0.115, 0.088, 0.070), rough=0.95, rust=0.7, rustsc=14, grime=0.5, bump=0.003, bumpsc=60); st = rub
    if not burnt:
        P.lathe([(ri - 0.006, -w * 0.40), (ri + 0.012, -w * 0.47), (r * 0.86, -w * 0.50), (r * 0.955, -w * 0.44), (r, -w * 0.32), (r, w * 0.32), (r * 0.955, w * 0.44), (r * 0.86, w * 0.50), (ri + 0.012, w * 0.47), (ri - 0.006, w * 0.40)], (0, 0, 0), 'x', rub, seg=32, sharp=40, cap=False)
        for i in range(4): x = (-0.24 + i * 0.16) * w; P.lathe([(r + 0.0005, x - 0.0045), (r + 0.0005, x + 0.0045)], (0, 0, 0), 'x', mat('car_groove', None, base=(0.006, 0.006, 0.006), rough=0.95), seg=32, cap=False)
    P.lathe([(ri + 0.004, -w * 0.42), (ri + 0.004, -w * 0.30), (ri - 0.030, -w * 0.22), (ri - 0.030, w * 0.14), (ri - 0.006, w * 0.30), (ri + 0.006, w * 0.36), (ri + 0.008, w * 0.44), (ri - 0.004, w * 0.445), (ri - 0.022, w * 0.30), (ri * 0.80, w * 0.16), (ri * 0.62, w * 0.25), (ri * 0.42, w * 0.25), (ri * 0.36, w * 0.17), (ri * 0.30, w * 0.17), (ri * 0.28, w * 0.34), (ri * 0.16, w * 0.38), (0, w * 0.38)], (0, 0, 0), 'x', st, seg=32, sharp=32, cap=False)
    for i in range(12): a = i * PI / 6; y, z = ri * 0.71 * math.cos(a), ri * 0.71 * math.sin(a); P.cyl((w * 0.10, y, z), (w * 0.245, y, z), r * 0.040, mat('car_hole', None, base=(0.008, 0.008, 0.008), rough=0.9), seg=8)
    for i in range(5): a = i * 2 * PI / 5; y, z = ri * 0.36 * math.cos(a), ri * 0.36 * math.sin(a); P.lathe([(0.011, 0), (0.011, 0.016), (0.006, 0.020), (0, 0.020)], (w * 0.17, y, z), 'x', st, seg=6)
    P.cyl((-w * 0.30, 0, 0), (w * 0.10, 0, 0), ri * 0.80, mat('car_drum', None, base=(0.05, 0.035, 0.028), rough=0.9, rust=0.7, rustsc=9), seg=16); P.cur = old


# ------------------------------------------------------------------ burnt-out shells: open windows, seat frames, no tyres
def burnt(name='bn_skin', base=(0.150, 0.092, 0.060), decals=()):
    ash = dict(rough=0.93, rvar=0.12, wear=0.35, wearc=(0.24, 0.225, 0.205), wearm=0.0, wearr=0.95, edge=0.008, grime=0.75, grimec=(0.018, 0.016, 0.015), aod=0.28, rust=0.95, rustsc=2.2, streak=0.45, streakc=(0.025, 0.018, 0.014), ground=0.35, groundh=0.3, bump=0.0022, bumpsc=46, noisec=0.35, dent=0.012)
    return mat(name, 'rusty_metal_02', 0.9, base=base, keep=0.8, nstr=1.2, decals=decals, **ash), mat('bn_in', None, base=(0.060, 0.046, 0.038), rough=0.97, grime=0.7, aod=0.4, rust=0.55, rustsc=5, bump=0.003, bumpsc=30), mat('bn_wire', None, base=(0.10, 0.065, 0.045), metal=0.3, rough=0.9, rust=0.7, rustsc=12)


def shell(L, P, skin, inn, holes, cuts, r, hw, wz):
    """Outer skin 9 mm thick with the glass gone: holes = side window polygons (z, y); cuts = extra cutters."""
    b = L.mesh(P, skin, open_=True); md = b.modifiers.new('s', 'SOLIDIFY'); md.thickness = 0.010; md.offset = -1; md.use_rim = True; apply_mods(b)
    bm = bmesh.new(); bm.from_mesh(b.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); vol = bm.calc_volume(signed=True)          # the boolean needs a closed shell that faces outwards
    if vol < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    open_e = sum(1 for e in bm.edges if len(e.link_faces) != 2); print('shell volume', round(vol, 4), 'open edges', open_e, flush=True); bm.to_mesh(b.data); bm.free()
    cs = [P.prism(h, 'x', -1.3, 1.3, inn, bev=0, part='') for h in holes] + cuts
    for z in wz: cs += [P.lathe([(0, 0), (r, 0), (r, 0.5), (0, 0.5)], (sx * hw - (0.27 if sx > 0 else 0.23), r * 0.86, z), 'x', inn, seg=24, part='') for sx in (1, -1)]
    area = lambda o: sum(f.area for f in o.data.polygons)
    for i, c in enumerate(cs):                                          # one at a time; a solver that eats the shell is undone and the next one tried
        a0 = area(b); keep = b.data.copy(); ok = False
        for sv in ('MANIFOLD', 'EXACT', 'FLOAT'):
            try: k = c.copy(); k.data = c.data.copy(); bpy.context.scene.collection.objects.link(k); P.cut(b, k, solver=sv)
            except Exception as e: print('cut', i, sv, e, flush=True); continue
            if area(b) > a0 * 0.78 and len(b.data.polygons) > 200: ok = True; break
            b.data = keep.copy()
        if not ok: b.data = keep.copy(); print('cut', i, 'skipped', flush=True)
        bpy.data.objects.remove(c, do_unlink=True)
    b['bev'] = 0.0; print('shell faces', len(b.data.polygons), 'area', round(area(b), 1), flush=True); return b


def seat(P, m, x, y, z, w=0.46, back=0.62, rot=0.25):
    """Seat frame with its springs, upholstery burnt away."""
    P.tube([(x - w / 2, y + 0.22, z + 0.24), (x + w / 2, y + 0.22, z + 0.24), (x + w / 2, y + 0.18, z - 0.24), (x - w / 2, y + 0.18, z - 0.24)], 0.013, m, seg=6, bend=0.05, closed=True); b = lambda t, dx: (x + dx, y + 0.18 + back * t * math.cos(rot), z - 0.24 - back * t * math.sin(rot))
    P.tube([b(0, -w / 2), b(0.9, -w * 0.44), b(1, -w * 0.30), b(1, w * 0.30), b(0.9, w * 0.44), b(0, w / 2)], 0.013, m, seg=6, bend=0.06)
    for i in range(5): t = 0.12 + i * 0.18; P.tube([b(t, -w * 0.45), (x, b(t, 0)[1] - 0.012, b(t, 0)[2] - 0.02), b(t, w * 0.45)], 0.004, m, seg=4)
    for i in range(5): q = -0.2 + i * 0.1; P.tube([(x - w / 2, y + 0.20, z + q), (x, y + 0.175, z + q), (x + w / 2, y + 0.20, z + q)], 0.004, m, seg=4)
    for sx in (-1, 1): P.box(x + sx * w * 0.42 - 0.012, y, z - 0.22, x + sx * w * 0.42 + 0.012, y + 0.19, z + 0.22, m, bev=0.003, seg=1)


def wheel_col(P, m, x, y, z):
    c = (x, y, z); P.tube([(x + 0.18 * math.cos(a), y + 0.18 * math.sin(a) * 0.80, z - 0.18 * math.sin(a) * 0.60) for a in [i * PI / 8 for i in range(16)]], 0.009, m, seg=5, closed=True); P.tube([(x - 0.17, y, z), (x + 0.17, y, z)], 0.008, m, seg=4); P.tube([(x, y, z), (x, y - 0.28, z + 0.42)], 0.018, m, seg=6)
