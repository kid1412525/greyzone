"""MASTER CUSTOM: 羅刹・白虹・宵闇の専用パーツ 15 点（GUN-11）。形はすべて自作の式。実在の部品・商標・ロゴは使わない。
道具（sdf / gun / paint / export / quick）は銃の作業場所（scratchpad の gunwt/tools/guns）にある物をそのまま使う。
焼く: export.py parts_mc:x_… OUT.glb --size=1024 --ss=2 と、--size=512 --light=only（軽い版）。見る: quick.py parts_mc:dressed_rasetsu OUT.jpg left q1 q3。焼いたら node tools/guns/files.mjs と node tools/icons.mjs。
原点 = ゲームで付く場所（銃口・銃身の付け根・レールの接点・握りの上端・弾倉の原点・銃床の軸）。mm、銃口は -Z、上は +Y、右は +X。
塗装（羅刹・白虹・宵闇の塗り）は胴の色だけを塗り替える。PLAIN の材質（satin polish brasst rubber）は塗られないので、3 丁それぞれの差し色はそこに置く。"""
import math
import numpy as np
from sdf import *
from tape import fx as mx
from gun import Gun
from paint import ss, lin, Mark
from lib import rail, sym, smooth, ridges, diamonds, coil, stipple, hexa, inside, L, R
from lib_b import to_origin, honey, side_uv
from lib_c import torx, scales, spl, inset, bar, seam

_ext = ext
def ext(o, *a): return _ext(path(o) if isinstance(o, list) else o, *a)
ENG = dict(fill=(.045, .040, .038), keep=.9)          # 彫り（塗装の上でも読める暗い線）
GOLDM = dict(col=np.array([.50, .335, .125]), own=True, ro=.30)
done = lambda g, **at: (setattr(g, 'at', at), setattr(g, 'pivot', {}), g)[2]
def tag(g, piece, x, y, z, items, size, **k):
    """左右どちらかの面に置く文字（x の符号で向きが決まる）"""
    d = L if x < 0 else R; g.marks.append(Mark(piece, at=(x, y, z), size=size, items=items, depth=k.pop('depth', .2), **{**ENG, **k}, **d))


# ================================================================ 羅刹 — 一式「修羅」。鬼の口、鬼の手、鬼の目。赤漆と金具
LACQ = dict(col=np.array([.120, .0065, .0055]), own=True, ro=.25, me=.30, scr=.45, tone=.14)      # 赤漆
BONE = dict(col=np.array([.34, .275, .185]), own=True, ro=.42, me=0.0, scr=.5, tone=.16)      # 爪と角
IRON = dict(col=lin(50, 48, 46), wear=.5, chip=.35)
RTH = math.radians


def x_rasetsu_barrel():
    """咆哮: 太い重銃身。先は牙の並ぶ口。灯りを抱く所（tac_anchor、付け根の 80 mm 先）は元の太さのまま"""
    g = Gun('x_rasetsu_barrel'); A = g.add; c = (0, 0); E = -252.0
    t = lathe([(-136, 0), (-136, 11.1, .3), (-16, 11.1, .3), (2, 11.1, .4), (4, 12.0, .4), (284, 12.0, .5), (284, 0)], 'z', c)
    A('tube', t.cut(cyl('z', c, 9.2, 150, 300, .2), .3), 'barrel', h=.42, tol=.08, dens=1.0, sides=56, col=lin(40, 39, 37), ltol=.8)
    n = lathe([(-19, 0), (-19, 15.6, .8), (-35, 15.6, .8), (-35, 0)], 'z', c); A('root nut', n.cut(cyl('z', (0, 17.4), 3.4, -40, -10, .3).pol('z', c, 10, 90), .5), 'phos', h=.28, tol=.06, dens=1.2, **IRON)
    A('root band', lathe([(-35.4, 0), (-35.4, 13.4, .6), (-39.6, 13.4, .6), (-39.6, 0)], 'z', c), 'brasst', h=.24, sides=56, **GOLDM)
    # 顎: 六つの稜が前へ開き、先で上下の牙になる
    b = lathe([(-129, 0), (-129, 12.8, .8), (-134, 14.0, 1.5), (-150, 14.6, 10), (-176, 20.0, 14), (-214, 21.6, 30), (-238, 21.0, 8), (E, 18.8, 1.2), (E, 0)], 'z', c)
    flat = ext(hexa(0, 0, 23.6, 30), 'z', -300, -100, .2); b = b.both(flat, 2.0)
    for i in range(3): b = b.cut(ext(path([(-163 - 15.5 * i, 4.8, 2.2), (-172.5 - 15.5 * i, 4.8, 2.2), (-166.5 - 15.5 * i, 26), (-154 - 15.5 * i, 26)]), 'x', -4.0, 4.0, 1.6).pol('z', c, 6, 90), .8)      # 後ろへ流れる噴き口
    teeth = None
    for i in range(6):      # 牙と牙のあいだ
        w = ext(path([(E - 20, 5.6), (E + 1, 5.2), (E + 17.5, 0, 1.4), (E + 1, -5.2), (E - 20, -5.6)]), 'y', 9, 40, .2)
        b = b.cut(w.rot('z', 60 * i + 30), .6)
    b = b.cut(lathe([(E - 9, 15.6), (E, 15.2, .5), (E + 20, 12.6, 3), (E + 24, 9.4, .6), (-60, 9.3)], 'z', c), .5)
    A('jaw', b, 'phos', h=.28, tol=.055, dens=1.35, sides=60, ltol=.7, soot=lambda P, N: .8 * ss(E + 16, E, P[:, 2]) * ss(18, 12, np.hypot(P[:, 0], P[:, 1])), **IRON)
    A('throat', tube('z', c, 14.9, 11.8, E + 6.5, E + 22, .6), 'satin', h=.24, dens=1.2, sides=56, **LACQ)
    A('jaw ring', tube('z', c, 15.9, 12, -147.5, -152.5, .7), 'brasst', h=.24, sides=56, **GOLDM)
    tag(g, 'tube', -11.1, 0, -112, [('t', '咆哮', 0, 0, 5.0, 'jp')], (18, 8)); tag(g, 'tube', 11.1, 0, -95, [('t', '大隅猟銃  12 GA', 0, 0, 2.6, 'jp')], (34, 5))
    g.use('soot', (0, 0, E), r=34, k=.7, axis='z'); g.use('touch', (0, 0, E), r=22, k=.7, only='jaw')
    for p in g.p: p.part = 'barrel'
    return done(g, muzzle=(0, 0, E))


def x_rasetsu_grip():
    """剛腕: 籠手を着けた腕が銃の腹をつかむ。四本の爪、赤漆の板、金の帯、樹脂の握り"""
    g = Gun('x_rasetsu_grip'); A = g.add
    hug = ext(sym([(15.0, -.5, 9), (23.5, 7.0, 8), (26.9, 17, 2), (30.0, 17, 1.2), (28.0, 3.0, 8), (17, -8.0, 6)]), 'z', -33, 33, 1.6)
    sd = hug.both(ext(path([(-33, -9), (33, -9), (33, -1, 6), (20, 5.0, 8), (-20, 5.0, 8), (-33, -1, 6)]), 'x', -40, 40, .3), 1.0)
    A('saddle', sd, 'anod', h=.3, tol=.06, dens=1.05, col=lin(46, 44, 43), wear=.45, chip=.3)
    for i, z in enumerate((-25.0, -8.4, 8.4, 25.0)):      # 爪: 節くれた指が殻をつかみ、赤い爪が食い込む
        y2 = 27.0 if i in (1, 2) else 21.0; k = 1 + .10 * abs(i - 1.5)
        f = wire([(19.0, -4.0, z), (28.6, 4.4, z * k), (31.0, 14.0, z * k)], 5.4).fuse(ball(29.0, 4.8, z * k, 6.5), 1.6).fuse(ball(31.0, 14.2, z * k, 5.9), 1.6)
        f = f.fuse(tube('y', (z * k, 30.6), 6.4, 3, 16.2, 18.4, .8), .8); A(f'finger{i}', f.mir(), 'phos', h=.28, tol=.055, dens=1.0, ltol=.7, **IRON)
        zk = z * k; h_ = y2 + 9 - 16.0; q = [(31.0, 16.0, zk, 4.9), (31.9, 16.0 + .34 * h_, zk * 1.01, 4.3), (31.3, 16.0 + .66 * h_, zk * 1.03, 2.9), (28.2, 16.0 + h_, zk * 1.05, .55)]; n = U(*[cap(a[:3], b[:3], a[3], b[3]) for a, b in zip(q, q[1:])])
        A(f'talon{i}', n.mir(), 'satin', h=.24, tol=.05, dens=1.1, ltol=.7, **BONE)
    b = ext(path([(-16.5, -5, 2), (17.5, -5, 2), (16.0, -22, 20), (17.6, -44, 30), (16.2, -70, 30), (18.4, -93, 4), (18.0, -98, 2), (-16.5, -98, 2), (-15.0, -84, 14), (-17.4, -64, 20), (-15.2, -40, 20), (-16.0, -20, 20)]), 'x', -14.6, 14.6, 9.5)
    A('grip', b, 'rubber', fine=b.bump(lambda x, y, z: -.55 * (.5 - .5 * mx.cos(y * 2 * math.pi / 3.6)) * smooth((-25 - y) / 2) * smooth((y + 84) / 2), 'goug'), h=.36, tol=.07, dens=1.15, hand=.6, col=lin(40, 37, 36))
    for i in range(4):      # 籠手の板が前に重なる
        y = -18.0 - 17.2 * i; s = ext(path([(-22.6, y + 1.2, 2), (-15.0, y + 2.4, 2), (4.0, y - 1.6, 3), (3.0, y - 12.0, 3), (-15.0, y - 17.4, 2), (-20.6, y - 16.6, 2)]), 'x', -17.8, 17.8, 8.5).cut(b.grow(.25), .2)
        A(f'plate{i}', s, 'satin', h=.28, tol=.055, dens=1.15, ltol=.7, **LACQ)
        A(f'rivet{i}', cyl('x', (y - 6.0, -6.2), 2.0, -18.9, 18.9, .9), 'brasst', h=.2, lod=False, **GOLDM)
    A('band', ext(path([(-18.4, -95.5, 1), (19.8, -95.5, 1), (19.8, -101.5, 1), (-18.4, -101.5, 1)]), 'x', -16.2, 16.2, 9.8), 'brasst', h=.28, **GOLDM)
    A('foot', ext(path([(-16.4, -101.2, .5), (18.0, -101.2, .5), (14.6, -109.0, 5), (-12.6, -109.0, 5)]), 'x', -14.6, 14.6, 6.5), 'phos', h=.3, **IRON)
    tag(g, 'grip', -14.6, -60, 7.6, [('t', '剛', 0, 5, 7.0, 'jp'), ('t', '腕', 0, -5, 7.0, 'jp')], (10, 22), depth=.45)
    g.use('touch', (0, -107, 0), r=14, k=.8, only='foot'); g.use('touch', (-28, 12, -24), (-28, 12, 24), r=8, k=.7)
    return done(g, hand=(0, -56, 0))


PGZ, PGY = (lambda u: (u - 642) / .9), (lambda v: (243.5 - v) / .9)
def x_rasetsu_pg():
    """鬼掌: 鬼の手の形の握り。掌に鱗、背に赤漆の骨、左に親指の棚、底に角"""
    g = Gun('x_rasetsu_pg'); A = g.add; q = lambda *p: [(PGZ(a[0]), PGY(a[1]), *a[2:]) for a in p]
    o = spl(q((603.4, 243.6, .5), (667, 243.6, .5)) + q((673.5, 262), (685.5, 281), (696.5, 302), (702.0, 322)) + q((703, 338, 5), (684, 349, 8), (648, 356, 4), (644, 349, 3)) + q((649.5, 334), (643.5, 320), (646.5, 306), (637.5, 293), (637.5, 280)) + q((628, 270.6, 7), (616, 270.4, 3), (615, 266, 3), (619, 254, 9), (613, 246.5, 6)), 3)
    b = ext(o, 'x', -18, 18, 9.0); ax = lambda y, z: z - (8 + (-y) * .38)
    W = lambda y, z: 15.2 + 2.6 * mx.exp(-((y + 48) / 24.0) ** 2) * smooth((ax(y, z) + 12) / 16) - 1.0 * smooth((-y - 84) / 20)
    b = b.warp(lambda x, y, z: (x * 18.0 / W(y, z), y, z), 'kishow1')
    b = b.fuse(cap((-14.2, -14.5, 2), (-15.6, -11.0, 27), 3.2, 4.4), 6.0)      # 親指の棚
    pan = inset(o, 5.4); lo = lambda x, y, z: smooth((-26 - y) / 3) * smooth((y + 104) / 3)
    tx = lambda x, y, z: mx.clip(-pan.d(z, y) / 1.0, 0, 1) * lo(x, y, z) * smooth((mx.abs(x) - 7) / 2.5) * (-.85 + 1.05 * scales(ax(y, z), -y, 5.4, 7.4))
    A('grip', b, 'poly', fine=b.bump(tx, 'kishot1'), h=.36, tol=.06, dens=1.3, col=lin(44, 40, 39), hand=.5, wear=.35)
    sp = ext(spl(q((669, 250, 1)) + q((676.5, 262.5), (688.5, 281), (699.5, 302), (705.2, 322)) + q((705.6, 334, 1.5), (699.5, 334, 1)) + q((698.6, 322), (692.5, 303), (681.6, 282.6), (669.4, 264)) + q((664.5, 252, 1)), 3), 'x', -5.6, 5.6, 2.2)
    A('spine', sp, 'satin', fine=sp.bump(lambda x, y, z: -.5 * mx.maximum(0, mx.cos(y * 2 * math.pi / 7.0)) ** 5 * smooth((-22 - y) / 2), 'kishos'), h=.24, tol=.05, dens=1.3, **LACQ)
    cp = ext(path(q((646, 346.5, 2), (701, 335.5, 2), (704.6, 341, 3), (694, 353, 5), (657, 364, 5), (641, 362, 3))), 'x', -15.8, 15.8, 5.5); A('end cap', cp, 'brasst', h=.28, tol=.055, **GOLDM)
    A('horn', cap((0, PGY(357), PGZ(686)), (0, PGY(371), PGZ(708)), 5.4, .9), 'phosd', h=.24, dens=1.1)
    A('wire hinge', cyl('x', (PGY(345.4), PGZ(667)), 2.6, -18.4, 18.4, .6), 'phosd', h=.2, dens=1.0)
    for sx in (-1, 1): A(f'crest{sx}', torx('x', (PGY(262), PGZ(655)), 4.6, sx * 10, sx * 15.9, .8), 'brasst', h=.2, dens=1.4, **GOLDM)
    tag(g, 'grip', 15.2, PGY(254.5), PGZ(640), [('t', '鬼掌', 0, 0, 5.2, 'jp')], (18, 8), depth=.3)
    g.use('hand', (0, -50, 20), r=42, k=.8); g.use('touch', (0, PGY(364), PGZ(660)), r=14, k=.7)
    return done(g)


def x_rasetsu_stock():
    """仁王: 銃床の後ろに継ぐ反動受け。二本の太い柱（油圧の筒とばね）が、金の鋲を打った板と厚いゴムを支える"""
    g = Gun('x_rasetsu_stock'); A = g.add; T, B = 53.5, -86.5; rim = lambda d: path([(-24.6 - d, T + d, 11), (24.6 + d, T + d, 11), (24.6 + d, B - d, 11), (-24.6 - d, B - d, 11)])
    fr = ext(rim(1.0), 'z', -4.5, 13, 1.6).cut(ext(rim(-1.2), 'z', -20, 7.0, .2), .4)
    for y in (26, -4, -34, -64): fr = fr.cut(box(23.9, 40, y - 9, y + 9, .5, 9.5, 1.6).mir(), .7)
    A('collar', fr, 'anod', h=.34, tol=.07, dens=1.0, col=lin(46, 44, 43), wear=.45, chip=.3)
    for i, y in enumerate((26, -4, -34, -64)): A(f'collar lacquer{i}', box(22.6, 24.9, y - 7.6, y + 7.6, 2, 8, .8).mir(), 'satin', h=.26, dens=1.0, **LACQ)
    for i, y in enumerate((22.0, -52.0)):      # 阿と吽
        A(f'cylinder{i}', lathe([(11, 0), (11, 17.5, 1.2), (15, 17.5, .8), (16, 14.6, .6), (29, 14.6, 1.0), (30.5, 11.0, .6), (30.5, 0)], 'z', (0, y)), 'phos', h=.28, tol=.055, sides=56, dens=1.1, **IRON)
        A(f'rod{i}', cyl('z', (0, y), 7.0, 28, 50, .4), 'polish', h=.26, sides=48)
        A(f'spring{i}', coil('z', (0, y), 13.2, 1.9, 29.5, 46.5, 3.2), 'satin', h=.24, tol=.055, ltol=.8, **LACQ)
        A(f'seat{i}', lathe([(44.5, 0), (44.5, 17.0, .6), (49.5, 17.0, .8), (49.5, 0)], 'z', (0, y)), 'brasst', h=.26, sides=56, **GOLDM)
    A('keel', box(-5.5, 5.5, -33, 3, 11, 50, 2.0).cut(cyl('x', (-15, 30.5), 8.0, -20, 20, .3), 1.0), 'anod', h=.3, col=lin(52, 50, 49), wear=.45, chip=.3)
    A('top bridge', ext(sym([(8, 50.5, 3), (15.5, 46, 4), (15.5, 41.8, 1), (8, 41.8, 1)]), 'z', 9, 51, 1.2), 'anod', h=.3, col=lin(46, 44, 43), wear=.45, chip=.3)
    bp = ext(rim(-.5), 'z', 49, 57.5, 1.8); A('butt plate', bp, 'phos', h=.34, dens=1.0, **IRON)
    for i, y in enumerate((38, 14, -10, -34, -58)): A(f'stud{i}', ball(23.0, y - 6, 53.2, 2.7).mir(), 'brasst', h=.2, lod=False, **GOLDM)
    pad = ext(path([(57, 52, 1.5), (70, 52.5, 10), (78, 38, 22), (77, -16, 160), (80.5, -66, 30), (80, -87, 9), (57, -86, 1.5)]), 'x', -25, 25, 7.5)
    for i in range(5): pad = pad.cut(ext(slot(63, 36 - 26.5 * i, 63, 22 - 26.5 * i, 2.0), 'x', 21, 60, .3).mir(), .7)
    A('butt pad', pad, 'rubber', fine=pad.bump(lambda x, y, z: -.9 * mx.maximum(0, mx.cos((y + mx.abs(x) * .5) * 2 * math.pi / 7.0)) ** 3 * smooth((z - 73) / 1.5) * smooth((19 - mx.abs(x)) / 1.5), 'niopad'), h=.42, tol=.085, dens=.95, col=lin(34, 32, 32))
    g.marks.append(Mark('top bridge', at=(0, 50.5, 30), u=(1, 0, 0), v=(0, 0, -1), size=(14, 8), items=[('t', '仁王', 0, 0, 5.6, 'jp')], depth=.25, **ENG))
    g.use('touch', (0, T, 2), r=16, k=.7, only='collar'); g.use('touch', (-20, B, 53), (20, B, 53), r=9, k=.8, only='butt plate'); g.use('oil', (0, 22, 36), r=12, k=.5); g.use('oil', (0, -52, 36), r=12, k=.5)
    return done(g)


def x_rasetsu_tac():
    """邪眼: 銃身の左に抱きつく一つ目。瞼の奥に白い灯り、下まぶたの端に赤い光、上に角"""
    g = Gun('x_rasetsu_tac'); A = g.add; bx, by = 10.6, -1.0; ex, ey = -16.0, 1.5
    b = ext(spl([(-3.5, 15, 3), (-3.5, -15, 3), (-16, -19.5), (-27, -14), (-33, 1.5), (-27, 17), (-16, 22.5)], 3), 'z', -34, 33, 3.2)
    b = b.both(ext(path([(-34, -18, 3), (-34, 21, 3), (10, 30), (33, 15, 10), (33, -12, 10), (10, -26)]), 'x', -60, 60, .3), 1.6)
    eye = spl([(ex - 15.5, ey - 1.5, 1.2), (ex - 6, ey + 9.5), (ex + 4, ey + 9.0), (ex + 12.5, ey + 1.0, 1.2), (ex + 4, ey - 8.0), (ex - 6, ey - 9.0)], 2); b = b.cut(ext(eye, 'z', -60, -24.5, .3), .8)
    for i in range(4): b = b.cut(ext(slot(-6 + 8.6 * i, 12, -1.5 + 8.6 * i, -9, 1.3), 'x', -60, -29.0 + .9 * i, .3), .5)      # 冷やす溝
    A('body', b, 'anodb', h=.28, tol=.05, dens=1.35, col=lin(42, 40, 39), wear=.42, chip=.28, soot=lambda P, N: .2 * ss(-24, -34, P[:, 2]))
    lid = ext(eye, 'z', -37.2, -25, .7).grow(1.6).cut(ext(eye, 'z', -60, 0, .2), .5); A('eyelid', lid, 'brasst', h=.2, tol=.045, dens=1.4, **GOLDM)
    A('eye floor', ext(eye, 'z', -26.5, -24, .2), 'satin', h=.26, dens=1.0, **LACQ)
    A('bezel', tube('z', (ex, ey), 8.0, 6.6, -33.0, -25.5, .4), 'phosd', h=.2, sides=48, dens=1.2)
    A('reflector', cyl('z', (ex, ey), 7.0, -31.0, -25.5, .2).cut(lathe([(-60, 6.5), (-31, 6.4), (-28.4, 4.0, 5), (-26.6, 1.4), (-26.6, 0), (-60, 0)], 'z', (ex, ey)), .08), 'polish', h=.28, tol=.08, dens=.6, lod=False)
    A('lamp', box(ex - 1.3, ex + 1.3, ey - 2.2, ey + 2.2, -28.0, -26.2, .3), 'lamp', h=.24, keep=True); g.lens.append(dict(kind='window', part='body', at=(ex, ey, -32.2), r=6.6, bow=.5, out=-1))
    lx, ly = -11.5, -14.2; A('laser tube', tube('z', (lx, ly), 3.6, 2.0, -38.0, -22, .4), 'brasst', h=.18, sides=40, **GOLDM); A('laser eye', cyl('z', (lx, ly), 2.1, -36.2, -30, .2), 'laser', h=.18, keep=True)
    A('horn', bar((-14, 19.5, 16), (-17.5, 29.5, -20), (0, 1, .3), (4.4, 3.8), (1.0, .9), .9).fuse(cap((-14, 18, 18), (-14, 20, 8), 5.0), 2.5), 'satin', h=.24, tol=.05, dens=1.2, **LACQ)
    cl = tube('z', (bx, by), 15.6, 11.15, -15, 17, .8).fuse(box(-6, 6, -12, 11, -15, 17, 1.5).cut(cyl('z', (bx, by), 11.15, -40, 40, .1), .2), 1.5).cut(box(bx + 9, bx + 20, by - .8, by + .8, -40, 40, .1), .2)
    cl = cl.fuse(box(bx + 12.5, bx + 19.5, by - 5.5, by + 5.5, -13, 15, 1.4).cut(box(0, 60, by - .8, by + .8, -40, 40, .1), .2), 1.0); A('clamp', cl, 'phos', h=.28, tol=.06, **IRON)
    for z in (-6.5, 8.5): A(f'clamp bolt{z}', torx('y', (z, bx + 16.4), 2.5, by + 1, by + 6.6), 'phosd', h=.18, dens=1.1, lod=False)
    A('switch', cyl('z', (-17, 2), 8.4, 30, 37.5, 1.2), 'rubber', fine=ridges(cyl('z', (-17, 2), 8.4, 30, 37.5, 1.2), 'z', (-17, 2), 20, 32, 36, 7.6, 'jasw', .6), h=.26, sides=48, dens=1.0)
    tag(g, 'body', -31.6, 1.5, -22.5, [('t', '邪', 0, 4.2, 6.2, 'jp'), ('t', '眼', 0, -4.2, 6.2, 'jp')], (9, 18), depth=.3)
    g.use('touch', (-17, 2, 36), r=12, k=.7); g.use('touch', (ex, ey + 12, -35), (ex, ey - 11, -35), r=7, k=.7, only='body')
    return done(g)


# ================================================================ 白虹 — 一式「貫日」。氷柱と雪の結晶。白い胴、磨いた銀、淡い氷の青
ICE = dict(col=np.array([.185, .275, .330]), own=True, ro=.17, me=.55, scr=.2, tone=.10)      # 氷の青（磨いた陽極酸化）
SILV = dict(col=np.array([.47, .48, .49]), own=True, ro=.27, me=.75, scr=.35, tone=.08)      # 白い銀
SNOWC = dict(col=np.array([.155, .165, .172]), own=True, ro=.58, me=0.0, tone=.08)      # 雪
WHITE = dict(col=lin(122, 126, 128), wear=.30, chip=.25)
DARK = dict(col=lin(46, 47, 49), wear=.4, chip=.3)
hexz = lambda R_, a=0.0: [(R_ * math.cos(RTH(60 * i + a)), R_ * math.sin(RTH(60 * i + a)), R_ * .10) for i in range(6)]
def prism(at, r, lo, hi, axis='z', tip=0, slant=1.5, a=0.0, er=.5):
    """六角の氷の柱。tip: -1 なら lo 側、+1 なら hi 側が斜めに削げて尖る"""
    u, v = at; h = ext(path([(u + q[0], v + q[1], q[2]) for q in hexz(r, a)]), axis, lo, hi, er)
    if tip:
        e, d = (lo, 1) if tip < 0 else (hi, -1)
        for i in range(6):
            t = RTH(60 * i + a + 30); k = slant * (1 + .35 * math.sin(2.1 * i + u + v)); n = (math.cos(t), math.sin(t)); rr = r * .866
            # 面ごとに傾きの違う切り口（結晶の先）
            P = facet(axis, (u, v), t, rr, e, d, k * r); h = h.both(P, .25)
    return h


def facet(axis, at, t, rr, e, d, run):
    """先を削ぐ一つの斜めの面（半空間）: 軸の上で e、面の位置 rr では e + d*run"""
    if axis == 'z':      # 基準: 外向き +y。面は (y=0,z=e) と (y=rr,z=e+d*run) を通る
        q = ext([(e, 0), (e + d * run * 3, rr * 3), (e + d * 600, rr * 3), (e + d * 600, -300), (e, -300)], 'x', -300, 300, .02)
        return q.rot('z', math.degrees(t) - 90).move(at[0], at[1], 0)
    q = ext([(0, e), (rr * 3, e + d * run * 3), (rr * 3, e + d * 600), (-300, e + d * 600), (-300, e)], 'z', -300, 300, .02)      # 軸 y: 外向き +x
    return q.rot('y', 90 - math.degrees(t)).move(at[1], 0, at[0])


def flake(axis, at, R_, lo, hi, w=1.25, n=2):
    """六花: 雪の結晶の浮き彫り"""
    u, v = at; arm = ext(path([(0, -w), (R_ - w, -w), (R_, 0), (R_ - w, w), (0, w)]), axis, lo, hi, .25)
    for i in range(n):
        q = R_ * (.44 + .28 * i); l = R_ * (.34 - .10 * i)
        for s_ in (-1, 1): a = s_ * RTH(58); c, k = math.cos(a), math.sin(a); nx, ny = -k * w * .8, c * w * .8; arm = arm.fuse(ext(path([(q - nx, -ny), (q + l * c - nx, l * k - ny), (q + l * c + nx, l * k + ny), (q + nx, ny)]), axis, lo, hi, .2), .3)
    return arm.pol(axis, (0, 0), 6, 90 if axis == 'x' else 0).fuse(ext(hexz(R_ * .26, 30), axis, lo, hi, .25), .3).move(*{'x': (0, u, v), 'y': (v, 0, u), 'z': (u, v, 0)}[axis])


def x_hakko_supp():
    """霜息: 六角の長い消音器。白い殻に氷柱の形の窓が長短まちまちに開き、奥に氷の青。口に六弁の銀の花。制退器の上からかぶせる"""
    g = Gun('x_hakko_supp'); A = g.add; c = (0, 0); F, B_ = -186.0, 92.0; ap = 25.4
    b = ext(hexz(ap / .866, 30), 'z', F, B_, 1.6).both(lathe([(F, 0), (F, 20.5, 2), (F + 24, 26.4, 20), (F + 64, 29.0), (B_ - 30, 29.0, 20), (B_, 23.0, 2), (B_, 0)], 'z', c), 1.2)
    b = b.cut(ext(hexz(22.9 / .866, 30), 'z', F + 40, B_ - 9, .4), .4).cut(cyl('z', c, 19.4, F + 10, 400, .3), .4)
    LEN = (128, 92, 150, 108, 138, 84)
    for i in range(6):      # 氷柱の窓: 後ろが広く、前へ細く尖る
        for j, (du, k) in enumerate(((-6.6, .66), (0.0, 1.0), (6.6, .52))):
            l = LEN[(i + 2 * j) % 6] * k; z1 = 38.0 - 5 * j; w = ext(path([(z1, du - 2.4, 1.6), (z1, du + 2.4, 1.6), (z1 - l * .45, du + 1.7), (z1 - l, du, .4), (z1 - l * .45, du - 1.7)]), 'y', 15, 60, .2)
            b = b.cut(w.rot('z', 60 * i + 30), .55)
        for du, l in ((-10.2, 54 + 9 * (i % 3)), (-3.4, 84 - 11 * (i % 2)), (3.4, 66 + 12 * (i % 2)), (10.2, 48 + 7 * ((i + 1) % 3))):      # 口からは浅い溝が迎えに伸びる（霜の筋）
            z0 = F + 31; w = ext(path([(z0, du - 1.5, 1.3), (z0, du + 1.5, 1.3), (z0 + l, du, .3)]), 'y', ap - .9, 60, .2); b = b.cut(w.rot('z', 60 * i + 30), .45)
    b = b.cut(ring([(F + 24.5, 24.9), (F + 27.5, 24.9), (F + 27.5, 60), (F + 24.5, 60)], 'z', c, .1), .3)
    A('shell', b, 'anodb', h=.30, tol=.055, dens=1.2, sides=60, ltol=.8, soot=lambda P, N: .5 * ss(F + 22, F, P[:, 2]), **WHITE)
    A('liner', ext(hexz(22.8 / .866, 30), 'z', F + 41, B_ - 10, .3).cut(cyl('z', c, 18.0, F + 10, 400, .2), .2).cut(box(-21.7, 21.7, -13.6, 13.6, -40, 400, 2), .2), 'satin', h=.5, tol=.1, dens=.75, **ICE)
    A('front band', ring([(F + 24.7, 22.5), (F + 27.3, 22.5), (F + 27.3, 25.7), (F + 24.7, 25.7)], 'z', c, .4).both(ext(hexz(25.1 / .866, 30), 'z', -400, 0, .2), .3), 'brasst', h=.26, tol=.055, sides=60, **GOLDM)
    A('rear ring', tube('z', c, 24.2, 11.7, B_ - 9, B_ + 3.5, .9).cut(cyl('z', (0, 25.4), 3.0, 0, 400, .3).pol('z', c, 18, 90), .5), 'polish', h=.28, tol=.06, sides=60)
    cp = lathe([(F - 9, 0), (F - 9, 14.5, 1.0), (F - 5.5, 19.0, 1.5), (F + 2, 20.6, .8), (F + 2, 0)], 'z', c).cut(lathe([(F - 20, 9.5), (F - 9, 7.6, .8), (F - 2, 5.3, .6), (F + 20, 5.3)], 'z', c), .2)
    for i in range(6): cp = cp.cut(ext(path([(13.0, -1.5, 1.2), (30, -4.6), (30, 4.6), (13.0, 1.5, 1.2)]), 'z', F - 30, F - 4.2, .3).rot('z', 60 * i), .5)
    A('petal cap', cp, 'polish', h=.24, tol=.05, dens=1.2, sides=60, soot=lambda P, N: .7 * ss(15, 7, np.hypot(P[:, 0], P[:, 1])))
    A('crown', flake('z', c, 13.6, F - 9.6, F - 8.4, .9, 1).cut(cyl('z', c, 7.9, -400, 0, .1), .2), 'brasst', h=.2, dens=1.2, lod=False, **GOLDM)
    A('bore', tube('z', c, 18.8, 5.3, F + 3, F + 9, .2), 'hole', h=.8, lod=False, dens=.3)
    for sx in (-1, 1): tag(g, 'shell', sx * 25.2, 0, 64, [('t', '霜息', 0, 0, 6.0, 'jp')], (20, 8), depth=.3) if sx < 0 else tag(g, 'shell', 25.2, 0, 64, [('t', '.338', 0, 0, 5.0, 'din')], (20, 8), depth=.3)
    g.use('soot', (0, 0, F), r=30, k=.7, axis='z'); g.use('touch', (0, 0, F - 4), r=20, k=.5, only='petal cap')
    return done(g, muzzle=(0, 0, F - 9))


def x_hakko_barrel():
    """垂氷: 前へ細る長い銃身。表の溝は氷柱のしずくの形で長さがまちまち。根元に六角の結晶が咲き、先は細身の六角の制退器"""
    g = Gun('x_hakko_barrel'); A = g.add; c = (0, 0); M = -326.0; W2 = dict(col=lin(112, 117, 120), own=True, ro=.50, wear=.3, chip=.12, line=0)
    b = lathe([(-268, 0), (-268, 9.6, .4), (-240, 10.4, 8), (-60, 12.2, 60), (60, 12.4, 2), (84, 12.4, 3), (96, 13.2, 6), (300, 13.6, 6), (318, 15.6, 6), (432, 15.6, .8), (432, 0)], 'z', c)
    LN = (190, 120, 226, 150, 206, 132, 176, 108)
    for i, l in enumerate(LN):      # しずく形の溝: 根元が丸く太く、先へ細く消える
        w = path([(46, 2.9, 2.6), (46, -2.9, 2.6), (30, -3.0, 20), (46 - l * .6, -1.6, 60), (46 - l, 0, .5), (46 - l * .6, 1.6, 60), (30, 3.0, 20)]); k = ext(w, 'y', 6, 40, .3).both(lathe([(-300, 9.6), (-180, 9.7), (20, 9.5), (46, 12.9), (46, 40), (-300, 40)], 'z', c), .3)
        b = b.cut(k.rot('z', 45 * i + 22.5), .5)
    b = b.cut(cyl('z', c, 4.9, -400, -230, .1), .3)
    A('barrel', b, 'barrel', h=.34, tol=.075, dens=1.15, sides=56, ltol=1.0, soot=lambda P, N: .5 * ss(-215, -268, P[:, 2]), **W2)
    for i in range(8):      # 溝の底の氷
        l = LN[i]; w = path([(42, 2.0, 1.8), (42, -2.0, 1.8), (46 - l * .6, -1.1, 50), (54 - l, 0, .3), (46 - l * .6, 1.1, 50)]); A(f'ice{i}', ext(w, 'y', 7.5, 30, .2).both(lathe([(-300, 0), (-300, 9.75), (-180, 9.9), (20, 9.9), (60, 9.9), (60, 0)], 'z', c), .15).rot('z', 45 * i + 22.5), 'satin', h=.34, tol=.07, dens=.9, lod=False, **ICE)
    # 根元の結晶: 長さの違う六角の柱が銃身を囲む
    for i, (l, r) in enumerate(((36, 4.4), (19, 3.6), (28, 4.2), (47, 4.6), (23, 3.7), (33, 4.3), (17, 3.5), (41, 4.5), (25, 3.9))):
        t = RTH(40 * i + 90); q = (14.0 * math.cos(t), 14.0 * math.sin(t)); A(f'crystal{i}', prism(q, r, 72 - l, 73.5, tip=-1, slant=1.7, a=17 * i), 'satin' if i % 3 else 'polish', h=.26, tol=.05, dens=1.1, ltol=.7, **(ICE if i % 3 else {}))
    A('crystal seat', tube('z', c, 18.4, 12.2, 67.5, 74.5, .9), 'polish', h=.26, tol=.055, sides=56)
    br = ext(hexz(13.0, 30), 'z', M, -258, .9).both(lathe([(M, 0), (M, 10.6, .6), (M + 8, 13.2, 3), (-266, 13.2, 3), (-258, 10.8, .5), (-258, 0)], 'z', c), .6)
    for i in range(4): z = M + 13 + 12.4 * i; br = br.cut(ext(path([(z, -3.6, 1.2), (z + 6.6, -3.6, 1.2), (z + 8.6, 3.6, 1.2), (z + 2.0, 3.6, 1.2)]), 'x', 4, 30, .3).mir(), .5)
    br = br.cut(ext(slot(M + 16, 0, M + 24, 0, 1.3), 'y', 5, 30, .2), .4).cut(lathe([(M - 5, 7.0), (M, 6.4), (M + 2, 5.0, .4), (-250, 5.0)], 'z', c), .3)
    A('brake', br, 'polish', part='mdev', h=.25, tol=.05, dens=1.3, sides=48, soot=lambda P, N: .75 * ss(-262, M, P[:, 2]))
    tag(g, 'barrel', -12.2, 0, 57.5, [('t', '垂氷', 0, 0, 4.2, 'jp')], (12, 6)); g.use('soot', (0, 0, M), r=26, k=.8, axis='z')
    for p in g.p:
        if p.part == 'body': p.part = 'barrel'
    done(g, muzzle=(0, 0, M)); g.pivot = {'mdev': (0, 0, -262)}; return g


def x_hakko_grip():
    """霜柱: 地面から立つ霜の柱の束。六角の針が長さをずらして束になり、前の二本は倒れて二脚になる"""
    g = Gun('x_hakko_grip'); A = g.add
    sd = ext(path([(-19, 0, .5), (19, 0, .5), (21.5, -4.0, 2), (17.5, -12.0, 3), (-17.5, -12.0, 3), (-21.5, -4.0, 2)]), 'z', -40, 27, 1.2).cut(ext(path([(-22, -5.0, 1), (-14.5, -5.0, 1), (-12.5, -14, 1), (-22, -14, 1)]), 'z', -60, -9, .3).mir(), .6)
    A('saddle', sd, 'anodb', h=.3, tol=.06, dens=1.0, **WHITE)
    P = 11.4; N_ = [(0, 0, 104, 7.2), (P, 0, 84, 6.7), (-P, 0, 92, 6.7), (P / 2, P * .866, 98, 6.8), (-P / 2, P * .866, 78, 6.6), (P / 2, -P * .866, 88, 6.7), (-P / 2, -P * .866, 101, 6.9), (0, 1.732 * P, 66, 6.0), (P * .98, P * 1.70, 46, 4.8), (-P * .98, P * 1.72, 54, 5.0)]
    for i, (x, z, l, r) in enumerate(N_):      # ext の軸 y は (z, x) の順
        n = prism((z, x), r, -l, -8, 'y', tip=-1, slant=1.25, a=30 + 4 * math.sin(3 * i), er=.6); ic = i in (1, 4, 6, 8)
        A(f'needle{i}', n, 'satin' if ic else 'anodb', h=.28, tol=.055, dens=1.1, ltol=.7, hand=.35, **(ICE if ic else dict(WHITE, wear=.45)))
    A('tie', ext(path([(q[0], q[1], 5) for q in hexz(23.0, 0)]), 'y', -31.5, -26.0, .8).cut(ext(path([(q[0], q[1], 4) for q in hexz(21.0, 0)]), 'y', -60, 0, .2), .3), 'polish', h=.26, tol=.055, dens=1.1)
    for sx in (-1, 1):      # 前へたたんだ二脚
        A(f'leg{sx}', prism((sx * 15.5, -9.4), 5.0, -148, -14, tip=-1, slant=2.2, a=30), 'satin', h=.28, tol=.055, dens=.95, ltol=.8, **ICE)
        A(f'leg ring{sx}', ext(path([(sx * 15.5 + q[0], -9.4 + q[1], .6) for q in hexz(5.9, 30)]), 'z', -96, -89, .5), 'polish', h=.24, dens=1.0); A(f'leg pivot{sx}', torx('x', (-9.4, -13.5), 4.2, sx * 14, sx * 22.4, .6), 'brasst', h=.2, dens=1.3, **GOLDM)
    g.marks.append(Mark('saddle', at=(-19.5, -8.0, 9), items=[('t', '霜柱', 0, 0, 4.4, 'jp')], size=(14, 6), depth=.3, **ENG, **L))
    g.use('hand', (0, -56, 0), r=40, k=.5); g.use('dust', (0, -10, -140), r=14, k=.5)
    return done(g, hand=(0, -50, 2))


def x_hakko_pg():
    """六花: 白い殻に六角の目の滑り止め。両脇に銀の雪の結晶、背に氷の青の骨"""
    g = Gun('x_hakko_pg'); A = g.add; cs, sn = math.cos(RTH(29)), math.sin(RTH(29))
    o = path([(51.6, -13.4, .5), (89.1, -13.4, .3), (89.1, .3, 9), (108.6, .3, 3), (109.6, -2.6, 3), (101.0, -10.0, 8), (97.0, -18.0, 9), (97.6, -27.0, 14), (103.6, -38.0, 26), (120, -65, 60), (138.0, -91.5, 5), (136.0, -99.0, 4), (113.9, -112.0, 8), (89.4, -122.0, 5), (82.6, -118.0, 4), (83.6, -105, 10), (76.5, -92, 9), (78.0, -82, 9), (70.0, -68, 9), (72.0, -58, 9), (62.5, -44, 10), (52.5, -36, 5)])
    hw = lambda y: 13.6 + 2.6 * smooth((-y - 14) / 34) - 1.0 * smooth((-y - 78) / 30)
    b = ext(o, 'x', -16, 16, 7.5).warp(lambda x, y, z: (x * 16.0 / hw(y), y, z), 'rokkaw')
    pan = path([(66, -38, 5), (92, -31, 7), (105, -51, 30), (127, -87, 6), (117, -103, 6), (92, -112, 6), (86, -92, 14), (74, -64, 16)]); u_ = lambda x, y, z: (z - 72) * cs - (-13.2 - y) * sn; v_ = lambda x, y, z: (-13.2 - y) * cs + (z - 72) * sn
    ctr = (-62.0, 95.0); ms = lambda x, y, z: smooth((mx.abs(x) - 7) / 2) * smooth((mx.sqrt((y - ctr[0]) ** 2 + (z - ctr[1]) ** 2) - 15.2) / .8)
    b = b.cut(cyl('x', ctr, 14.7, 12, 40, .1).mir(), .3)
    sh = b.bump(lambda x, y, z: -1.25 * mx.clip(-pan.d(z, y) / .5, 0, 1) * smooth((mx.abs(x) - 7) / 2), 'rokkash', 1.5); A('shell', sh, 'poly', h=.36, tol=.06, dens=1.2, hand=.4, **WHITE)
    rb = b.grow(-.35).both(ext(pan, 'x', -30, 30, .4).grow(-.55), .5).cut(box(-7.5, 7.5, -200, 50, 0, 200, .2), .3)
    A('panels', honey(rb, lambda x, y, z: (u_(x, y, z), v_(x, y, z)), ms, 'rokkahc', 4.6, .75, .7), 'rubber', h=.32, tol=.06, dens=1.35, ltol=.8, hand=.4, col=lin(58, 62, 66))
    for sx in (-1, 1):
        x0 = sorted((sx * 11, sx * 17.3)); A(f'medal{sx}', cyl('x', ctr, 14.6, *x0, .7).cut(cyl('x', ctr, 12.9, *sorted((sx * 16.0, sx * 30)), .2), .3), 'satin', h=.26, tol=.05, dens=1.3, sides=56, **SILV)
        A(f'medal ice{sx}', cyl('x', ctr, 13.1, *sorted((sx * 12, sx * 16.05)), .1), 'satin', h=.3, dens=1.1, lod=False, **ICE); A(f'flake{sx}', flake('x', ctr, 12.3, *sorted((sx * 15.6, sx * 17.1)), 1.0), 'satin', h=.2, tol=.045, dens=1.5, **SILV)
    sp = ext(path([(95.0, -28, 1), (99.4, -24.5, 1), (105.4, -37.0, 26), (122.0, -64.2, 60), (139.4, -90.4, 1.5), (132.0, -94.0, 1), (113.5, -66.5, 60), (96.0, -36, 20)]), 'x', -4.6, 4.6, 1.4); A('spine', sp, 'satin', h=.24, tol=.05, dens=1.3, **ICE)
    A('cap', ext(path([(81.6, -117.5, 2), (91, -119.5, 3), (114, -109.5, 8), (137, -96.5, 2), (137.5, -102.5, 2), (115, -116.5, 8), (90, -127.0, 3), (81.6, -122.5, 2)]), 'x', -14.4, 14.4, 2.2), 'polish', h=.28, tol=.055)
    A('grip key', box(-11.5, 11.5, -14.4, 1.7, 86.6, 97.4, .4), 'hole', h=.8, tol=.25, dens=.3)
    g.use('hand', (0, -60, 100), r=42, k=.7); to_origin(g, (0, -12.2, 70)); return done(g)


def x_hakko_stock():
    """根雪: 角ばった骨組みの上に、積もった雪の形の頬当て。縁からしずくが垂れる。下に氷柱の脚、後ろに厚い肩当て"""
    import mrad
    g = Gun('x_hakko_stock'); A = g.add; mrad.hinge(g, lin(120, 124, 126), lin(116, 120, 122), 'body')
    fr = ext(path([(166, 50, 2), (356, 56.5, 3), (372, 60, 2), (372, -69, 2), (352, -69, 5), (330, -52, 8), (252, -14, 14), (206, -1.0, 8), (166, -1.0, 2)]), 'x', -12.6, 12.6, 2.6)
    for q in ([(196, 36.5, 3), (238, 39, 3), (214, 12.5, 3), (196, 12.5, 3)], [(252, 39.5, 3), (298, 42, 3), (268, 1.5, 3), (229, 14.5, 3)], [(312, 43, 3), (346, 45, 3), (346, -38, 4), (330, -35, 4), (281, -6.0, 4)]): fr = fr.cut(ext(path(q), 'x', -40, 40, .3), 1.0)      # 氷の割れ目のような三つの窓
    A('frame', fr, 'anodb', h=.34, tol=.075, dens=1.05, ltol=1.0, **WHITE)
    # 雪: 上はなだらか、裾は長さの違うしずく
    top = [(176, 58.0, 4), (182, 65.5, 8), (205, 69.4, 30), (262, 71.6, 60), (316, 70.0, 30), (336, 66.0, 8), (341, 58.0, 4)]; X = [(334, 47), (326, 53), (318, 38), (309, 53), (300, 45), (291, 54), (281, 30), (270, 54), (260, 43), (250, 54), (240, 35), (229, 53), (219, 45), (208, 53), (198, 40), (188, 52)]
    sn_ = ext(path(top + [(z, y, 3.0 if i % 2 else 2.2) for i, (z, y) in enumerate(X)] + [(178, 50, 2)]), 'x', -19.5, 19.5, 5.5).cut(ext(path([(160, 20), (360, 20), (360, 57.4, .5), (160, 50.9, .5)]), 'x', -12.9, 12.9, .2), .3)
    A('snow', sn_, 'satin', h=.34, tol=.06, dens=1.2, ltol=.8, **SNOWC)
    for z in (214, 300): A(f'snow bolt{z}', torx('x', (57.5, z), 4.0, 16, 20.3, .7).mir(), 'brasst', h=.2, dens=1.3, **GOLDM)
    pt_ = prism((322, 0), 7.2, -112, -40, 'y', tip=-1, slant=2.4, a=0) ; A('icicle foot', pt_, 'satin', h=.28, tol=.055, dens=1.0, **ICE)
    A('foot collar', ext(path([(322 + q[0], q[1], 1) for q in hexz(9.2, 0)]), 'y', -64, -53, .8), 'polish', h=.26, dens=1.0)
    for y in (42, -48): A(f'rod{y}', cyl('z', (0, y), 4.8, 368, 384, .4), 'polish', h=.26, dens=.8)
    bp = ext(path([(378, 62, 2.5), (385, 62, 2.5), (385, -78, 2.5), (378, -78, 2.5)]), 'x', -15.5, 15.5, 1.6); A('butt plate', bp, 'anodb', h=.3, **WHITE)
    pd = ext(path([(384.5, 61, 1), (397, 62, 9), (403, 42, 24), (400.5, -6, 130), (405, -58, 30), (403.5, -80, 9), (384.5, -77, 1)]), 'x', -17.5, 17.5, 6.5)
    A('butt pad', honey(pd, lambda x, y, z: (x, y), lambda x, y, z: smooth((z - 397) / 1.5) * smooth((12.8 - mx.abs(x)) / 1.0), 'neyukip', 6.2, .9, .9), 'rubber', h=.38, tol=.075, dens=1.05, col=lin(50, 53, 57))
    tag(g, 'frame', -12.6, 4.5, 181, [('t', '根雪', 0, 0, 6.0, 'jp')], (18, 9), depth=.35)
    g.use('touch', (0, 71, 200), (0, 71, 320), r=14, k=.4, only='snow'); g.use('dust', (0, -105, 322), r=14, k=.6); to_origin(g, (0, 50, 150)); return done(g)


# ================================================================ 宵闇 — 一式「丑三」。月と夜。青紫の胴、銀、薄い金
NIGHT = dict(col=np.array([.030, .022, .060]), own=True, ro=.34, me=.55, scr=.3, tone=.12)
CLOTH = dict(col=np.array([.026, .021, .044]), own=True, ro=.86, me=0.0, tone=.16)
MOON = dict(col=np.array([.46, .45, .41]), own=True, ro=.34, me=.45, tone=.14, scr=.3)      # 月の光
VIOL = dict(col=lin(41, 40, 49), wear=.38, chip=.25)
def crescent(axis, at, r, shift, lo, hi, r2=None, er=.2, fl=.35): s = cyl(axis, at, r, lo, hi, er); return s.cut(cyl(axis, (at[0] + shift[0], at[1] + shift[1]), r2 or r * .86, lo - 1, hi + 1, .1), fl)


def x_yoiyami_supp():
    """衣擦れ: 消音器の上からかぶせる布の袖。斜めに重ねて巻いた夜色の布、銀の組み紐、口に三日月"""
    g = Gun('x_yoiyami_supp'); A = g.add; c = (0, 0); F, B_ = -50.0, 72.0
    s = lathe([(F + 4, 0), (F + 4, 23.4, 2.5), (F + 14, 25.2, 8), (B_ - 14, 25.0, 8), (B_ - 3, 23.6, 2), (B_ - 3, 0)], 'z', c).cut(cyl('z', c, 21.1, -24, 200, .2), .3).cut(cyl('z', c, 9.5, -200, 0, .2), .3)
    PI = 15.0
    def wrap(x, y, z):
        t = (z + PI * mx.arctan2(y, x) / (2 * math.pi) * 1.0) / PI; f = t - mx.floor(t); fold = .16 * mx.sin(z * 1.9 + 5 * mx.arctan2(y, x)) * mx.sin(z * .55 - 2 * mx.arctan2(y, x))
        return .95 * f * smooth((1 - f) / .07) - .50 + fold + .07 * mx.sin(z * 5.2) * mx.sin(mx.arctan2(y, x) * 118)      # 重なりの段・しわ・織り目
    A('cloth', s, 'rubber', fine=s.bump(wrap, 'kinuw', 1.4), h=.34, tol=.065, dens=1.5, sides=64, ltol=.9, **CLOTH)
    for i, z in enumerate((-34.0, 8.0, 53.0)):      # 組み紐
        for k in (-1, 1): r_ = lathe([(z + 1.45 * k - 1.3, 0), (z + 1.45 * k - 1.3, 26.5, 1.25), (z + 1.45 * k + 1.3, 26.5, 1.25), (z + 1.45 * k + 1.3, 0)], 'z', c).cut(cyl('z', c, 23.6, -200, 200, .1), .1); A(f'cord{i}{k}', r_, 'satin', fine=r_.bump(lambda x, y, z, k=k: -.22 * (.5 + .5 * mx.cos(mx.arctan2(y, x) * 64 + k * z * 2.6)), f'kcord{k}'), h=.24, tol=.055, dens=1.5, sides=64, col=np.array([.30, .30, .33]), own=True, ro=.5)
        A(f'knot{i}', ball(-25.4, 0, z, 3.0).fuse(wire([(-26.0, -1, z), (-26.4, -9.5, z + 2.2)], 1.25), 1.0).fuse(wire([(-26.0, -1, z), (-26.3, -8.0, z - 2.6)], 1.25), 1.0), 'satin', h=.22, dens=1.2, col=np.array([.30, .30, .33]), own=True, ro=.5)
    A('rear ring', tube('z', c, 24.4, 20.95, B_ - 4.5, B_, .9), 'phos', h=.28, sides=60, **VIOL)
    fc = lathe([(F - 3, 0), (F - 3, 19.5, 1.6), (F + 1, 23.6, 1.8), (F + 6, 23.6, .8), (F + 6, 0)], 'z', c).cut(lathe([(F - 20, 9.5), (F - 3, 7.0, .8), (F + 3, 5.2, .4), (F + 60, 5.2)], 'z', c), .2).cut(cyl('z', c, 17.6, F - 20, F - 1.9, .3), .3)
    A('front cap', fc, 'phos', h=.25, tol=.05, sides=60, soot=lambda P, N: .6 * ss(14, 6, np.hypot(P[:, 0], P[:, 1])), **VIOL)
    A('moon', crescent('z', c, 16.6, (4.6, 2.6), F - 3.4, F - 1.0, 13.2), 'satin', h=.2, tol=.045, dens=1.4, **MOON)
    A('bore', tube('z', c, 20, 5.2, F + 5, F + 24, .2), 'hole', h=.9, lod=False, dens=.3)
    g.use('soot', (0, 0, F), r=24, k=.5, axis='z'); return done(g, muzzle=(0, 0, F - 3))


def x_yoiyami_barrel():
    """薄月: 消音器と一体の長い銃身（元より 40 mm 長い）。左右の面に新月から満月までの窓が並び、奥で銀の筒が光る"""
    g = Gun('x_yoiyami_barrel'); A = g.add; c = (0, 3.0); F, B_ = -197.0, 6.0; r = 20.8
    b = lathe([(F, 0), (F, 16.4, 1.2), (F + 3.5, 19.4, 2.0), (F + 7, 20.8, 1.5), (B_, 20.8, .6), (B_, 0)], 'z', c).cut(cyl('z', c, 18.3, F + 6, 60, .2), .3)
    Z_ = [-22 - 19.5 * i for i in range(6)]; R_ = 7.4; sh = (3.6, 7.2, None, None, -7.2, -3.6)
    for z, k in zip(Z_, sh):      # 細い月 → 半月 → 満月 → 欠けていく
        w = cyl('x', (c[1], z), R_, 8, 40, .2)
        if k is not None: w = w.cut(cyl('x', (c[1], z + k), R_ * (1.02 if abs(k) < 5 else 1.25), 0, 60, .1), .25)
        b = b.cut(w.mir(), .45)
    for z in (-10.5, -131.0): b = b.cut(ring([(z - .7, 20.1), (z + .7, 20.1), (z + .7, 30), (z - .7, 30)], 'z', c, .1), .3)
    for i in range(7): b = b.cut(ring([(-141.0 - 6.6 * i - 1.5, 19.7), (-141.0 - 6.6 * i + 1.5, 19.7), (-141.0 - 6.6 * i + 1.5, 30), (-141.0 - 6.6 * i - 1.5, 30)], 'z', c, .3), .6) if i else b
    A('shell', b, 'anodb', h=.28, tol=.05, dens=1.35, sides=64, ltol=.8, soot=lambda P, N: .4 * ss(F + 20, F, P[:, 2]), **VIOL)
    A('moonlight', tube('z', c, 18.5, 17.0, F + 30, B_ - 2, .2), 'satin', h=.4, tol=.09, sides=60, dens=.9, **MOON)
    for z in (-10.5, -131.0): A(f'hoop{z}', tube('z', c, 21.15, 19, z - .65, z + .65, .2), 'brasst', h=.24, sides=64, lod=False, **{**GOLDM, 'col': np.array([.46, .37, .21])})
    A('cap', lathe([(F - 2.5, 0), (F - 2.5, 13.4, 1.0), (F + 1, 16.6, .8), (F + 8, 16.6), (F + 8, 0)], 'z', c).cut(lathe([(F - 20, 8.5), (F - 2.5, 6.6, .8), (F + 3, 5.0, .5), (F + 60, 5.0)], 'z', c), .2).cut(cyl('z', (0, 3 + 13.2), 1.7, F - 30, F + 1, .2).pol('z', c, 6, 90), .3), 'polish', h=.24, tol=.05, sides=60, dens=1.2, soot=lambda P, N: .75 * ss(15, 6, np.hypot(P[:, 0], P[:, 1] - 3)))
    A('core', cyl('z', c, 17.2, F + 8, F + 31, .2).cut(cyl('z', c, 5.0, -400, 400, .1), .2), 'hole', h=1.0, lod=False, dens=.3); A('root', cyl('z', c, 14.0, 2, 24, .5), 'phos', h=.4, dens=.6, **VIOL)
    g.marks.append(Mark('shell', at=(0, 3 + 20.8, -66), u=(0, 0, 1), v=(1, 0, 0), size=(24, 9), items=[('t', '薄月', 0, 0, 6.4, 'jp')], depth=.3, **ENG))
    g.use('soot', (0, 3, F), r=24, k=.7, axis='z')
    for p in g.p: p.part = 'barrel'
    return done(g, muzzle=(0, 3, F - 2.5))


def x_yoiyami_grip():
    """影踏み: 三日月に反った細い前の握り。前の縁に銀の刃、布目の滑り止め"""
    from parts_fg import clamp
    g = Gun('x_yoiyami_grip'); A = g.add; clamp(g, -22, 22, 14.2, -8.0, col=lin(44, 42, 54), screws=(0,))
    of = lambda d=0.0: spl([(-17.5 - d, -6.5, 2), (18.5, -6.5, 2), (13.5, -14)] + [(5.5, -34), (1.6, -52), (1.8, -70), (6.5, -88), (17.0, -106.5, 1.2), (4.5, -106.0), (-8.0 - d, -98), (-17.0 - d, -81), (-21.2 - d, -59), (-21.3 - d, -37), (-18.9 - d, -18)])
    b = ext(of(), 'x', -12.6, 12.6, 7.5); 
    f = lambda x, y, z: -.55 * smooth((-20 - y) / 2) * smooth((y + 92) / 3) * smooth((mx.abs(x) - 5.5) / 2) * (1 - mx.maximum(mx.cos((y + z) * 2 * math.pi / 4.4), 0) ** .6 * mx.maximum(mx.cos((y - z) * 2 * math.pi / 4.4), 0) ** .6)
    A('grip', b, 'poly', fine=b.bump(f, 'kagew'), h=.34, tol=.06, dens=1.35, hand=.5, **VIOL)
    ed = ext(of(1.5), 'x', -2.6, 2.6, 1.0).cut(ext(of(), 'x', -30, 30, .1).grow(-1.2), .2).both(box(-40, 40, -104, -16, -60, -4, .5), .4); A('moon edge', ed, 'polish', h=.24, tol=.045, dens=1.4)
    for sx in (-1, 1): A(f'moon{sx}', crescent('x', (-24.5, -1.5), 5.4, (1.2, 2.4), *sorted((sx * 11.0, sx * 13.1)), 4.4), 'brasst', h=.2, tol=.045, dens=1.5, **{**GOLDM, 'col': np.array([.46, .37, .21])})
    g.use('hand', (0, -56, -6), r=36, k=.6); g.use('touch', (0, -106, 14), r=8, k=.9); return done(g, hand=(0, -52, -5))


def x_yoiyami_mag():
    """夜長: 六十発の太い弾倉。首から下が四列の幅に張り出す。横の丸い窓は月の満ち欠け、奥に弾が見える"""
    import mp5; from mp5 import Q as QQ, curve, y_, z_
    g = Gun('x_yoiyami_mag'); mp5.magazine(g); A = g.add; g.p = [p for p in g.p if p.name != 'floor plate']
    for p in g.p:
        if p.name == 'magazine': p.o.update(VIOL); p.o.pop('ro', None)
    rear = curve([(764, 282), (772, 322), (785, 362), (809, 422), (851, 512), (880, 574)]); fr = curve([(924, 556), (896, 494), (855, 406), (826, 326), (815, 284)])
    b = ext(QQ((763.5, 276, 2), *rear[1:-1], (880, 574, 1.4), (924, 556, 1.4), *fr[1:-1], (814, 274, 2)), 'x', -17.6, 17.6, 3.6)
    sh_ = lambda y: 1 - .36 * smooth((y - y_(312)) / 16)      # 肩: 首の幅へしぼる
    b = b.warp(lambda x, y, z: (x / sh_(y), y, z), 'yonagaw')
    C = [(798.5 + 0, 330, 3.2), (812.5, 372, 6.0), (831, 416, None), (852, 461, -6.0), (873.5, 506, -3.2)]; R_ = 5.9
    win = None
    for u, v, k in C:
        at = (y_(v), z_(u)); w = cyl('x', at, R_, 12, 40, .2)
        if k is not None: w = w.cut(cyl('x', (at[0], at[1] + k), R_ * (1.02 if abs(k) < 5 else 1.25), 0, 60, .1), .25)
        win = w if win is None else win | w
    b = b.cut(win.mir(), .45); gr = QQ((770, 300), *curve([(777, 326), (790, 366), (814, 424), (856, 516), (876, 560)], 14), *curve([(882, 557), (862, 513), (820, 421), (796, 363), (783, 323)], 14), (776, 300))
    b = b.bump(lambda x, y, z: -.6 * mx.clip(-gr.d(z, y) / .8, 0, 1) * smooth((mx.abs(x) - 13.5) / 1.4), 'yonagar', 1.0)
    A('body', b.cut(box(-9.0, 9.0, y_(300), 60, z_(810), z_(766), 1), .3), 'magal', part='mag', h=.34, tol=.06, dens=1.15, ltol=.9, **VIOL)
    for i, (u, v, k) in enumerate(C): A(f'round{i}', cyl('x', (y_(v), z_(u)), R_ + .8, -15.9, 15.9, .3), 'satin', part='mag', h=.3, dens=.9, **MOON)
    fl = ext(QQ((874, 570, 1.5), (928, 547, 1.5), (934, 560, 2.5), (884, 582, 2.5)), 'x', -19.2, 19.2, 1.8).cut(ext(QQ((876, 574.5), (936, 549), (937, 551.5), (877, 577)), 'x', 18.5, 40, .1).mir(), .3); A('floor', fl, 'polish', part='mag', h=.26, tol=.05, dens=1.1)
    g.use('touch', (0, y_(575), z_(905)), r=20, k=.7, only='floor'); g.use('hand', (0, y_(450), z_(850)), r=40, k=.4); to_origin(g, (0, 0, -103))
    for i, p in enumerate(g.p):
        p.i = i; p.part = 'body' if p.part == 'mag' else p.part      # 一つ外したので番号を振り直す
    g.parent = {}
    return done(g)


def x_yoiyami_stock():
    """宵待: 月の弧を背負う細い銃床。一本の梁から三日月が下がり、内の縁に銀、肩当ても月の形に反る"""
    g = Gun('x_yoiyami_stock'); A = g.add
    A('bars', box(13.2, 18.4, 34.2, 51.0, 103, 150, 1.6).cut(box(17.5, 30, 37.6, 47.0, 100, 142, .8), .6).mir(), 'phos', h=.3, tol=.06, dens=1.0, **VIOL)
    A('bracket', ext(path([(118.6, 58, 1.5), (134, 58, 3), (150, 55, 6), (150, 31, 6), (139, 9, 4), (118.6, 8, 1.5)]), 'x', -13.6, 13.6, 2.6), 'anod', h=.32, tol=.06, dens=1.0, **VIOL)
    o = spl([(136, 56.5, 3), (190, 60.5), (250, 64.0), (300, 65.5), (322, 64.5, 4), (317, 40), (315, 8), (319, -28), (330, -66, 5), (318, -72, 6), (290, -60), (262, -36), (232, -4), (196, 19), (160, 29), (136, 30.5, 3)], 4)
    hole_ = spl([(214, 43.5, 1.2), (250, 47.5), (284, 47.5), (300, 41.5, 5), (297.5, 10), (299.5, -22), (306, -47, 1.0), (290, -36), (270, -10), (247, 19), (229, 34)], 4)
    b = ext(o, 'x', -12.4, 12.4, 4.5); b = b.cut(ext(hole_, 'x', -40, 40, .3), 2.2); A('frame', b, 'anodb', h=.34, tol=.065, dens=1.15, ltol=.9, **VIOL)
    inl = ext(hole_, 'x', -3.0, 3.0, .5).grow(1.3).cut(ext(hole_, 'x', -40, 40, .2).grow(-1.3), .3); A('moon inlay', inl, 'polish', h=.28, tol=.05, dens=1.2)
    ck = ext(spl([(196, 57, 2), (204, 66.0, 4), (240, 70.6), (286, 71.8), (306, 69.5, 4), (310, 60, 2), (300, 52.5, 3), (250, 50.5), (206, 48.5, 3)], 4), 'x', -14.6, 14.6, 5.5)
    A('cheek', ck, 'rubber', fine=ck.bump(lambda x, y, z: -.45 * smooth((mx.abs((z - 253) / 50) * -1 + 1) / .1) * (1 - mx.maximum(mx.cos((x + z) * 2 * math.pi / 5.0), 0) ** .6 * mx.maximum(mx.cos((x - z) * 2 * math.pi / 5.0), 0) ** .6) * smooth((y - 62) / 2), 'yoickk'), h=.34, tol=.065, dens=1.2, **CLOTH)
    pd = ext(spl([(318, 65, 2), (331, 67, 4), (330.5, 40), (328.5, 6), (332.5, -32), (344.5, -71, 4), (329, -73, 3), (319, -30), (313.5, 8), (315, 40)], 4), 'x', -15.5, 15.5, 5.5)
    A('butt pad', pd, 'rubber', fine=pd.bump(lambda x, y, z: -.6 * (.5 - .5 * mx.cos(y * 2 * math.pi / 5.0)) * smooth((z - (325 + .00085 * (y - 8) ** 2)) / 1.0) * smooth((11 - mx.abs(x)) / 1.5), 'yoipad'), h=.38, tol=.075, dens=1.0, col=lin(33, 32, 38))
    for sx in (-1, 1): A(f'moon{sx}', crescent('x', (44.0, 166.0), 8.2, (2.4, 3.0), *sorted((sx * 11.0, sx * 13.0)), 6.8), 'brasst', h=.2, tol=.045, dens=1.5, **{**GOLDM, 'col': np.array([.46, .37, .21])})
    tag(g, 'frame', -12.4, 43.0, 191, [('t', '宵待', 0, 0, 6.4, 'jp')], (20, 9), depth=.35)
    g.use('touch', (-16, 42, 110), (-16, 42, 140), r=6, k=.7, only='bars'); to_origin(g, (0, 45, 118.5)); return done(g)


# ==== 追加の4点（完成の条件が全部位になって足した物）: M7 湧泉、紅蜂 毒腺・大顎、宵闇 忍び手
def x_m7_mag():
    """湧泉: 二本の箱を背中合わせに抱いた幅広の五十連。肩で張り出し、下は雫の形にしぼって金の底板で受ける。横の縦窓に残弾、雫から広がる波紋"""
    import m7; from m7 import Y, Z, BROWN
    g = Gun('x_m7_mag'); m7.magazine(g); g.p = [p for p in g.p if p.name not in ('magazine', 'floor plate')]; g.marks = []; A = g.add
    z0, z1, zc = Z(3320), Z(3818), Z(3569); ys, yd = -37.5, -118.0      # 前・後ろ・中心、肩の高さ、雫の始まり
    neck = ext([(z0, 30, 1), (z1, 30, 1), (z1, -60, 1), (z0, -60, 1)], 'x', -12.3, 12.3, 2.4).cut(box(-10.2, 10.2, -24, 60, z0 + 2.2, z1 - 2.2, 1.2), .5)
    side = spl([(z0 - 1.6, ys, 3), (z0 - 1.6, -70), (z0 - .8, -100), (z0 + 5, -121), (z0 + 19, -140), (zc - 5, -152.5), (zc + 8, -155.0), (zc + 20, -150), (z1 - 8, -133), (z1 + .6, -112), (z1 + 1.8, -90), (z1 + 1.6, -66), (z1 + 1.6, ys, 3)], 3)
    W = lambda y: 12.6 + 10.2 * smooth((-37.0 - y) / 13) - 8.6 * smooth((-116.0 - y) / 40) ** 1.4
    b = ext(side, 'x', -24, 24, 7.5).warp(lambda x, y, z: (x * 24 / W(y), y, z), 'wakiw')
    b = b.cut(ext(path([(z0 - 20, 40), (z1 + 20, 40), (z1 + 20, ys), (z0 - 20, ys)]), 'x', -40, 40, .1), .8)
    b = b.cut(cap((0, 0, z0 - 4.6), (0, -128, z0 - 3.4), 5.4).mir(), 1.6).cut(cap((0, 0, z1 + 5.0), (0, -122, z1 + 4.6), 5.4), 1.6)      # 二本の箱の合わせ目
    win = ext(slot(zc + 21, -52, zc + 21, -106, 5.4), 'x', 15.5, 40, .3); wl = ext(slot(zc + 21, -52, zc + 21, -106, 7.6), 'x', 15.5, 40, .3)
    cx, cy = zc - 4, -124.0      # 波紋の中心
    def rip(x, y, z): r_ = hyp(z - cx, (y - cy) * .92); return -1.0 * smooth((mx.abs(x) - 9) / 2) * smooth((r_ - 13) / 2) * smooth((66 - r_) / 8) * mx.maximum(0, mx.cos((r_ - 17) * 2 * math.pi / 9.6)) ** 5 * (1 - smooth((z - (zc + 1)) / 2)) * smooth((-44 - y) / 3)
    b = b.cut(win.mir(), .8).bump(rip, 'wakir', 1.1)
    low = half('y', -139.0, -1)
    A('magazine', b.both(half('y', -138.4, 1), .5).fuse(neck, 1.4), 'poly', part='mag', h=.34, tol=.06, dens=1.1, col=BROWN, wear=.35, hand=.4)
    A('drop foot', b.both(low, .6).grow(.45), 'brasst', part='mag', h=.26, tol=.05, dens=1.2, **GOLDM)
    rim = wl.cut(win.grow(.1), .1).both(b.grow(.55), .2); A('window rim', rim.mir(), 'brasst', part='mag', h=.2, tol=.045, dens=1.4, **GOLDM)
    for i in range(6): A(f'column{i}', cyl('z', (0, -54.5 - 10.6 * i), 5.2, zc + 10, zc + 33, .6).move(13.2, 0, 0).mir(), 'brass', part='mag', h=.3, dens=.8)
    for i, t in enumerate(('40', '30', '20')): g.marks.append(Mark('magazine', at=(-22.8, -58 - 19 * i, zc + 8.5), size=(7, 4), items=[('t', t, 0, 0, 2.9, 'din')], depth=.2, **{**ENG, 'fill': (.36, .25, .10)}, **L))
    tag(g, 'magazine', -22.8, -56.0, zc - 20, [('t', '湧泉', 0, 0, 7.4, 'jp')], (20, 9), depth=.35); tag(g, 'magazine', 22.8, -56.0, zc - 20, [('t', '6.8   50', 0, 0, 4.2, 'din')], (22, 6), depth=.3)
    g.use('touch', (0, -150, zc), r=20, k=.7, only='drop foot'); g.use('hand', (0, -95, zc), r=40, k=.4); to_origin(g, (0, 30, Z(3570)))
    for i, p in enumerate(g.p): p.i = i; p.part = 'body' if p.part == 'mag' else p.part
    g.parent = {}; return done(g)


from lib_b import OXBLOOD
BEER = dict(col=OXBLOOD, own=True, ro=.42, me=.82, scr=.3, tone=.05)      # 紅蜂の胴と同じ赤
def x_kb_barrel():
    """毒腺: 蜂の腹のようにふくらんだ節の中で熱を逃がし、そこから針が細くのびる。黒と赤の節が交互に重なる"""
    import kb
    g = Gun('x_kb_barrel'); A = g.add; c = (0, 0); E = -140.0
    A('root', lathe([(24, 0), (24, 7.8), (-2, 7.8), (-2, 12.6, .6), (-7, 13.4, .8), (-7, 0)], 'z', c).cut(cyl('z', c, 5.0, -20, 60, .1), .2), 'phos', h=.28, tol=.06, dens=1.1)
    S_ = [(-6.5, 11.5, 15.6), (-16.0, 14.6, 18.2), (-26.5, 16.2, 18.9), (-37.0, 15.8, 17.6), (-47.0, 13.6, 14.8), (-56.0, 10.6, 11.4)]; L_ = [9.9, 10.9, 10.9, 10.4, 9.4, 8.0]      # 節: 前の端が次の節の下へもぐる
    for i, ((z, a, r), l) in enumerate(zip(S_, L_)):
        q = lathe([(z, 0), (z, r - 1.1, 1.0), (z - 2.2, r, 1.6), (z - l * .55, r - .35, 6), (z - l, r - 2.6, .8), (z - l, 0)], 'z', c).cut(cyl('z', c, 7.4, -100, 20, .1), .2)
        if 0 < i < 5:
            for k in range(8): q = q.cut(ext(slot(z - 3.6, 0, z - l + 3.2, 0, 1.5), 'x', 8, 40, .2).rot('z', 45 * k + 22.5), .5)      # 熱を逃がす穴
        A(f'segment{i}', q, 'phos' if i % 2 == 0 else 'satin', h=.26, tol=.05, dens=1.3, sides=72, **({} if i % 2 == 0 else BEER))
    A('core', lathe([(-8, 0), (-8, 8.0), (-60, 8.0), (-60, 0)], 'z', c).cut(cyl('z', c, 3.0, -80, 0, .1), .1), 'brasst', h=.4, dens=.6, **GOLDM)
    nd = lathe([(-58, 0), (-58, 9.6, .8), (-66, 8.2, 8), (-82, 6.9), (-100, 5.8), (-120, 4.9), (E + 1.0, 4.3, .5), (E, 3.8), (E, 0)], 'z', c).cut(lathe([(E - 5, 4.2), (E + .8, 2.7), (E + 1.2, 2.2), (-58, 2.2)], 'z', c), .15)
    for k in range(3): nd = nd.cut(cap((0, 10.4, -70), (0, 7.5, -112), 3.3).rot('z', 120 * k + 60), .5)      # 針のみぞ
    A('needle', nd, 'phos', h=.24, tol=.045, dens=1.5, sides=64, soot=lambda P, N: .6 * ss(E + 18, E, P[:, 2]))
    A('sting ring', tube('z', c, 8.3, 5.0, E + 39, E + 42.5, .5), 'brasst', h=.2, tol=.045, sides=56, dens=1.3, **GOLDM); A('tip ring', tube('z', c, 5.35, 3.8, E + 7.6, E + 9.4, .35), 'satin', h=.18, sides=56, dens=1.3, **BEER)
    A('waist ring', tube('z', c, 13.9, 11.0, -5.4, -3.2, .4), 'brasst', h=.2, sides=64, dens=1.2, **GOLDM)
    return done(g, muzzle=(0, 0, E))


def x_kb_grip():
    """大顎: 左右の顎が下で前後に噛み合う、中の抜けた前握り。内側に歯の列、根元に赤い関節の軸"""
    from parts_fg import clamp
    import kb
    g = Gun('x_kb_grip'); A = g.add; clamp(g, -19, 19, 14.2, -8.0, col=lin(46, 45, 44), screws=(0,))
    A('head', ext(sym([(13.6, -6.5, 1), (17.6, -13.0, 5), (15.6, -21.5, 5), (5, -19.0, 5), (0, -17.0, 8)]), 'z', -11.5, 11.5, 2.4), 'phos', h=.28, tol=.06, dens=1.1)
    o = spl([(7.6, -12, 2), (16.2, -13.0, 4), (20.4, -26), (21.6, -42), (20.4, -58), (16.0, -74), (8.6, -87), (-1.0, -95.5), (-8.5, -98.0, 1.0), (-3.0, -90.5), (3.0, -81), (7.8, -69), (10.6, -55), (11.2, -41), (9.8, -28), (7.0, -20, 3)], 3)
    teeth = None
    for i in range(6):
        y = -30.0 - 8.6 * i; xi = 11.0 - .0042 * (y + 42) ** 2; q = ext([(xi + 2.4, y + 3.3), (xi - 4.0 + .25 * i, y - 1.6, .5), (xi + 2.0, y - 3.3)], 'z', -5.2, 5.2, 1.2); teeth = q if teeth is None else teeth | q
    zw = lambda y: 1.0 - .34 * smooth((-46 - y) / 46)
    for sx, nm in ((1, 'right'), (-1, 'left')):
        j = ext(o, 'z', -14.5, 14.5, 4.6).warp(lambda x, y, z: (x, y, z / zw(y)), 'agoz')
        j = j.cut(box(-40, 3.0, -120, -76, -.5 if sx > 0 else -40, 40 if sx > 0 else .5, .6), 1.2)      # 先は前後に半分ずつ、互いの横を通る
        gv = lambda x, y, z: -.55 * smooth((x - 12.5 + .004 * (y + 42) ** 2) / 2) * smooth((-28 - y) / 3) * smooth((y + 84) / 3) * (.5 - .5 * mx.cos((y + mx.abs(z) * .45) * 2 * math.pi / 4.2))
        t = teeth if sx > 0 else teeth.flip('x'); f = j.bump(gv, 'agog')
        A(f'{nm} jaw', j if sx > 0 else j.flip('x'), 'poly', fine=f if sx > 0 else f.flip('x'), h=.32, tol=.055, dens=1.3, col=lin(45, 42, 42), hand=.5, wear=.35)
        A(f'{nm} teeth', t, 'satin', h=.22, tol=.045, dens=1.3, **BEER)
        A(f'{nm} pin', cyl('z', (sx * 11.6, -14.6), 4.0, -16.2, 16.2, .9).cut(box(sx * 11.6 - 4, sx * 11.6 + 4, -15.2, -14.0, -20, -15.4, .1), .2).cut(box(sx * 11.6 - 4, sx * 11.6 + 4, -15.2, -14.0, 15.4, 20, .1), .2), 'satin', h=.2, tol=.045, sides=48, dens=1.4, **BEER)
        A(f'{nm} pin ring', tube('z', (sx * 11.6, -14.6), 5.5, 4.0, 11.0, 15.0, .5) | tube('z', (sx * 11.6, -14.6), 5.5, 4.0, -15.0, -11.0, .5), 'brasst', h=.2, sides=48, dens=1.2, **GOLDM)
    tag(g, 'clamp', -14.2, -.4, -10.6, [('t', '大顎', 0, 0, 4.4, 'jp')], (12, 6), depth=.25)
    g.use('hand', (0, -54, 0), r=34, k=.6); g.use('touch', (0, -94, 0), r=10, k=.8); return done(g, hand=(0, -50, 0))


SHINO = dict(col=np.array([.020, .018, .030]), own=True, ro=.62, me=.25, tone=.10, scr=.25)      # 艶のない鉄
def x_yoiyami_pg():
    """忍び手: 手甲の握り。布を斜めに巻き、前に指のみぞ、親指の付け根を覆う板が後ろへ伸びる。金具はどれも光らない"""
    from parts_pg import Side, body, frame
    g = Gun('x_yoiyami_pg'); A = g.add; t, u = frame()
    o = Side([(-16.4, 0, .6), (-15.4, -11), (-11.8, -19), (-6.4, -27.5), (-6.2, -33.5), (-1.2, -40), (-2.6, -46.5), (-1.8, -53), (3.6, -59.5), (2.6, -66), (3.8, -72.5), (9.4, -79), (11.6, -92.5, 3), (46.8, -98.5, 3), (46.4, -84), (43.6, -68), (39.4, -52), (34.6, -37), (30.2, -22), (28.0, -10), (27.2, 0, .8)], 2.2)
    hw = lambda y, z: 15.0 - .6 * smooth((y + 18) / 14) + 1.2 * mx.exp(-((y + 52) / 20.0) ** 2) * smooth((u(y, z) - 12) / 10) - 1.6 * smooth((-80 - y) / 12)
    s = body(o, hw, 'shinob', 9.5, 17.0); pit = 12.5
    def wrap(x, y, z):      # 布の帯: 下の帯が上の帯の下から出る。左右で逆の傾き
        q = (t(y, z) + .62 * (u(y, z) - 18) * mx.where(x > 0, 1.0, -1.0) * smooth((mx.abs(x) - 2) / 6)) / pit; e = q - mx.floor(q); return (-1.25 * mx.minimum(e / .88, 1.0) + 1.25 * smooth((e - .88) / .12)) * smooth((-15 - y) / 3) * smooth((y + 89) / 3)
    weave = lambda x, y, z: -.20 * (.5 + .5 * mx.cos(y * 2 * math.pi / 1.5) * mx.cos((z + x) * 2 * math.pi / 1.5)) * smooth((-15 - y) / 3) * smooth((y + 89) / 3)
    s = s.bump(wrap, 'shinow2', 1.3); A('wrapped grip', s, 'rubber', fine=s.bump(weave, 'shinoc'), h=.4, tol=.10, dens=1.3, hand=.5, **{**CLOTH, 'col': CLOTH['col'] * .62})
    # 手の甲の覆い: 親指の股の上へ少しだけ出る三枚重ねの板（長くすると手を突き抜ける）
    for i, (P, x1) in enumerate((([(14, 1.0, 1), (27, 1.0, 1), (32, .2, 2), (33, -3.0, 2), (29, -6.6, 3), (24, -8.5, 3), (14, -9.5, 2)], 15.4), ([(28, .7, 1), (35.5, .2, 2), (37.5, -2.2, 1.4), (34, -4.6, 2), (28, -5.2, 1)], 13.6), ([(33, .3, 1), (40, .6, 1.4), (41.5, -1.0, 1), (38, -3.0, 1.4), (33, -3.4, 1)], 11.4))):
        A(f'guard{i}', ext(P, 'x', -x1, x1, 3.6), 'anod', h=.28, tol=.055, dens=1.2, col=lin(37, 35, 46), wear=.16, chip=.1)
    for sx in (-1, 1):
        for i, (y, z) in enumerate(((-4.0, 24.0),)): A(f'rivet{i}{sx}', cyl('x', (y, z), 2.5, *sorted((sx * 12.0, sx * 16.3)), .8), 'phosd', h=.18, dens=1.3, **SHINO)
        A(f'moon{sx}', crescent('x', (-5.6, 4.0), 5.0, (1.0, 2.3), *sorted((sx * 12.0, sx * 15.7)), 4.1), 'brasst', h=.2, tol=.045, dens=1.4, **{**GOLDM, 'col': np.array([.20, .145, .065]), 'ro': .55})
    A('thumb cord', ext(path([(-17.6, 0), (29.5, 0), (29.5, 3.4), (-17.6, 3.4)], .8), 'x', -15.9, 15.9, 1.0).move(0, -15.6, 0).both(s.grow(1.5), .8), 'rubber', h=.26, tol=.05, dens=1.2, **{**CLOTH, 'col': np.array([.040, .020, .072])})
    A('foot', s.both(half('y', -91.0, -1), .3).grow(.8), 'phosd', h=.26, tol=.05, dens=1.1, **SHINO)
    tag(g, 'guard0', -15.4, -3.9, 17.5, [('t', '忍', 0, 0, 5.0, 'jp')], (7, 7), depth=.3)
    g.use('hand', (0, -50, 24), r=36, k=.6); return done(g)


# ================================================================ 銃に着せて見る（焼かない）
def _dress(g, hide, P, names=()):
    g.p = [p for p in g.p if p.part not in hide and p.name not in names]; have = {p.name for p in g.p}; g.marks = [m for m in g.marks if m.piece in have]
    for f, at in P:
        e = to_origin(f(), tuple(-v for v in at))
        for p in e.p: p.name = e.name + ' ' + p.name; p.part = 'body'; g.p.append(p)
        for m in e.marks: m.piece = e.name + ' ' + m.piece; g.marks.append(m)
        for l in e.lens: l['part'] = 'body'; g.lens.append(l)
    for i, p in enumerate(g.p): p.i = i
    return g


def dressed_rasetsu():
    import kongo
    return _dress(kongo.build(), ('barrel', 'pgrip', 'stock'), [(x_rasetsu_barrel, (0, 60, -414.7)), (x_rasetsu_grip, (0, 35.6, -278)), (x_rasetsu_pg, (0, -.6, 52)), (x_rasetsu_stock, (0, 60, 352)), (x_rasetsu_tac, (-10.6, 61, -494.7))])


def dressed_hakko():
    import mk22
    return _dress(mk22.build(), ('barrel', 'mdev', 'pgrip', 'stock'), [(x_hakko_supp, (0, 50, -926)), (x_hakko_barrel, (0, 50, -600)), (x_hakko_grip, (0, 24.4, -380)), (x_hakko_pg, (0, -12.2, 70)), (x_hakko_stock, (0, 50, 150))])
def dressed_hakko2():      # 消音器なし
    import mk22
    return _dress(mk22.build(), ('barrel', 'mdev', 'pgrip', 'stock'), [(x_hakko_barrel, (0, 50, -600)), (x_hakko_grip, (0, 24.4, -380)), (x_hakko_pg, (0, -12.2, 70)), (x_hakko_stock, (0, 50, 150))])
def dressed_yoiyami(supp=True):
    import mp5
    g = mp5.build_sd(); return _dress(g, ('barrel', 'mdev', 'pgrip', 'pgrip', 'pgrip', 'pgrip', 'pgrip', 'mag', 'mag_rounds', 'mag_follower', 'stock', 'rail_l', 'cover_b'), ([(x_yoiyami_supp, (0, 48, -507.5))] if supp else []) + [(x_yoiyami_barrel, (0, 45, -308)), (x_yoiyami_grip, (0, 12.4, -222)), (x_yoiyami_pg, (0, -13, 22)), (x_yoiyami_mag, (0, 0, -103)), (x_yoiyami_stock, (0, 45, 118.5))])
def dressed_yoiyami2(): return dressed_yoiyami(False)
def dressed_m7():
    import m7, parts_m7 as q
    return _dress(m7.build(), ('mag', 'mag_rounds', 'mag_follower', 'pgrip', 'rail_l'), [(x_m7_mag, (0, 30, m7.Z(3570))), (q.x_m7_pg, (0, m7.Y(1122), m7.Z(4400))), (q.x_m7_grip, (0, m7.Y(915.5) - 9.8, -265))])
def dressed_kb():
    import kb, parts_b as q
    return _dress(kb.build(), ('barrel', 'mdev'), [(x_kb_barrel, (0, 50, -214)), (x_kb_grip, (0, 13.2, -162)), (q.x_kb_tac, (-39, 89.5, -136))])
