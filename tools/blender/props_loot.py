"""Lootable containers (漁り場所9種) -> public/models/props/loot.glb
    blender -b --factory-startup --python tools/blender/props_loot.py -- [preview] [name…|all]     (see Pack.run)
Sizes, origins, fronts (+z) and hinge points match SIZE / model() in src/loot.js; every moving part is its own node
(<name>.<part>, node origin = hinge)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('loot', size=2048)
F, B, L, Rr = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0)


# What can be searched shows it from afar the same way on every container: the salvage crews' yellow tag on a wire, two strips of reflective tape.
def marks(P, w, z, ytag, ytape, part='body', xt=None, th=0.15):
    tag = mat('lt_tag', None, base=(0.78, 0.43, 0.015), rough=0.6, noisec=0.12, grime=0.22, wear=0.2, wearc=(0.62, 0.52, 0.30), wearm=0); tape = mat('lt_tape', None, base=(0.80, 0.80, 0.74), rough=0.28, noisec=0.06, grime=0.25, wear=0.35, wearc=(0.35, 0.33, 0.28), wearm=0); red = mat('lt_red', None, base=(0.52, 0.035, 0.018), rough=0.32, grime=0.25); ink = mat('lt_ink', None, base=(0.03, 0.028, 0.025), rough=0.7); wire = mat('lt_wire', None, base=(0.30, 0.29, 0.27), metal=0.8, rough=0.4)
    x = xt if xt is not None else w * 0.27
    P.box(x - 0.040, ytag - 0.115, z + 0.004, x + 0.040, ytag - 0.020, z + 0.0065, tag, bev=0.001, seg=1, part=part)
    for i, l in enumerate((0.052, 0.040, 0.048)): P.box(x - 0.030, ytag - 0.060 - i * 0.017, z + 0.0064, x - 0.030 + l, ytag - 0.053 - i * 0.017, z + 0.0070, ink, bev=0, part=part)
    P.tube([(x, ytag + 0.004, z + 0.001), (x - 0.006, ytag - 0.010, z + 0.010), (x, ytag - 0.030, z + 0.0068)], 0.0014, wire, seg=5, part=part)
    for sx in (-1, 1):
        for i in range(3): P.box(sx * (w / 2 - 0.030) - 0.020, ytape + i * th / 3, z + 0.0006, sx * (w / 2 - 0.030) + 0.020, ytape + (i + 1) * th / 3, z + 0.0020, tape if i != 1 else red, bev=0, part=part)


# ------------------------------------------------------------------ 木箱: plank shipping crate, battens, steel corner angles
def crate():
    P = K.prop('crate', tile=640, lods=(0.4, 0.12), seed=3); w, h, d = 0.90, 0.62, 0.62; lt = 0.06
    wood = [mat(f'crate_w{i}', 'rough_wood' if i == 2 else 'old_planks_02' if i == 1 else 'wood_planks_grey', 0.9, base=c, keep=0.72, rough=0.82, nstr=1.0, grime=0.42, ground=0.3, groundh=0.16, streak=0.08, wear=0.5, wearc=(0.50, 0.36, 0.22), wearm=0, wearr=0.8, edge=0.005,
                decals=[dict(img=decal('crate_stencil'), at=(-0.165, 0.452, d / 2 - 0.02), n=F, w=0.42, h=0.121, a=0.86, worn=0.5), dict(img=decal('this_side_up'), at=(0.0, 0.33, -d / 2), n=B, w=0.2, h=0.2, a=0.8),
                        dict(img=decal('fragile'), at=(w / 2, 0.33, 0), n=Rr, w=0.30, h=0.143, a=0.85), dict(img=decal('this_side_up'), at=(-w / 2, 0.33, 0.02), n=L, w=0.2, h=0.2, a=0.8)])
            for i, c in enumerate(((0.335, 0.215, 0.115), (0.300, 0.195, 0.108), (0.375, 0.245, 0.135)))]
    inner = mat('crate_in', 'raw_plank_wall', 0.9, base=(0.16, 0.105, 0.06), rough=0.9, grime=0.8, aod=0.3)
    steel = mat('crate_st', None, base=(0.11, 0.105, 0.10), metal=0.75, rough=0.5, rust=0.62, rustsc=9, wear=0.5, grime=0.5)
    nail = mat('crate_nail', None, base=(0.16, 0.13, 0.11), metal=0.6, rough=0.6, rust=0.5, grime=0.3)
    R = P.R; y0 = 0.055; bh = h - lt - y0; n = 4; ph = bh / n; t = 0.018
    for sz in (1, -1):                                                 # long sides: horizontal planks behind three battens
        for i in range(n):
            j = R.uniform(-0.002, 0.002); P.box(-w / 2 + 0.022, y0 + i * ph + 0.0025, sz * (d / 2 - 0.022 - t) + j, w / 2 - 0.022, y0 + (i + 1) * ph - 0.0025, sz * (d / 2 - 0.022) + j, wood[(i * 2 + (sz > 0)) % 3], bev=0.003, grain='x')
        for x in (-w / 2 + 0.05, w / 2 - 0.05):
            P.box(x - 0.045, y0, sz * (d / 2 - 0.022), x + 0.045, h - lt, sz * d / 2, wood[1 if x < 0 else 2], bev=0.004, grain='y')
            for i in range(n):
                for q in (0.028, -0.028): P.cyl((x + q * 0.8, y0 + (i + 0.5) * ph + q * 0.6, sz * (d / 2 - 0.001)), (x + q * 0.8, y0 + (i + 0.5) * ph + q * 0.6, sz * (d / 2 + 0.0018)), 0.0045, nail, seg=6)
        a = (-w / 2 + 0.05, y0 - 0.01); b = (w / 2 - 0.05, h - lt + 0.01)   # diagonal brace
        L_ = math.dist(a, b); ang = math.atan2(b[1] - a[1], b[0] - a[0]); br = P.box(-L_ / 2 - 0.03, -0.036, -0.011, L_ / 2 + 0.03, 0.036, 0.011, wood[0], bev=0, grain='x')
        P.xform(br, rot=(0, 0, ang * sz)); P.xform(br, loc=(0, (a[1] + b[1]) / 2, sz * (d / 2 - 0.0115)))
        P.cut(br, *[P.box(q * (w / 2 - 0.096), 0, -1, q * 1.0, 1, 1, wood[0], bev=0, part='') for q in (1, -1)], P.box(-1, h - lt - 0.004, -1, 1, 1, 1, wood[0], bev=0, part=''), P.box(-1, -0.2, -1, 1, y0 + 0.004, 1, wood[0], bev=0, part='')); br['bev'] = 0.004
    for sx in (1, -1):                                                 # short sides
        for i in range(n):
            j = R.uniform(-0.002, 0.002); P.box(sx * (w / 2 - 0.022 - t) + j, y0 + i * ph + 0.0025, -d / 2 + 0.03, sx * (w / 2 - 0.022) + j, y0 + (i + 1) * ph - 0.0025, d / 2 - 0.03, wood[(i + (sx > 0) + 1) % 3], bev=0.003, grain='z')
        for z in (-d / 2 + 0.045, d / 2 - 0.045): P.box(sx * (w / 2 - 0.022), y0, z - 0.04, sx * w / 2, h - lt, z + 0.04, wood[(sx > 0) + (z > 0)], bev=0.004, grain='y')
        P.box(sx * (w / 2 - 0.022), h - lt - 0.12, -0.17, sx * (w / 2 + 0.006), h - lt - 0.065, 0.17, wood[1], bev=0.006, grain='z')     # hand batten
    P.box(-w / 2 + 0.03, y0 - 0.012, -d / 2 + 0.03, w / 2 - 0.03, y0 + 0.012, d / 2 - 0.03, inner, bev=0)
    P.box(-w / 2 + 0.041, y0 + 0.012, -d / 2 + 0.041, w / 2 - 0.041, y0 + 0.10, d / 2 - 0.041, mat('crate_straw', 'dry' if False else 'hessian_230', 0.3, base=(0.33, 0.25, 0.13), rough=0.95, nstr=2.0, bump=0.012, bumpsc=38, grime=0.7, aod=0.3), bev=0.02)
    for z in (-d / 2 + 0.07, 0, d / 2 - 0.07): P.box(-w / 2 + 0.01, 0, z - 0.045, w / 2 - 0.01, y0 - 0.012, z + 0.045, wood[2], bev=0.004, grain='x')         # skids
    for sx in (1, -1):                                                 # steel angles on the corners
        for sz in (1, -1):
            for ya, yb in ((y0 + 0.0, y0 + 0.09), (h - lt - 0.09, h - lt)):
                P.box(sx * (w / 2 - 0.045), ya, sz * (d / 2 + 0.0018), sx * (w / 2 + 0.0018), yb, sz * (d / 2 - 0.001), steel, bev=0.0008, seg=1); P.box(sx * (w / 2 + 0.0018), ya, sz * (d / 2 - 0.045), sx * (w / 2 - 0.001), yb, sz * (d / 2 + 0.0018), steel, bev=0.0008, seg=1)
    card = mat('crate_card', None, base=(0.30, 0.205, 0.115), rough=0.9, noisec=0.18, grime=0.6); cin = mat('crate_cin', None, base=(0.13, 0.085, 0.05), rough=0.95, grime=0.7); pw_ = mat('crate_wrap', None, base=(0.50, 0.47, 0.39), rough=0.85, noisec=0.2, grime=0.5)
    bx_ = P.box(-0.15, -0.09, -0.10, 0.15, 0.09, 0.10, card, bev=0.002); P.cut(bx_, P.box(-0.145, -0.085, -0.095, 0.145, 0.085, 0.2, cin, bev=0, part='')); P.xform(bx_, rot=(-0.35, 0.5, 0.06)); P.xform(bx_, loc=(-0.20, y0 + 0.20, -0.06))
    for q in range(7): o_ = P.box(-0.07, -0.001, -0.05, 0.07 - 0.02 * (q % 3), 0.001, 0.05, pw_ if q % 3 else card, bev=0); P.xform(o_, rot=(R.uniform(-0.6, 0.6), R.uniform(0, 3), R.uniform(-0.6, 0.6))); P.xform(o_, loc=(R.uniform(0.0, 0.32), y0 + 0.125 + 0.02 * (q % 3), R.uniform(-0.18, 0.18)))
    # lid (hinged on the back top edge)
    P.cur = 'lid'; P.pivots['lid'] = (0, h - lt, -d / 2); m = 5; pw = (d + 0.012) / m
    for i in range(m): P.box(-w / 2 - 0.004, h - lt + 0.001 + 0.004 * (R.random() - 0.5), -d / 2 - 0.006 + i * pw + 0.0025, w / 2 + 0.004, h - 0.022, -d / 2 - 0.006 + (i + 1) * pw - 0.0025, wood[(i * 2) % 3], bev=0.004, grain='x')
    for x in (-w / 2 + 0.09, w / 2 - 0.09):
        P.box(x - 0.045, h - 0.022, -d / 2 + 0.006, x + 0.045, h, d / 2 - 0.006, wood[1], bev=0.005, grain='z')
        for i in range(m):
            for q in (-0.022, 0.022): P.cyl((x + q, h - 0.001, -d / 2 + (i + 0.5) * pw), (x + q, h + 0.0016, -d / 2 + (i + 0.5) * pw), 0.0045, nail, seg=6)
    for x in (-0.24, 0.24): P.box(x - 0.022, h - lt - 0.055, -d / 2 - 0.004, x + 0.022, h - lt + 0.03, -d / 2 + 0.0005, steel, bev=0.001, seg=1, part='body')
    marks(P, w - 0.02, d / 2 + 0.002, h - lt - 0.02, y0 + 0.20, xt=0.12)


# ------------------------------------------------------------------ 工具箱: pressed-steel trunk toolbox
def toolbox():
    P = K.prop('toolbox', tile=512, lods=(0.4, 0.12), seed=5); w, h, d = 0.55, 0.30, 0.28; lt = h * 0.25
    red = mat('tb_red', 'green_metal_rust', 0.7, base=(0.40, 0.022, 0.016), keep=0.5, rough=0.36, wear=0.85, wearc=(0.30, 0.29, 0.28), edge=0.0035, grime=0.55, rust=0.30, rustsc=11, streak=0.1, nstr=0.6, ground=0.25, groundh=0.06,
              decals=[dict(img=decal('toolbox_plate'), at=(0.0, 0.125, d / 2), n=F, w=0.135, h=0.044, a=1, worn=0.25, rough=0.4, metal=0.3)])
    dark = mat('tb_dark', None, base=(0.03, 0.03, 0.032), rough=0.6, metal=0.2, wear=0.5, grime=0.5)
    zinc = mat('tb_zinc', None, base=(0.42, 0.42, 0.41), metal=0.9, rough=0.38, wear=0.4, wearc=(0.6, 0.6, 0.6), grime=0.6, rust=0.18, rustsc=14)
    ins = mat('tb_in', None, base=(0.22, 0.014, 0.011), rough=0.5, grime=0.95, aod=0.16, rust=0.25, rustsc=10)
    top = h - lt; t = 0.004; prof = rrect(d, top, 0.012, 3, 0, top / 2)
    # body: open-topped tub with a rolled rim, a pressed rib on each face
    ob = P.box(-w / 2, 0.006, -d / 2, w / 2, top, d / 2, red, bev=0.010, seg=3)
    cut = P.box(-w / 2 + t, 0.03, -d / 2 + t, w / 2 - t, top + 0.1, d / 2 - t, ins, bev=0, part=''); P.cut(ob, cut)
    for sz in (1, -1): P.box(-w / 2 + 0.035, 0.060, sz * (d / 2 - 0.002), w / 2 - 0.035, 0.074, sz * (d / 2 + 0.003), red, bev=0.0028, seg=3); P.box(-w / 2 + 0.035, 0.170, sz * (d / 2 - 0.002), w / 2 - 0.035, 0.184, sz * (d / 2 + 0.003), red, bev=0.0028, seg=3)
    for sx in (1, -1):
        P.box(sx * (w / 2 - 0.002), 0.055, -d / 2 + 0.05, sx * (w / 2 + 0.003), 0.069, d / 2 - 0.05, red, bev=0.0028, seg=3)
        P.box(sx * (w / 2 - 0.003), 0.115, -0.035, sx * (w / 2 + 0.007), 0.160, 0.035, dark, bev=0.003); P.tube([(sx * (w / 2 + 0.007), 0.150, -0.030), (sx * (w / 2 + 0.024), 0.135, -0.030), (sx * (w / 2 + 0.024), 0.135, 0.030), (sx * (w / 2 + 0.007), 0.150, 0.030)], 0.0035, zinc, seg=6, bend=0.008)
    P.tube([(-w / 2 - 0.0005, top - 0.003, -d / 2), (w / 2, top - 0.003, -d / 2), (w / 2, top - 0.003, d / 2), (-w / 2, top - 0.003, d / 2)], 0.0035, red, seg=6, bend=0.012, closed=True)
    for x in (-0.2, 0.2):
        for z in (-0.1, 0.1): P.box(x - 0.03, 0, z - 0.012, x + 0.03, 0.007, z + 0.012, dark, bev=0.002)
    # contents: lift-out tray with sockets, wrenches, a hammer handle, rags
    P.box(-w / 2 + 0.012, top - 0.055, -d / 2 + 0.02, w / 2 - 0.012, top - 0.050, d / 2 - 0.11, ins, bev=0.001)
    P.box(-w / 2 + 0.012, top - 0.055, d / 2 - 0.112, w / 2 - 0.012, top - 0.020, d / 2 - 0.108, ins, bev=0.001)
    for i in range(9): x = -0.23 + i * 0.030; r = 0.007 + i * 0.0008; P.lathe([(r * 0.6, 0.028), (r * 0.62, 0.010), (0, 0.010)], (x, top - 0.050, -0.085), 'y', dark, seg=8); P.lathe([(r, 0.0), (r, 0.028), (r * 0.6, 0.028)], (x, top - 0.050, -0.085), 'y', zinc, seg=12, cap=False)
    for i in range(4):
        z = -0.055 + i * 0.022; L_ = 0.20 + i * 0.015; x = 0.10 - i * 0.01
        P.box(x - L_ / 2, top - 0.049, z - 0.006, x + L_ / 2, top - 0.044, z + 0.006, zinc, bev=0.0015)
        for s in (-1, 1): P.lathe([(0.007, 0), (0.0135, 0), (0.0135, 0.007), (0.007, 0.007)], (x + s * L_ / 2, top - 0.050, z), 'y', zinc, seg=12, cap=False)
    P.tube([(-0.19, 0.055, 0.085), (0.16, 0.075, 0.075)], 0.013, mat('tb_wood', 'rough_wood', 0.5, base=(0.42, 0.26, 0.12), rough=0.6, grime=0.6), seg=10); P.box(0.13, 0.055, 0.035, 0.165, 0.09, 0.118, dark, bev=0.005)
    P.box(-w / 2 + 0.012, 0.03, -d / 2 + 0.012, w / 2 - 0.012, 0.052, d / 2 - 0.012, mat('tb_rag', 'rough_linen', 0.35, base=(0.20, 0.17, 0.13), rough=0.95, bump=0.010, bumpsc=24, grime=0.9), bev=0.012, seg=3)
    # lid: shallow hip, centre handle, two draw latches
    P.cur = 'lid'; P.pivots['lid'] = (0, top, -d / 2)
    lid = P.prism([(-d / 2, top), (d / 2, top), (d / 2, top + 0.022), (d / 2 - 0.055, h - 0.008), (-d / 2 + 0.055, h - 0.008), (-d / 2, top + 0.022)], 'x', -w / 2, w / 2, red, bev=0.006, seg=3)
    P.cut(lid, P.prism([(-d / 2 + t, top - 0.02), (d / 2 - t, top - 0.02), (d / 2 - t, top + 0.020), (d / 2 - 0.057, h - 0.012), (-d / 2 + 0.057, h - 0.012), (-d / 2 + t, top + 0.020)], 'x', -w / 2 + t, w / 2 - t, ins, bev=0, part=''))
    for x in (-0.105, 0.105): P.box(x - 0.018, h - 0.010, -0.012, x + 0.018, h - 0.002, 0.012, zinc, bev=0.002)
    P.tube([(-0.105, h - 0.004, 0), (-0.095, h + 0.026, 0), (0.095, h + 0.026, 0), (0.105, h - 0.004, 0)], 0.0065, dark, seg=8, bend=0.018)
    P.tube([(-0.06, h + 0.026, 0), (0.06, h + 0.026, 0)], 0.0095, mat('tb_rub', None, base=(0.02, 0.02, 0.02), rough=0.8, grime=0.4), seg=10)
    for x in (-0.165, 0.165):
        P.box(x - 0.016, top - 0.030, d / 2 + 0.000, x + 0.016, top + 0.014, d / 2 + 0.005, zinc, bev=0.0015); P.box(x - 0.012, top - 0.006, d / 2 + 0.004, x + 0.012, top + 0.018, d / 2 + 0.010, zinc, bev=0.0015)
        P.box(x - 0.014, top - 0.050, d / 2 - 0.001, x + 0.014, top - 0.030, d / 2 + 0.004, zinc, bev=0.001, part='body')


# ------------------------------------------------------------------ 医療ケース: aluminium-edged first-aid case, green cross
def medcase():
    P = K.prop('medcase', tile=512, lods=(0.4, 0.12), seed=7); w, h, d = 0.60, 0.38, 0.40; lt = h * 0.3; top = h - lt
    dec = [dict(img=decal('firstaid'), at=(0.0, 0.142, d / 2), n=F, w=0.32, h=0.128, a=1, worn=0.18, rough=0.5), dict(img=decal('cross'), at=(0, h, 0.03), n=(0, 1, 0), up=(0, 0, -1), w=0.19, h=0.19, a=1, worn=0.18, rough=0.5),
           dict(img=decal('cross'), at=(w / 2, 0.112, 0), n=Rr, w=0.085, h=0.085, a=1, worn=0.18), dict(img=decal('cross'), at=(-w / 2, 0.112, 0), n=L, w=0.085, h=0.085, a=1, worn=0.18)]
    shell = mat('mc_shell', 'blue_metal_plate', 0.8, base=(0.60, 0.605, 0.585), keep=0.35, rough=0.42, nstr=0.35, wear=0.45, wearc=(0.24, 0.235, 0.22), wearm=0.2, wearr=0.6, edge=0.004, grime=0.62, streak=0.14, ground=0.3, groundh=0.07, decals=dec)
    alu = mat('mc_alu', None, base=(0.46, 0.465, 0.47), metal=0.95, rough=0.34, wear=0.5, wearc=(0.66, 0.66, 0.67), grime=0.5, bump=0.0002, bumpsc=200)
    blk = mat('mc_blk', None, base=(0.022, 0.022, 0.024), rough=0.55, wear=0.3, wearc=(0.1, 0.1, 0.1), wearm=0, grime=0.5)
    foam = mat('mc_foam', None, base=(0.03, 0.055, 0.045), rough=0.95, bump=0.0015, bumpsc=140, grime=0.4, aod=0.2)
    t = 0.008; body = P.box(-w / 2 + 0.002, 0.012, -d / 2 + 0.002, w / 2 - 0.002, top, d / 2 - 0.002, shell, bev=0.014, seg=3); P.cut(body, P.box(-w / 2 + t, 0.03, -d / 2 + t, w / 2 - t, top + 0.1, d / 2 - t, foam, bev=0, part=''))
    for sz in (1, -1): P.box(-w / 2 + 0.03, 0.060, sz * (d / 2 - 0.004), w / 2 - 0.03, 0.068, sz * (d / 2 + 0.001), shell, bev=0.0018, seg=2); P.box(-w / 2 + 0.03, 0.225, sz * (d / 2 - 0.004), w / 2 - 0.03, 0.233, sz * (d / 2 + 0.001), shell, bev=0.0018, seg=2)
    P.tube([(-w / 2, top - 0.006, -d / 2), (w / 2, top - 0.006, -d / 2), (w / 2, top - 0.006, d / 2), (-w / 2, top - 0.006, d / 2)], 0.0062, alu, seg=6, bend=0.016, closed=True)
    for sx in (1, -1):
        for sz in (1, -1):
            c = P.box(sx * (w / 2 + 0.002), 0.008, sz * (d / 2 + 0.002), sx * (w / 2 - 0.045), 0.058, sz * (d / 2 - 0.045), alu, bev=0.012, seg=3); P.cut(c, P.box(sx * (w / 2 - 0.003), 0.016, sz * (d / 2 - 0.003), sx * (w / 2 - 0.1), 0.1, sz * (d / 2 - 0.1), alu, bev=0, part=''))
            P.lathe([(0.016, 0), (0.018, 0.004), (0.018, 0.012), (0, 0.012)], (sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)), 'y', blk, seg=12)
        P.box(sx * (w / 2 - 0.002), 0.18, -0.06, sx * (w / 2 + 0.006), 0.215, 0.06, alu, bev=0.003); P.tube([(sx * (w / 2 + 0.006), 0.205, -0.045), (sx * (w / 2 + 0.026), 0.180, -0.045), (sx * (w / 2 + 0.026), 0.180, 0.045), (sx * (w / 2 + 0.006), 0.205, 0.045)], 0.005, blk, seg=8, bend=0.010)
    # contents: bottles, bandage rolls, blister boxes, a kidney tray
    P.box(-w / 2 + 0.012, 0.03, -d / 2 + 0.012, w / 2 - 0.012, top - 0.075, d / 2 - 0.012, foam, bev=0.004)
    y = top - 0.075; wh = mat('mc_gauze', 'rough_linen', 0.12, base=(0.62, 0.60, 0.54), rough=0.95, grime=0.35); brown = mat('mc_amber', None, base=(0.11, 0.035, 0.008), rough=0.12, grime=0.3, noisec=0.05); paper = mat('mc_box', None, base=(0.55, 0.57, 0.58), rough=0.7, grime=0.3); blue = mat('mc_boxb', None, base=(0.05, 0.16, 0.33), rough=0.6, grime=0.3); red = mat('mc_boxr', None, base=(0.42, 0.05, 0.04), rough=0.6, grime=0.3)
    def bot(x, z, a): o_ = P.lathe([(0.0, 0), (0.021, 0), (0.021, 0.055), (0.011, 0.066), (0.011, 0.070), (0.013, 0.070), (0.013, 0.084), (0, 0.085)], (0, 0, 0), 'x', brown, seg=12, cap=False); P.xform(o_, rot=(0, a, 0)); P.xform(o_, loc=(x, y + 0.021, z))
    bot(-0.20, -0.12, 0.5); bot(0.12, 0.05, 2.2)
    P.lathe([(0.010, 0), (0.030, 0), (0.032, 0.004), (0.032, 0.050), (0.030, 0.054), (0.010, 0.054)], (-0.02, y, -0.10), 'y', wh, seg=16, cap=False)
    for q, (x, z, r) in enumerate(((0.03, -0.085, 0.2), (0.09, -0.06, 0.5), (0.15, -0.045, 0.1), (0.205, -0.05, -0.3))): o_ = P.box(-0.036, -0.001, -0.026, 0.036, 0.001, 0.026, wh, bev=0); P.xform(o_, rot=(0.10 * (q % 2), r, 0.12 * (1 - q % 2))); P.xform(o_, loc=(x, y + 0.006 + 0.002 * q, z))      # a bandage run out
    o_ = P.box(-0.075, 0, -0.043, 0.075, 0.045, 0.043, paper, bev=0.002); P.cut(o_, P.box(-0.071, 0.004, -0.039, 0.2, 0.041, 0.039, foam, bev=0, part='')); P.xform(o_, rot=(0, 0.6, 0)); P.xform(o_, loc=(-0.15, y, 0.10)); o_ = P.box(-0.06, 0, -0.04, 0.06, 0.0015, 0.04, blue, bev=0); P.xform(o_, rot=(0, 1.2, 0.05)); P.xform(o_, loc=(0.02, y + 0.002, 0.13)); P.box(0.09, y, 0.10, 0.25, y + 0.022, 0.17, alu, bev=0.008, seg=3)
    P.cur = 'lid'; P.pivots['lid'] = (0, top, -d / 2)
    lid = P.box(-w / 2 + 0.002, top, -d / 2 + 0.002, w / 2 - 0.002, h, d / 2 - 0.002, shell, bev=0.014, seg=3); P.cut(lid, P.box(-w / 2 + t, top - 0.1, -d / 2 + t, w / 2 - t, h - t, d / 2 - t, foam, bev=0, part=''))
    P.tube([(-w / 2, top + 0.006, -d / 2), (w / 2, top + 0.006, -d / 2), (w / 2, top + 0.006, d / 2), (-w / 2, top + 0.006, d / 2)], 0.0055, alu, seg=6, bend=0.016, closed=True)
    for sx in (1, -1):
        for sz in (1, -1): c = P.box(sx * (w / 2 + 0.002), h - 0.045, sz * (d / 2 + 0.002), sx * (w / 2 - 0.045), h + 0.002, sz * (d / 2 - 0.045), alu, bev=0.012, seg=3); P.cut(c, P.box(sx * (w / 2 - 0.003), h - 0.1, sz * (d / 2 - 0.003), sx * (w / 2 - 0.1), h - 0.004, sz * (d / 2 - 0.1), alu, bev=0, part=''))
    for x in (-0.18, 0.18):
        P.box(x - 0.022, top - 0.034, d / 2 - 0.001, x + 0.022, top + 0.022, d / 2 + 0.006, alu, bev=0.002); P.box(x - 0.017, top - 0.026, d / 2 + 0.005, x + 0.017, top + 0.006, d / 2 + 0.012, alu, bev=0.003); P.tube([(x - 0.014, top + 0.012, d / 2 + 0.008), (x + 0.014, top + 0.012, d / 2 + 0.008)], 0.004, alu, seg=6)
    P.box(-0.075, top - 0.03, d / 2 - 0.001, 0.075, top - 0.008, d / 2 + 0.004, blk, bev=0.002, part='body'); P.tube([(-0.06, top - 0.020, d / 2 + 0.003), (-0.055, top - 0.040, d / 2 + 0.030), (0.055, top - 0.040, d / 2 + 0.030), (0.06, top - 0.020, d / 2 + 0.003)], 0.007, blk, seg=8, bend=0.012, part='body')
    marks(P, w, d / 2 + 0.001, top - 0.005, 0.028, xt=0.225, th=0.105)


# ------------------------------------------------------------------ 武器ケース: ribbed olive transit case
def weaponbox():
    P = K.prop('weaponbox', tile=704, lods=(0.4, 0.12), seed=9); w, h, d = 1.30, 0.32, 0.50; lt = h * 0.35; top = h - lt
    dec = [dict(img=decal('weapon_label'), at=(-0.30, 0.105, d / 2), n=F, w=0.42, h=0.093, a=0.95, worn=0.35), dict(img=decal('weapon_label'), at=(0.0, h, 0.0), n=(0, 1, 0), up=(0, 0, -1), w=0.62, h=0.138, a=0.9, worn=0.4)]
    pol = mat('wb_pol', None, base=(0.062, 0.070, 0.040), rough=0.62, rvar=0.2, bump=0.0006, bumpsc=260, wear=0.75, wearc=(0.17, 0.175, 0.13), wearm=0, wearr=0.5, edge=0.005, grime=0.6, streak=0.1, ground=0.5, groundh=0.1, decals=dec)
    blk = mat('wb_blk', None, base=(0.018, 0.018, 0.019), rough=0.5, wear=0.5, wearc=(0.09, 0.09, 0.09), wearm=0, grime=0.5); st = mat('wb_st', None, base=(0.20, 0.20, 0.20), metal=0.9, rough=0.4, wear=0.5, rust=0.12, rustsc=14, grime=0.5)
    foam = mat('wb_foam', None, base=(0.035, 0.036, 0.038), rough=0.98, bump=0.004, bumpsc=75, grime=0.3, aod=0.25); t = 0.012
    body = P.box(-w / 2 + 0.006, 0.0, -d / 2 + 0.006, w / 2 - 0.006, top, d / 2 - 0.006, pol, bev=0.022, seg=4, taper=(1.006, 1.012)); P.cut(body, P.box(-w / 2 + 0.03, 0.03, -d / 2 + 0.03, w / 2 - 0.03, top + 0.1, d / 2 - 0.03, foam, bev=0, part=''))
    def ribs(y0, y1, part):
        for sz in (1, -1):
            for i in range(9):
                x = -w / 2 + 0.10 + i * (w - 0.20) / 8
                if sz > 0 and (-0.54 < x < -0.06) and part == 'body': continue
                if sz > 0 and min(abs(x - q) for q in (-0.46, -0.16, 0.16, 0.46)) < 0.05: continue
                P.box(x - 0.017, y0, sz * (d / 2 - 0.012), x + 0.017, y1, sz * (d / 2 + 0.002), pol, bev=0.005, seg=3, part=part)
        for sx in (1, -1):
            for z in (-0.17, 0.17): P.box(sx * (w / 2 - 0.012), y0, z - 0.017, sx * (w / 2 + 0.002), y1, z + 0.017, pol, bev=0.005, seg=3, part=part)
    ribs(0.028, top - 0.024, 'body')
    P.tube([(-w / 2 + 0.004, top - 0.008, -d / 2 + 0.004), (w / 2 - 0.004, top - 0.008, -d / 2 + 0.004), (w / 2 - 0.004, top - 0.008, d / 2 - 0.004), (-w / 2 + 0.004, top - 0.008, d / 2 - 0.004)], 0.009, pol, seg=6, bend=0.024, closed=True)
    for sx in (1, -1):
        P.box(sx * (w / 2 - 0.004), 0.075, -0.09, sx * (w / 2 + 0.010), 0.095, 0.09, pol, bev=0.004); P.tube([(sx * (w / 2 + 0.004), 0.120, -0.075), (sx * (w / 2 + 0.034), 0.100, -0.075), (sx * (w / 2 + 0.034), 0.100, 0.075), (sx * (w / 2 + 0.004), 0.120, 0.075)], 0.0085, blk, seg=8, bend=0.014)
    # foam cut-outs with two rifles' silhouettes, magazines
    fy = top - 0.028; fo = P.box(-w / 2 + 0.031, 0.03, -d / 2 + 0.031, w / 2 - 0.031, fy, d / 2 - 0.031, foam, bev=0.003); cu = []
    for z in (-0.105, 0.075): cu += [P.box(-0.50, fy - 0.06, z - 0.030, 0.42, fy + 0.1, z + 0.030, foam, bev=0, part=''), P.box(-0.10, fy - 0.06, z - 0.02, -0.03, fy + 0.1, z + 0.085, foam, bev=0, part='')]
    cu += [P.box(0.45, fy - 0.05, -0.17 + i * 0.09, 0.58, fy + 0.1, -0.105 + i * 0.09, foam, bev=0, part='') for i in range(4)]; P.cut(fo, *cu)
    gun = mat('wb_gun', None, base=(0.026, 0.026, 0.028), rough=0.42, metal=0.55, wear=0.7, grime=0.3)
    o_ = P.box(-0.05, -0.017, -0.025, 0.05, 0.017, 0.025, gun, bev=0.006); P.xform(o_, rot=(0.1, 0.7, 0.05)); P.xform(o_, loc=(0.30, fy + 0.014, 0.02))
    P.cur = 'lid'; P.pivots['lid'] = (0, top, -d / 2)
    lid = P.box(-w / 2 + 0.004, top, -d / 2 + 0.004, w / 2 - 0.004, h, d / 2 - 0.004, pol, bev=0.024, seg=4, taper=(0.988, 0.972)); P.cut(lid, P.box(-w / 2 + 0.03, top - 0.1, -d / 2 + 0.03, w / 2 - 0.03, h - 0.018, d / 2 - 0.03, foam, bev=0, part=''))
    P.box(-w / 2 + 0.031, top + 0.012, -d / 2 + 0.031, w / 2 - 0.031, h - 0.016, d / 2 - 0.031, foam, bev=0.002); ribs(top + 0.020, h - 0.024, 'lid')
    for i in range(7):
        x = -w / 2 + 0.13 + i * (w - 0.26) / 6
        for z0, z1 in ((-d / 2 + 0.045, -0.085), (0.085, d / 2 - 0.045)): P.box(x - 0.024, h - 0.010, z0, x + 0.024, h + 0.004, z1, pol, bev=0.006, seg=3)
    P.tube([(-w / 2 + 0.004, top + 0.008, -d / 2 + 0.004), (w / 2 - 0.004, top + 0.008, -d / 2 + 0.004), (w / 2 - 0.004, top + 0.008, d / 2 - 0.004), (-w / 2 + 0.004, top + 0.008, d / 2 - 0.004)], 0.0085, pol, seg=6, bend=0.024, closed=True)
    for x in (-0.46, -0.16, 0.16, 0.46):
        P.box(x - 0.034, top - 0.040, d / 2 - 0.004, x + 0.034, top + 0.036, d / 2 + 0.010, blk, bev=0.005, seg=3); P.box(x - 0.026, top - 0.030, d / 2 + 0.008, x + 0.026, top + 0.012, d / 2 + 0.018, blk, bev=0.005, seg=3); P.tube([(x - 0.03, top + 0.026, d / 2 + 0.006), (x + 0.03, top + 0.026, d / 2 + 0.006)], 0.0045, st, seg=6)
    P.lathe([(0.016, 0), (0.016, 0.006), (0.012, 0.010), (0, 0.010)], (0.0, top - 0.05, d / 2 - 0.004), 'z', blk, seg=12, part='body')
    marks(P, w, d / 2 + 0.003, top - 0.004, 0.030, xt=0.31, th=0.12)


# ------------------------------------------------------------------ 軍用物資箱: olive wooden ammunition crate, rope handles, hasps
def military():
    P = K.prop('military', tile=704, lods=(0.4, 0.12), seed=11); w, h, d = 1.10, 0.55, 0.60; lt = 0.08; top = h - lt
    dec = [dict(img=decal('mil_stencil'), at=(0.015, 0.2575, d / 2), n=F, w=0.60, h=0.142, a=0.92, worn=0.45), dict(img=decal('mil_side'), at=(w / 2, 0.235, 0), n=Rr, w=0.27, h=0.193, a=0.9, worn=0.45), dict(img=decal('mil_side'), at=(-w / 2, 0.235, 0), n=L, w=0.27, h=0.193, a=0.9, worn=0.45),
           dict(img=decal('mil_stencil'), at=(0.01, h, 0.0), n=(0, 1, 0), up=(0, 0, -1), w=0.62, h=0.146, a=0.85, worn=0.5)]
    ol = [mat(f'ml_ol{i}', t, 1.0, base=c, keep=0.75, rough=0.72, nstr=1.0, wear=0.9, wearc=(0.27, 0.19, 0.11), wearm=0, wearr=0.85, edge=0.006, grime=0.6, streak=0.16, ground=0.45, groundh=0.14, decals=dec) for i, (t, c) in enumerate((('old_planks_02', (0.075, 0.086, 0.045)), ('wood_planks_grey', (0.066, 0.076, 0.040)), ('rough_wood', (0.082, 0.092, 0.050))))]
    raw = mat('ml_raw', 'raw_plank_wall', 0.9, base=(0.30, 0.205, 0.115), rough=0.85, grime=0.7, aod=0.25); st = mat('ml_st', None, base=(0.060, 0.066, 0.038), rough=0.55, metal=0.15, wear=1.0, wearc=(0.33, 0.32, 0.30), rust=0.35, rustsc=10, grime=0.5)
    rope = mat('ml_rope', 'hessian_230', 0.08, base=(0.36, 0.27, 0.16), rough=0.95, nstr=1.6, grime=0.7); R = P.R; t = 0.022; y0 = 0.045
    for sz in (1, -1):
        for i in range(3): ph = (top - y0) / 3; j = R.uniform(-0.0015, 0.0015); P.box(-w / 2 + 0.004, y0 + i * ph + 0.0018, sz * (d / 2 - 0.026) + j, w / 2 - 0.004, y0 + (i + 1) * ph - 0.0018, sz * (d / 2 - 0.004) + j, ol[(i + (sz > 0)) % 3], bev=0.003, grain='x')
    for sx in (1, -1):
        for i in range(3): ph = (top - y0) / 3; P.box(sx * (w / 2 - 0.048), y0 + i * ph + 0.0018, -d / 2 + 0.028, sx * (w / 2 - 0.024), y0 + (i + 1) * ph - 0.0018, d / 2 - 0.028, ol[(i + 1) % 3], bev=0.003, grain='z')
        for ya, yb in ((y0 + 0.015, y0 + 0.085), (top - 0.10, top - 0.03)): P.box(sx * (w / 2 - 0.024), ya, -d / 2 + 0.03, sx * (w / 2), yb, d / 2 - 0.03, ol[2], bev=0.005, grain='z')
        P.tube([(sx * (w / 2 - 0.012), top - 0.065, -0.115), (sx * (w / 2 + 0.030), top - 0.10, -0.105), (sx * (w / 2 + 0.034), top - 0.165, -0.045), (sx * (w / 2 + 0.034), top - 0.165, 0.045), (sx * (w / 2 + 0.030), top - 0.10, 0.105), (sx * (w / 2 - 0.012), top - 0.065, 0.115)], 0.0115, rope, seg=8, bend=0.035)
        for z in (-0.115, 0.115): P.lathe([(0.010, 0), (0.019, 0.002), (0.019, 0.010), (0.010, 0.014)], (sx * (w / 2 - 0.002), top - 0.065, z), 'x', rope, seg=10, cap=False)
    for x in (-w / 2 + 0.13, w / 2 - 0.13):                             # battens over the front and back
        for sz in (1, -1): P.box(x - 0.042, y0, sz * (d / 2 - 0.006), x + 0.042, top, sz * (d / 2 + 0.004), ol[1], bev=0.004, grain='y')
        P.box(x - 0.05, 0, -d / 2 + 0.02, x + 0.05, y0, d / 2 - 0.02, ol[0], bev=0.005, grain='z')
    P.box(-w / 2 + 0.03, y0 - 0.006, -d / 2 + 0.02, w / 2 - 0.03, y0 + 0.012, d / 2 - 0.02, raw, bev=0)
    pap = mat('ml_box', None, base=(0.30, 0.235, 0.15), rough=0.85, noisec=0.2, grime=0.5, wear=0.3, wearc=(0.42, 0.35, 0.25), wearm=0); can = mat('ml_can', None, base=(0.050, 0.058, 0.032), rough=0.5, metal=0.1, wear=0.8, grime=0.4)
    for i in (0,):
        x = -w / 2 + 0.075 + i * 0.165
        P.box(x, y0 + 0.012, -0.23, x + 0.155, top - 0.10, 0.03, can, bev=0.010, seg=2); P.box(x + 0.02, top - 0.10, -0.20, x + 0.135, top - 0.088, 0.0, can, bev=0.004); P.tube([(x + 0.04, top - 0.088, -0.10), (x + 0.045, top - 0.066, -0.10), (x + 0.11, top - 0.066, -0.10), (x + 0.115, top - 0.088, -0.10)], 0.004, st, seg=6, bend=0.01)
    for i in range(5):
        for j in range(2 if i in (1, 4) else 0): P.box(-w / 2 + 0.075 + i * 0.132, y0 + 0.012, 0.045 + j * 0.105, -w / 2 + 0.198 + i * 0.132, top - 0.115 - 0.035 * ((i + j) % 2), 0.143 + j * 0.105, pap, bev=0.003)
    o_ = P.box(-0.0775, -0.16, -0.13, 0.0775, 0.16, 0.13, can, bev=0.010, seg=2); P.xform(o_, rot=(1.45, 0, 0)); P.xform(o_, rot=(0, 0.35, 0)); P.xform(o_, loc=(-0.10, y0 + 0.15, -0.08))
    P.box(w / 2 - 0.36, y0 + 0.012, -0.22, w / 2 - 0.06, y0 + 0.09, 0.24, mat('ml_cloth', 'rough_linen', 0.35, base=(0.095, 0.10, 0.062), rough=0.95, bump=0.014, bumpsc=17, grime=0.6), bev=0.04, seg=4)
    P.cur = 'lid'; P.pivots['lid'] = (0, top, -d / 2); m = 4; pw = (d + 0.03) / m
    for i in range(m): P.box(-w / 2 - 0.018, top + 0.002, -d / 2 - 0.015 + i * pw + 0.0018, w / 2 + 0.018, h - 0.030, -d / 2 - 0.015 + (i + 1) * pw - 0.0018, ol[i % 3], bev=0.005, grain='x')
    P.box(-w / 2 + 0.06, top - 0.020, -d / 2 + 0.05, w / 2 - 0.06, top + 0.003, d / 2 - 0.05, mat('ml_lin', None, base=(0.115, 0.112, 0.082), rough=0.85, noisec=0.12, grime=0.7, wear=0.25, wearc=(0.20, 0.16, 0.10), wearm=0), bev=0.003)
    for x in (-0.22, 0.22): P.box(x - 0.03, top - 0.034, -d / 2 + 0.06, x + 0.03, top - 0.019, d / 2 - 0.06, ol[1], bev=0.004, grain='z')
    for x in (-w / 2 + 0.13, w / 2 - 0.13): P.box(x - 0.045, h - 0.032, -d / 2 - 0.008, x + 0.045, h - 0.002, d / 2 + 0.008, ol[1], bev=0.006, grain='z')
    for x in (-0.24, 0.24):
        P.box(x - 0.024, top - 0.07, d / 2 + 0.002, x + 0.024, top - 0.006, d / 2 + 0.007, st, bev=0.0015, part='body'); P.box(x - 0.020, top - 0.055, d / 2 + 0.006, x + 0.020, top + 0.020, d / 2 + 0.018, st, bev=0.003); P.tube([(x - 0.017, top - 0.045, d / 2 + 0.014), (x + 0.017, top - 0.045, d / 2 + 0.014)], 0.0055, st, seg=6)
        P.box(x - 0.028, top - 0.075, -d / 2 - 0.004, x + 0.028, top - 0.003, -d / 2 + 0.001, st, bev=0.0015, part='body'); P.cyl((x - 0.03, top, -d / 2 - 0.006), (x + 0.03, top, -d / 2 - 0.006), 0.007, st, seg=8, part='body')
    marks(P, w, d / 2 + 0.005, top - 0.10, y0 + 0.17, xt=0.34)


# ------------------------------------------------------------------ 金庫: fire-resistant office safe (dial + lever)
def safe():
    P = K.prop('safe', tile=576, lods=(0.4, 0.12), seed=13); w, h, d = 0.70, 0.80, 0.65; zf = d / 2; zb = zf - 0.065
    dec = [dict(img=decal('safe_plate'), at=(0.0, h - 0.115, zf), n=F, w=0.165, h=0.065, a=1, worn=0.1, rough=0.35, metal=0.6)]
    enam = mat('sf_enam', None, base=(0.115, 0.125, 0.115), rough=0.40, rvar=0.12, bump=0.0009, bumpsc=170, wear=0.6, wearc=(0.30, 0.29, 0.27), wearm=0.7, edge=0.006, grime=0.62, streak=0.10, rust=0.14, rustsc=7, ground=0.35, groundh=0.09, decals=dec)
    trim = mat('sf_trim', None, base=(0.16, 0.165, 0.16), rough=0.38, metal=0.6, wear=0.7, grime=0.6); chrome = mat('sf_chr', None, base=(0.52, 0.52, 0.52), metal=1.0, rough=0.20, wear=0.2, wearc=(0.7, 0.7, 0.7), grime=0.55, rust=0.08, rustsc=20)
    dial = mat('sf_dial', None, base=(0.012, 0.012, 0.013), rough=0.4, grime=0.35, noisec=0.03, decals=[dict(img=decal('safe_dial'), at=(0.13, 0.475, zf + 0.022), n=F, w=0.098, h=0.098, a=1, worn=0.05, rough=0.35, depth=0.03)])
    lin = mat('sf_lin', None, base=(0.20, 0.20, 0.185), rough=0.7, grime=0.8, aod=0.25, bump=0.0004, bumpsc=160); fire = mat('sf_fire', 'concrete_wall_008', 0.8, base=(0.34, 0.33, 0.30), rough=0.95, grime=0.5)
    body = P.box(-w / 2, 0.035, -d / 2, w / 2, h, zb - 0.004, enam, bev=0.018, seg=4); P.cut(body, P.box(-w / 2 + 0.075, 0.115, -d / 2 + 0.09, w / 2 - 0.075, h - 0.08, zb + 0.2, lin, bev=0, part=''))
    frame = P.box(-w / 2 + 0.045, 0.085, zb - 0.03, w / 2 - 0.045, h - 0.05, zb + 0.002, trim, bev=0.004); P.cut(frame, P.box(-w / 2 + 0.076, 0.116, zb - 0.2, w / 2 - 0.076, h - 0.081, zb + 0.2, trim, bev=0, part=''))
    for x in (-w / 2 + 0.09, w / 2 - 0.09):
        for z in (-d / 2 + 0.09, zb - 0.08): P.lathe([(0.036, 0), (0.036, 0.030), (0.028, 0.036), (0, 0.036)], (x, 0, z), 'y', mat('sf_cast', None, base=(0.02, 0.02, 0.02), rough=0.6, grime=0.7), seg=14)
    P.box(-w / 2 + 0.076, 0.40, -d / 2 + 0.091, w / 2 - 0.076, 0.412, zb - 0.04, lin, bev=0.002); P.box(-w / 2 + 0.082, 0.118, -d / 2 + 0.10, w / 2 - 0.082, 0.245, zb - 0.05, trim, bev=0.004)     # shelf, inner drawer
    P.box(-0.05, 0.185, zb - 0.052, 0.05, 0.197, zb - 0.040, chrome, bev=0.003); cash = mat('sf_doc', None, base=(0.52, 0.49, 0.40), rough=0.85, noisec=0.18, grime=0.4); fol = mat('sf_fol', None, base=(0.20, 0.13, 0.07), rough=0.8, grime=0.4)
    P.box(-0.20, 0.412, -0.12, -0.02, 0.470, 0.12, fol, bev=0.004); P.box(-0.19, 0.470, -0.11, -0.03, 0.492, 0.10, cash, bev=0.003); P.box(0.05, 0.412, -0.10, 0.20, 0.445, 0.05, cash, bev=0.003)
    # door (hinged on its left front edge), stepped fire edge, bolts
    P.cur = 'door'; P.pivots['door'] = (-w / 2, 0, zf)
    P.box(-w / 2 + 0.002, 0.040, zb, w / 2 - 0.002, h - 0.003, zf, enam, bev=0.010, seg=3)
    P.box(-w / 2 + 0.079, 0.120, zb - 0.030, w / 2 - 0.079, h - 0.085, zb + 0.004, fire, bev=0.006); P.box(-w / 2 + 0.095, 0.136, zb - 0.052, w / 2 - 0.095, h - 0.101, zb - 0.028, lin, bev=0.004)
    for y in (0.24, 0.42, 0.60): P.cyl((w / 2 - 0.10, y, zb - 0.040), (w / 2 - 0.062, y, zb - 0.040), 0.0125, chrome, seg=12, bev=0.002)
    fr = P.box(-w / 2 + 0.055, 0.095, zf - 0.002, w / 2 - 0.055, h - 0.058, zf + 0.004, enam, bev=0.003); P.cut(fr, P.box(-w / 2 + 0.067, 0.107, zf - 0.1, w / 2 - 0.067, h - 0.070, zf + 0.1, enam, bev=0, part=''))
    P.lathe([(0.058, 0), (0.062, 0.004), (0.060, 0.010), (0.050, 0.012)], (0.13, 0.475, zf), 'z', chrome, seg=36, cap=False); P.lathe([(0.050, 0.004), (0.050, 0.022), (0.0485, 0.0235), (0.030, 0.0235)], (0.13, 0.475, zf), 'z', dial, seg=40, cap=False)
    P.lathe([(0.030, 0.0235), (0.027, 0.044), (0.024, 0.048), (0, 0.048)], (0.13, 0.475, zf), 'z', chrome, seg=20, sharp=20); P.box(0.127, 0.541, zf + 0.001, 0.133, 0.552, zf + 0.012, chrome, bev=0.001)
    P.lathe([(0.034, 0), (0.036, 0.006), (0.026, 0.014), (0.017, 0.016), (0.017, 0.050), (0.013, 0.054), (0, 0.054)], (0.13, 0.330, zf), 'z', chrome, seg=24)
    P.tube([(0.13, 0.330, zf + 0.040), (0.085, 0.332, zf + 0.046), (0.0, 0.322, zf + 0.040)], 0.0095, chrome, seg=10, bend=0.03); P.lathe([(0.006, 0), (0.0135, 0.006), (0.0135, 0.018), (0, 0.022)], (0.0, 0.322, zf + 0.030), 'z', chrome, seg=12)
    P.lathe([(0.016, 0), (0.017, 0.004), (0.012, 0.007), (0, 0.007)], (0.21, 0.405, zf), 'z', chrome, seg=16); P.box(0.2075, 0.396, zf + 0.0065, 0.2125, 0.412, zf + 0.0085, dial, bev=0)
    for y in (0.17, h - 0.14): P.lathe([(0.011, 0), (0.0125, 0.003), (0.0125, 0.082), (0.011, 0.085)], (-w / 2 + 0.008, y - 0.0425, zf + 0.002), 'y', trim, seg=12)


# ------------------------------------------------------------------ PC本体: office tower, side panel comes off
def computer():
    P = K.prop('computer', tile=448, lods=(0.4, 0.12), seed=17); w, h, d = 0.22, 0.48, 0.50; zf = d / 2; sx = w * 0.35
    dec = [dict(img=decal('pc_sticker'), at=(-w / 2, 0.36, 0.10), n=L, w=0.085, h=0.046, a=1, worn=0.1), dict(img=decal('pc_logo'), at=(-0.012, 0.215, zf), n=F, w=0.055, h=0.022, a=1, worn=0.05), dict(img=decal('pcb'), at=(-0.083, 0.27, -0.03), n=Rr, w=0.32, h=0.32, a=1, worn=0, depth=0.012)]
    case = mat('pc_case', None, base=(0.225, 0.218, 0.192), rough=0.46, metal=0.1, bump=0.0002, bumpsc=420, wear=0.5, wearc=(0.22, 0.22, 0.22), edge=0.0025, grime=0.6, streak=0.06, decals=dec); bez = mat('pc_bez', None, base=(0.062, 0.063, 0.066), rough=0.42, bump=0.0002, bumpsc=500, wear=0.35, wearc=(0.11, 0.11, 0.12), wearm=0, edge=0.002, grime=0.6, decals=dec[1:2])
    zinc = mat('pc_zinc', None, base=(0.36, 0.365, 0.37), metal=0.9, rough=0.42, grime=0.6, wear=0.2, aod=0.2, decals=dec[2:]); blk = mat('pc_blk', None, base=(0.012, 0.012, 0.013), rough=0.7, grime=0.5); sil = mat('pc_sil', None, base=(0.40, 0.41, 0.42), metal=0.85, rough=0.35, grime=0.35)
    body = P.box(-w / 2 + 0.001, 0.012, -d / 2, sx, h, zf - 0.028, case, bev=0.003); P.cut(body, P.box(-w / 2 + 0.010, 0.020, -d / 2 + 0.012, sx + 0.1, h - 0.010, zf - 0.040, zinc, bev=0, part=''))
    P.box(-w / 2 + 0.0105, 0.021, -d / 2 + 0.013, -w / 2 + 0.013, h - 0.011, zf - 0.042, zinc, bev=0)          # back panel of the mainboard side
    P.box(-w / 2 + 0.024, 0.115, -d / 2 + 0.02, -w / 2 + 0.027, 0.430, 0.13, zinc, bev=0)                        # board (pcb artwork)
    P.box(-w / 2 + 0.013, h - 0.105, -d / 2 + 0.013, sx - 0.006, h - 0.012, -d / 2 + 0.165, sil, bev=0.002)      # psu
    P.lathe([(0.030, 0), (0.030, 0.034), (0.010, 0.036), (0, 0.036)], (-w / 2 + 0.030, 0.315, -0.09), 'x', blk, seg=18); P.box(-w / 2 + 0.028, 0.272, -0.135, -w / 2 + 0.058, 0.358, -0.045, sil, bev=0.003)
    P.box(-w / 2 + 0.030, 0.175, -d / 2 + 0.02, -w / 2 + 0.048, 0.268, 0.02, mat('pc_gpu', None, base=(0.03, 0.10, 0.055), rough=0.5, grime=0.4), bev=0.002)
    for i in range(2): P.box(-w / 2 + 0.028, 0.29, 0.005 + i * 0.016, -w / 2 + 0.060, 0.415, 0.010 + i * 0.016, mat('pc_gpu', None), bev=0.001)
    P.box(-0.075, 0.115, 0.075, 0.030, 0.215, zf - 0.045, sil, bev=0.002); P.box(-0.080, 0.335, 0.06, 0.055, h - 0.03, zf - 0.043, sil, bev=0.002)
    for i in range(5): P.tube([(-0.04 + i * 0.006, h - 0.10, -d / 2 + 0.165), (-0.03 + i * 0.008, 0.30 - i * 0.01, 0.0 + i * 0.014), (-0.05 + i * 0.012, 0.19, 0.08)], 0.0028, mat(f'pc_wire{i % 3}', None, base=((0.35, 0.05, 0.03), (0.32, 0.24, 0.03), (0.02, 0.02, 0.02))[i % 3], rough=0.5), seg=5, bend=0.05)
    bz = P.box(-w / 2, 0.010, zf - 0.028, w / 2, h, zf, bez, bev=0.010, seg=4); P.cut(bz, P.box(-w / 2 + 0.030, 0.060, zf - 0.006, w / 2 - 0.030, 0.185, zf + 0.1, blk, bev=0, part=''), P.box(-w / 2 + 0.030, 0.348, zf - 0.004, w / 2 - 0.030, 0.386, zf + 0.1, blk, bev=0, part=''))
    for i in range(9): P.box(-w / 2 + 0.032, 0.066 + i * 0.013, zf - 0.007, w / 2 - 0.032, 0.0735 + i * 0.013, zf - 0.001, bez, bev=0.0015)
    P.box(-w / 2 + 0.027, 0.400, zf - 0.004, w / 2 - 0.027, 0.440, zf + 0.0015, bez, bev=0.002); P.box(w / 2 - 0.055, 0.406, zf + 0.001, w / 2 - 0.038, 0.411, zf + 0.0035, sil, bev=0.0008); P.box(-w / 2 + 0.034, 0.418, zf + 0.0005, w / 2 - 0.034, 0.4195, zf + 0.002, blk, bev=0)
    P.box(-w / 2 + 0.036, 0.366, zf - 0.0045, w / 2 - 0.036, 0.371, zf - 0.003, sil, bev=0); P.box(w / 2 - 0.060, 0.354, zf - 0.005, w / 2 - 0.046, 0.359, zf - 0.001, bez, bev=0.001)
    P.lathe([(0.0135, 0), (0.0145, 0.002), (0.0125, 0.004), (0.009, 0.0045), (0.009, 0.003), (0, 0.003)], (0.045, 0.275, zf), 'z', sil, seg=24); P.lathe([(0.006, 0), (0.0065, 0.002), (0, 0.003)], (0.045, 0.245, zf), 'z', bez, seg=12)
    for i in range(2): P.box(-0.060 + i * 0.022, 0.268, zf - 0.001, -0.045 + i * 0.022, 0.274, zf + 0.0012, sil, bev=0.0006); P.box(-0.058 + i * 0.022, 0.2695, zf + 0.001, -0.047 + i * 0.022, 0.2725, zf + 0.0016, blk, bev=0)
    P.box(-w / 2 + 0.02, 0.33, -d / 2 - 0.002, sx - 0.02, 0.40, -d / 2 + 0.001, blk, bev=0.001); P.box(-w / 2 + 0.015, 0.14, -d / 2 - 0.0025, -w / 2 + 0.05, 0.30, -d / 2 + 0.001, zinc, bev=0.001)
    for x in (-w / 2 + 0.03, sx - 0.02):
        for z in (-0.19, 0.17): P.box(x - 0.014, 0, z - 0.02, x + 0.014, 0.014, z + 0.02, blk, bev=0.003)
    P.cur = 'side'; P.pivots['side'] = (w / 2, 0, 0)                      # right side panel (with its folded edge)
    P.box(sx, 0.012, -d / 2 + 0.001, w / 2 - 0.001, h, zf - 0.029, case, bev=0.003); P.box(w / 2 - 0.0025, 0.13, -0.05, w / 2 + 0.0008, 0.33, 0.02, case, bev=0.001)
    for i in range(8): P.box(w / 2 - 0.002, 0.30 + i * 0.011, -0.14, w / 2 + 0.0004, 0.305 + i * 0.011, -0.075, blk, bev=0)


# ------------------------------------------------------------------ 書類棚: four-drawer steel filing cabinet
def filing():
    P = K.prop('filing', tile=640, lods=(0.4, 0.12), seed=19); w, h, d = 0.55, 1.30, 0.60; zf = d / 2
    grey = mat('fc_grey', None, base=(0.275, 0.285, 0.275), rough=0.45, rvar=0.12, bump=0.00025, bumpsc=300, wear=0.65, wearc=(0.20, 0.17, 0.14), wearm=0.4, wearr=0.6, edge=0.004, dent=0.0022, grime=0.6, streak=0.14, rust=0.17, rustsc=6, ground=0.35, groundh=0.12)
    ins = mat('fc_in', None, base=(0.14, 0.145, 0.14), rough=0.6, grime=0.9, aod=0.3); chrome = mat('fc_chr', None, base=(0.45, 0.45, 0.45), metal=1, rough=0.26, wear=0.3, wearc=(0.66, 0.66, 0.66), grime=0.6, rust=0.12, rustsc=18); blk = mat('fc_blk', None, base=(0.015, 0.015, 0.015), rough=0.8, grime=0.6)
    body = P.box(-w / 2, 0.0, -d / 2, w / 2, h, zf - 0.020, grey, bev=0.005, seg=3); P.cut(body, P.box(-w / 2 + 0.014, 0.075, -d / 2 + 0.012, w / 2 - 0.014, h - 0.040, zf + 0.1, ins, bev=0, part=''), P.box(-w / 2 + 0.03, -0.1, zf - 0.055, w / 2 - 0.03, 0.055, zf + 0.1, blk, bev=0, part=''))
    P.lathe([(0.0125, 0), (0.0135, 0.003), (0.010, 0.005), (0, 0.005)], (w / 2 - 0.045, h - 0.022, zf - 0.020), 'z', chrome, seg=16)
    paper = [mat(f'fc_pap{i}', None, base=c, rough=0.88, noisec=0.16, grime=0.35) for i, c in enumerate(((0.55, 0.50, 0.38), (0.42, 0.33, 0.20), (0.60, 0.58, 0.50)))]
    for i in range(4):
        P.cur = f'd{i}'; y0 = 0.082 + i * 0.294; y1 = y0 + 0.285; P.pivots[P.cur] = (0, y0, 0)
        g = mat(f'fc_front{i}', None, base=(0.275, 0.285, 0.275), rough=0.45, rvar=0.12, bump=0.00025, bumpsc=300, wear=0.65, wearc=(0.20, 0.17, 0.14), wearm=0.4, wearr=0.6, edge=0.004, dent=0.002, grime=0.6, streak=0.14, rust=0.17, rustsc=6, decals=[dict(img=decal(f'file{i}'), at=(0, y1 - 0.072, zf - 0.001), n=F, w=0.108, h=0.043, a=1, worn=0.08)])
        fr = P.box(-w / 2 + 0.010, y0, zf - 0.020, w / 2 - 0.010, y1, zf - 0.001, g, bev=0.0045, seg=3); P.box(-w / 2 + 0.028, y0 + 0.018, zf - 0.002, w / 2 - 0.028, y0 + 0.021, zf + 0.0012, g, bev=0.001); P.box(-w / 2 + 0.028, y1 - 0.021, zf - 0.002, w / 2 - 0.028, y1 - 0.018, zf + 0.0012, g, bev=0.001)
        fw, fh, fy = 0.120, 0.055, y1 - 0.072                               # label holder
        for a in ((-fw / 2, fy - fh / 2, fw / 2, fy - fh / 2 + 0.006), (-fw / 2, fy - fh / 2, -fw / 2 + 0.006, fy + fh / 2), (fw / 2 - 0.006, fy - fh / 2, fw / 2, fy + fh / 2)): P.box(a[0], a[1], zf - 0.002, a[2], a[3], zf + 0.003, chrome, bev=0.0008, seg=1)
        hy = y0 + 0.118                                                     # bar handle
        for x in (-0.062, 0.062): P.box(x - 0.008, hy - 0.010, zf - 0.002, x + 0.008, hy + 0.010, zf + 0.022, chrome, bev=0.003)
        P.tube([(-0.070, hy, zf + 0.026), (0.070, hy, zf + 0.026)], 0.0072, chrome, seg=10)
        P.box(0.098, hy - 0.014, zf - 0.002, 0.122, hy + 0.014, zf + 0.004, chrome, bev=0.002); P.box(0.106, hy - 0.004, zf + 0.003, 0.114, hy + 0.004, zf + 0.008, chrome, bev=0.001)
        for s in (-1, 1): P.box(s * (w / 2 - 0.022), y0 + 0.030, -d / 2 + 0.05, s * (w / 2 - 0.026), y0 + 0.165, zf - 0.020, ins, bev=0)       # tray sides
        P.box(-w / 2 + 0.026, y0 + 0.028, -d / 2 + 0.05, w / 2 - 0.026, y0 + 0.032, zf - 0.020, ins, bev=0); P.box(-w / 2 + 0.026, y0 + 0.030, -d / 2 + 0.05, w / 2 - 0.026, y0 + 0.165, -d / 2 + 0.054, ins, bev=0)
        z = -d / 2 + 0.07; R = P.R
        while z < zf - (0.05 if i not in (0, 2) else 0.40):
            t = R.uniform(0.008, 0.028); hh = R.uniform(0.185, 0.225); P.box(-0.20 + R.uniform(-0.01, 0.01), y0 + 0.033, z, 0.195 + R.uniform(-0.01, 0.01), y0 + 0.030 + hh, z + t, paper[R.randrange(3)], bev=0.001, seg=1, rot=(R.uniform(-0.05, 0.05), 0, 0)); z += t + R.uniform(0.002, 0.012)
    marks(P, w - 0.02, zf - 0.001, 1.235, 1.02, part='d3', xt=0.17)


# ------------------------------------------------------------------ 上着: work jacket dropped on the floor (cloth simulation), second state = searched through
HY, HZ = 0.112, 0.088      # hanging (props_coat.py): how far the hanger's bar lies under the peg, and in front of the wall
def jacket(pack=None, name='jacket', fabk=None, link=None, hang=False):
    """Sewing pattern (front / back sheets sharing their seams) -> cloth simulation -> pose A: thrown down, sleeves over the
    chest · pose B ('open'): one front pulled back, as after a search. Same vertices in both (loot.js blends A -> B).
    hang: on a clothes hanger at the wall instead (origin = the wall behind the peg)."""
    from mathutils.geometry import delaunay_2d_cdt
    P = (pack or K).prop(name, tile=576, lods=(), seed=23); s = 0.0245; sc = bpy.context.scene
    fab = mat(name + '_fab', 'caban', 0.34, **(fabk or dict(base=(0.088, 0.083, 0.056), keep=0.55, rough=0.88, nstr=0.7, noisec=0.16, grime=0.45, aod=0.05, bump=0.0012, bumpsc=42, over=dict(img=decal('jacket_c'), h=decal('jacket_h'), su=3.0, sv=0.8, d=0.0035))))
    lin = mat(name + '_lin', 'rough_linen', 0.30, **(link or dict(base=(0.115, 0.068, 0.030), keep=0.5, rough=0.8, nstr=0.5, grime=0.5, aod=0.05)))
    d = Vector((0.574, -0.819)); n = Vector((0.819, 0.574))
    def side(k):                                             # right half of the outline, hem centre -> collar centre
        ic = Vector((0.285, 0.42)) + d * 0.44; oc = ic + n * 0.125
        return [(k * x, y) for x, y in ((0.03, 0.0), (0.275, 0.0), (0.285, 0.42), tuple(ic), tuple(oc), (0.225, 0.66), (0.090, 0.695), (0.098, 0.765))]
    R_ = side(1); L_ = side(-1)
    # border points along the outline, tagged with the edge they lie on
    path = [(0.0, 0.0)] + R_[1:] + [(0.0, 0.765)] + L_[:0:-1]
    kinds = ['hem', 'side', 'side', 'cuff', 'side', 'side', 'side', 'neck', 'neck', 'side', 'side', 'side', 'cuff', 'side', 'side', 'hem']
    pts, tag = [], []
    for i, a in enumerate(path):
        b = path[(i + 1) % len(path)]; m = max(1, round(math.dist(a, b) / s))
        for k in range(m): pts.append((lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m))); tag.append((kinds[i], k == 0))
    nb = len(pts); poly = pts[:]
    ncl = round(0.765 / s); cl = [0]                          # centre line (front opening)
    for k in range(1, ncl): pts.append((0.0, 0.765 * k / ncl)); cl.append(len(pts) - 1)
    top = next(i for i, p in enumerate(poly) if abs(p[0]) < 1e-9 and p[1] > 0.7); cl.append(top)
    def inside(x, y):
        c = False
        for i in range(nb):
            (x0, y0), (x1, y1) = poly[i], poly[i - 1]
            if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
        return c
    def dist(x, y): return min(math.dist((x, y), p) for p in poly)
    j = 0; y = s * 0.7
    while y < 0.76:
        x = -0.66 + (j % 2) * s / 2
        while x < 0.66:
            px, py = x + P.R.uniform(-1, 1) * s * 0.12, y + P.R.uniform(-1, 1) * s * 0.12
            if abs(px) > s * 0.6 and inside(px, py) and dist(px, py) > s * 0.62: pts.append((px, py))
            x += s
        y += s * 0.866; j += 1
    E = [(i, (i + 1) % nb) for i in range(nb)] + list(zip(cl, cl[1:]))
    V2, _, F2, *_ = delaunay_2d_cdt([Vector(p) for p in pts], E, [], 1, 1e-5)
    F2 = [f for f in F2 if inside(sum(V2[i].x for i in f) / 3, sum(V2[i].y for i in f) / 3)]
    N2 = len(V2); near = lambda q, lim: q < lim
    # which vertices are sewn (shared by both sheets)?
    sewn = set()
    for i, p in enumerate(V2):
        for k in range(nb):
            if tag[k][0] == 'side' or (tag[k][1] and tag[k - 1][0] == 'side'):
                if (p - Vector(poly[k])).length < 1e-4: sewn.add(i); break
    centre = {i for i, p in enumerate(V2) if abs(p.x) < 1e-5}
    verts, faces, uvs, mats = [], [], [], []
    back = {i: i for i in range(N2)}; verts += [(p.x, p.y, 0.0) for p in V2]
    front = {}
    for i, p in enumerate(V2):
        if i in sewn: front[(i, 0)] = front[(i, 1)] = i
        elif i in centre: front[(i, 0)] = len(verts); verts.append((p.x, p.y, 1.0)); front[(i, 1)] = len(verts); verts.append((p.x, p.y, 1.0))
        else: front[(i, 0)] = front[(i, 1)] = len(verts); verts.append((p.x, p.y, 1.0))
    for f in F2:
        a, b, c = f
        if (V2[b] - V2[a]).cross(V2[c] - V2[a]) < 0: b, c = c, b
        faces.append((back[a], back[c], back[b])); uvs.append([(V2[i].x + 2.25, V2[i].y + 0.02) for i in (a, c, b)])
        h = 1 if (V2[a].x + V2[b].x + V2[c].x) > 0 else 0
        faces.append(tuple(front[(i, h)] for i in (a, b, c))); uvs.append([(V2[i].x + 0.75, V2[i].y + 0.02) for i in (a, b, c)])
    # rest shape: flat pattern; start pose: puffed sheets, sleeves folded over the chest
    A0 = [Vector((v[0], v[1], v[2])) for v in verts]; pose0 = []
    for v in A0:
        q = Vector((abs(v.x), v.y)); edge = min(1.0, dist(v.x, v.y) / 0.05); z = (0.012 + 0.030 * math.sqrt(edge)) * (1 if v.z > 0.5 else 0) + (0.006 if v.z < 0.5 else 0)
        p = Vector((v.x, v.y, z)); S_, Ar = Vector((0.232, 0.66)), Vector((0.292, 0.42)); ax = (Ar - S_).normalized(); out = Vector((-ax.y, ax.x)); t = (q - S_).dot(out)
        sx = 1 if v.x > 0 else -1
        if t > 0 and q.y < 0.70:
            al = (q - S_).dot(ax); r = 0.030 + (0.022 if sx > 0 else 0.0); arcl = PI * r                   # roll the sleeve over a small radius, then lay it flat on the chest
            if t < arcl: a = t / r; h = r * math.sin(a); up = r * (1 - math.cos(a)); zz = lambda k: up + k * math.cos(a); hh = h + 0
            else: h = -(t - arcl); up = 2 * r
            k = z - 0.02
            if t < arcl: a = t / r; h = (r + 0 - k) * math.sin(a); up = r - (r - k) * math.cos(a)
            else: h = -(t - arcl); up = 2 * r - k
            b = S_ + ax * al + out * h; ang = 0.10 if sx > 0 else -0.16                                    # different angles so they don't stack exactly
            if t > arcl: c0 = S_ + ax * al; w_ = min(1, (t - arcl) / 0.12); dv = b - c0; b = c0 + Vector((dv.x * math.cos(ang * w_) - dv.y * math.sin(ang * w_), dv.x * math.sin(ang * w_) + dv.y * math.cos(ang * w_)))
            p = Vector((sx * b.x, b.y, up + 0.022))
        pose0.append(p)
    world = (lambda p: Vector((-p.x, -(HZ + p.z), p.y - 0.685 - HY))) if hang else (lambda p: Vector((p.y - 0.36, p.x, p.z + 0.012)))                    # collar to +x, front up (Blender space)
    if hang:                                                                                              # two puffed sheets, a hand's breadth apart, meeting at the seams
        pose0 = [Vector((v.x, v.y, 0.0 if i in sewn else (1 if v.z > 0.5 else -1) * (0.010 + 0.034 * math.sqrt(min(1.0, dist(v.x, v.y) / 0.06))))) for i, v in enumerate(A0)]
    me = bpy.data.meshes.new('jk'); me.from_pydata([world(p) for p in A0], [(front[(i, 0)], front[(i, 1)]) for i in centre if 0.03 < V2[i].y < 0.66] if hang else [], faces); ob = bpy.data.objects.new('jk', me); sc.collection.objects.link(ob)
    lay = me.uv_layers.new(name='src'); k = 0
    for poly_, u in zip(me.polygons, uvs):
        for li, q in zip(poly_.loop_indices, u): lay.data[li].uv = q
    for i, v in enumerate(me.vertices): v.co = world(Vector((A0[i].x, A0[i].y, 0)))
    ob.shape_key_add(name='rest'); kb = ob.shape_key_add(name='start')
    rnd = P.R
    for i, p in enumerate(pose0): w = world(p); kb.data[i].co = w + (Vector((0, 0.006 * math.sin(w.x * 23 + 1) * math.cos(w.z * 19) * (i not in sewn), 0)) if hang else Vector((0, 0, 0.010 * math.sin(w.x * 23 + 1) * math.cos(w.y * 19) + 0.004 * rnd.random())))
    ob.active_shape_key_index = 1; kb.value = 1.0
    # colliders: floor, two sides and the hem push the cloth into folds, then let go
    def plane(name, size, loc, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = size; bpy.context.view_layer.update(); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        md = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = 0.004; o.collision.cloth_friction = 12; return o
    if hang:                                                                                              # the wall and the bar of the hanger
        fl = plane('wall', (3, 0.2, 3), (0, 0.1, 0)); cols = [fl]
        for sx in (-1, 1):
            for (x0, z0), (x1, z1) in (((0, -HY), (0.075, -HY - 0.004)), ((0.075, -HY - 0.004), (0.195, -HY - 0.036))):
                a_, b_ = Vector((sx * x0, -HZ, z0)), Vector((sx * x1, -HZ, z1)); bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0105, depth=(b_ - a_).length, location=(a_ + b_) / 2); o = bpy.context.object; o.rotation_euler = (b_ - a_).to_track_quat('Z', 'Y').to_euler(); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = 0.003; o.collision.cloth_friction = 20; cols.append(o)
        seam = {i for i in sewn if 0.09 <= abs(V2[i].x) < 0.20 and V2[i].y > 0.655}; vg0 = ob.vertex_groups.new(name='pin'); [vg0.add([i], 1.0, 'REPLACE') for i in seam]
    else:
        fl = plane('floor', (3, 3, 0.2), (0, 0, -0.1)); cols = [fl]
        for nm, size, p0, p1, p2 in (('l', (1.2, 0.1, 0.5), (0, 0.42, 0.25), (0, 0.292, 0.25), (0, 0.6, 0.25)), ('r', (1.2, 0.1, 0.5), (0, -0.42, 0.25), (0, -0.298, 0.25), (0, -0.6, 0.25)), ('h', (0.1, 1.2, 0.5), (-0.46, 0, 0.25), (-0.375, 0.0, 0.25), (-0.7, 0, 0.25)), ('c', (0.1, 1.2, 0.5), (0.50, 0, 0.25), (0.40, 0, 0.25), (0.7, 0, 0.25))):
            o = plane(nm, size, p0); cols.append(o)
            for fr, q in ((1, p0), (12, p0), (62, p1), (70, p1), (84, p2)): o.location = q; o.keyframe_insert('location', frame=fr)
    def cloth(o, end, rest=None, pin=None):
        md = o.modifiers.new('cl', 'CLOTH'); c = md.settings; c.quality = 9; c.mass = 0.30; c.air_damping = 1.5; c.tension_stiffness = 22; c.compression_stiffness = 12; c.shear_stiffness = 9; c.bending_stiffness = 4.5; c.tension_damping = 12; c.compression_damping = 12; c.shear_damping = 9; c.bending_damping = 1.5
        q = md.collision_settings; q.collision_quality = 4; q.distance_min = 0.004; q.use_self_collision = True; q.self_distance_min = 0.0045; q.self_friction = 6; md.point_cache.frame_start = 1; md.point_cache.frame_end = end
        if rest: c.rest_shape_key = o.data.shape_keys.key_blocks[rest]
        if pin: c.vertex_group_mass = pin; c.pin_stiffness = 1.0
        return md
    def run(o, end):
        for f in range(1, end + 1):
            sc.frame_set(f)
            if os.environ.get('GZ_DEBUG') and (f in (1, 12, 30, 50, 62, 84) or f == end): snap(f'{o.name}_{f:03d}')
        dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); return m
    def snap(nm):
        sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x, sc.render.resolution_y = 480, 400; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
        if not sc.camera: c = bpy.data.objects.new('dc', bpy.data.cameras.new('dc')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 42; c.location = (0.5, -1.7, 0.0) if hang else (0.35, -0.9, 1.5); c.rotation_euler = (Vector((0, 0, -0.45 if hang else 0)) - c.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(CACHE, 'prev', 'dbg', nm + '.png'); bpy.ops.render.render(write_still=True)
    sc.frame_start = 1; sc.frame_end = 200; t0 = time.time(); md = cloth(ob, 130, 'rest', 'pin' if hang else None)
    if hang: md.settings.use_sewing_springs = True; md.settings.sewing_force_max = 6.0
    mA = run(ob, 130); coA = [v.co.copy() for v in mA.vertices]
    print('jacket A', round(time.time() - t0), 's', [round(max(c[i] for c in coA) - min(c[i] for c in coA), 3) for i in range(3)], flush=True)
    # pose B: the wearer's left front is pinned along the zip and carried over to the side; the other sleeve slides off
    for o in cols[1:] if not hang else ob.children: bpy.data.objects.remove(o, do_unlink=True)
    me_b = me.copy()
    if hang:                                                                                              # unzipped: the threads between the fronts go
        bm_ = bmesh.new(); bm_.from_mesh(me_b); [bm_.edges.remove(e) for e in list(bm_.edges) if not e.link_faces]; bm_.to_mesh(me_b); bm_.free()
    ob2 = bpy.data.objects.new('jkB', me_b); sc.collection.objects.link(ob2); ob2.shape_key_clear()
    ob2.shape_key_add(name='rest'); kb = ob2.shape_key_add(name='start')
    for i, v in enumerate(A0): ob2.data.shape_keys.key_blocks['rest'].data[i].co = world(Vector((v.x, v.y, 0)))
    for i, c in enumerate(coA): kb.data[i].co = c
    kb.value = 1.0; ob2.active_shape_key_index = 1
    grab = {front[(i, 1)]: 1.0 for i in centre if 0.06 < V2[i].y < 0.62}
    for i, p in enumerate(V2):
        if i not in centre and 0 < p.x < 0.05 and 0.06 < p.y < 0.62: grab[front[(i, 1)]] = 1.0
    if hang: grab = {k: 1.0 for k in grab if A0[k].y < 0.46}
    slv = {i for i, v in enumerate(A0) if v.x > 0.42 and v.y < 0.30}                                     # that side's sleeve end is carried along first
    vg = ob2.vertex_groups.get('pin') or ob2.vertex_groups.new(name='pin'); mid = sum((coA[i] for i in grab), Vector()) / len(grab); ms = sum((coA[i] for i in slv), Vector()) / max(1, len(slv))
    if hang: slv = set()
    for i in list(grab) + list(slv) + (list(seam) if hang else []): vg.add([i], 1.0, 'REPLACE')
    def hook(ids, m0, keys, ax=0):
        e = bpy.data.objects.new('hk', None); sc.collection.objects.link(e); e.location = m0; g = ob2.vertex_groups.new(name='h' + str(len(ob2.vertex_groups))); [g.add([i], 1.0, 'REPLACE') for i in ids]
        bpy.context.view_layer.update(); h = ob2.modifiers.new('hk', 'HOOK'); h.object = e; h.vertex_group = g.name; h.strength = 1.0; h.matrix_inverse = e.matrix_world.inverted()
        for fr, dl, rx in keys: e.location = m0 + Vector(dl); e.rotation_euler = tuple(rx if q_ == ax else 0 for q_ in range(3)); e.keyframe_insert('location', frame=fr); e.keyframe_insert('rotation_euler', frame=fr)
        return e
    out = 1 if sum(world(A0[i]).y for i in grab) >= 0 else -1; out = 1                                       # x > 0 in the pattern = +y in Blender
    if hang: hs = [hook(list(grab), mid, ((1, (0, 0, 0), 0), (24, (-0.06, -0.17, 0.005), -0.7), (50, (-0.26, -0.15, 0.01), -1.9), (76, (-0.34, -0.035, 0.0), -2.75)), 2)]
    else: hs = [hook(list(slv), ms, ((1, (0, 0, 0), 0), (14, (0.0, 0.06, 0.16), -0.5), (34, (0.02, 0.24, 0.13), -1.6), (48, (0.02, 0.27, 0.03), -2.2))),
                hook(list(grab), mid, ((1, (0, 0, 0), 0), (22, (0, 0, 0.0), 0), (44, (0.0, 0.13, 0.17), -1.3), (66, (0.0, 0.27, 0.06), -2.5), (78, (0.0, 0.28, 0.018), -2.9)))]
    ob.hide_render = True
    cloth(ob2, 110, 'rest', 'pin'); mB = run(ob2, 110); coB = [v.co.copy() for v in mB.vertices]
    print('jacket B', round(time.time() - t0), 's', [round(max(c[i] for c in coB) - min(c[i] for c in coB), 3) for i in range(3)], flush=True)
    nbr = [set() for _ in verts]
    for f in faces:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])): nbr[a].add(b); nbr[b].add(a)
    def relax(co):
        for w in (0.55, -0.50, 0.55, -0.50, 0.35):                      # Taubin: no shrinking
            co = [c + (sum((co[j] for j in nbr[i]), Vector()) / len(nbr[i]) - c) * w for i, c in enumerate(co)]
        return co
    coA = relax(coA); coB = relax(coB)
    for o in hs + (cols if hang else [fl]): bpy.data.objects.remove(o, do_unlink=True)
    c0 = Vector([(max(c[i] for c in coA) + min(c[i] for c in coA)) / 2 for i in range(3)]); zmin = min(c.z for c in coA); fit = min(1.0, 0.74 / (max(c.x for c in coA) - min(c.x for c in coA)), 0.54 / (max(c.y for c in coA) - min(c.y for c in coA)))
    if hang: c0 = Vector((0, 0, 0)); zmin = -9.0; fit = 1.0
    for tag_, m, co, part in (('A', mA, coA, 'body'), ('B', mB, coB, 'open')):
        me2 = me.copy() if False else bpy.data.meshes.new('jk' + tag_); me2.from_pydata([Vector(((c.x - c0.x) * fit, (c.y - c0.y) * fit, (c.z if hang else max(0.001, (c.z - zmin) * fit)))) for c in co], [], faces)
        l2 = me2.uv_layers.new(name='src'); b = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['src'].data.foreach_get('uv', b); l2.data.foreach_set('uv', b); me2.materials.append(lin); me2.materials.append(fab)
        o = bpy.data.objects.new('jacket' + tag_, me2); sc.collection.objects.link(o); mark_sharp(me2, 181)
        md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.004; md.offset = 1; md.use_flip_normals = False; md.material_offset = 1; md.use_rim = True; md.material_offset_rim = 1; apply_mods(o); mark_sharp(o.data, 181)
        for p in o.data.polygons: p.use_smooth = True
        P.put(o, part, keepuv=True, twin='body' if tag_ == 'B' else None)
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.objects.remove(ob2, do_unlink=True); sc.frame_set(1)


SET = {'crate': crate, 'toolbox': toolbox, 'medcase': medcase, 'weaponbox': weaponbox, 'military': military, 'safe': safe, 'computer': computer, 'filing': filing, 'jacket': jacket}
if __name__ == '__main__': K.run(SET, ARGS)
