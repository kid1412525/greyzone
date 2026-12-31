"""宇宙基地 (and the last synthesized one-shots of other maps) rebuilt from recordings.

    GZ_SRC=folder python tools/audio/real_space.py fetch
    GZ_SRC=folder python tools/audio/real_space.py build      # run after real.py (which rewrites CREDITS.txt from its own section on)

The replaced takes keep their set names: the sprite files that held them (space, spots*, amb_space_*) are written again. Takes that stay
are cut out of the files of commit BASE (so that running this twice does not encode them a second time on top of itself).
No tone and no noise is generated here: recordings only (cut, filtered, re-pitched, layered).
"""
import json
import os
import re
import subprocess
import sys
import real
from real import *

FS = [349140, 234303, 534977, 504865, 388568, 520071, 456607, 753138, 457922, 438717, 438239, 675782, 680717, 555163, 823078, 745668,
      870330, 162657, 36045, 542582, 772484, 733506, 348851, 568860, 74915, 660126, 453546, 465613, 393574, 184565, 843295, 863452,
      453302, 384701, 398851, 708772, 340643, 453689, 432495, 451933, 432265, 701330, 701327, 453445]


BASE = '6ffae66b'
S_ = real.S
TAKES, BEDS = {}, {}


def take(name, i=0):
    def d(f):
        TAKES.setdefault(name, {})[i] = f
        return f
    return d


def amb(name):
    def d(f):
        BEDS[name] = f
        return f
    return d


def use(name):
    real._cur[0] = name


def clip(key, a, d, fin=.004, fout=.03, lo=0, hi=0):
    x = S_(key, a, d)
    if lo:
        x = hp(x, lo, 2)
    if hi:
        x = lp(x, hi, 2)
    return norm(fade(x, fin, fout), 0)


def env(x, pts):
    """level over time [(s, factor), …]"""
    return x * np.interp(np.arange(len(x)) / SR, [p[0] for p in pts], [p[1] for p in pts])


def ring(key, a, T, X=2.0, lo=40, hi=4000, cut=None):
    """T seconds of a steady recording that go round without a seam"""
    x = lp(hp(S_(key, a, T + X + .5), lo, 2), hi, 2)
    if cut:                                    # before the round is closed: a filter run afterwards would leave a step at the seam
        x = eq(x, cut)
    return norm(loopify(x, T, X), 0)


def pad(x, d):
    n = int(d * SR)
    return x[:n] if len(x) >= n else np.concatenate([x, np.zeros(n - len(x))])


def clunk(d=.4):          # a heavy switch / clamp of real steel
    return clip(432495, 1.8, d, .002, d * .6, 45, 3500)


def click(d=.2):
    return clip(451933, 1.67, d, .001, d * .5, 90, 5000)


# ---------------------------------------------------------------- doors and air
for _i, (_k, _a) in enumerate([(234303, 1.55), (234303, 6.75), (234303, 12.2), (349140, .9)]):
    @take('sp_door', _i)
    def f(k=_k, a=_a, i=_i):      # the valve, a real pneumatic train door sliding, the stop
        air = clip(520071, .42 + .06 * i, .32, .004, .16, 500, 8000)
        slide = clip(k, a, .85, .05, .2, 70, 7000)
        return done(layer((air, 0, -7), (slide, .04, 0), (clunk(.3), .64 + .02 * i, -7)), 1.04, hpf=55, top=8000)


for _i in range(3):
    @take('sp_lockdoor', _i)
    def f(i=_i):      # air off the clamps, two knocks of steel, the leaf grinds its way, the clamps bite
        hiss = clip(388568, .2 + .3 * i, .6, .004, .4, 300, 7000)
        grind = env(clip(708772, 1.5 + .1 * i, 1.3, .15, .3, 60, 2200), [(0, .6), (.5, 1), (1.3, .7)])
        wheel = clip(340643, .05, 1.0, .05, .3, 80, 3000)
        return done(layer((hiss, 0, -8), (clunk(.35), .06, -7), (rate(clunk(.3), .9), .175, -10), (rate(grind, .82 + .03 * i), .25, -7), (wheel, .35, -10),
                          (rate(clunk(.6), .8), 1.43, 0), (click(), 1.44, -4), (rate(clunk(.3), 1.1), 1.64, -10), (hiss, 1.48, -15)), 2.5, fout=.7, hpf=36, top=7000)


@take('sp_vent', 0)
def f():      # the valve opens, the air of the lock leaves
    a = env(clip(456607, .02, 2.75, .02, .5, 70, 7500), [(0, 1), (1.2, .8), (2.6, .35)])
    return done(layer((clunk(.3), 0, -6), (a, .02, 0), (clip(504865, .05, 2.5, .05, .8, 200, 6000), .05, -9), (click(), 2.3, -18)), 2.6, fout=.25, hpf=45, top=8000)


@take('sp_vent', 1)
def f():
    a = env(clip(504865, 0, 2.6, .01, .6, 90, 7000), [(0, 1), (.8, .9), (2.6, .6)])
    return done(layer((rate(clunk(.3), .92), 0, -6), (a, .02, -1), (rate(clip(456607, .02, 2.4, .02, .5, 60, 5000), .88), .02, -5), (click(), 2.3, -18)), 2.6, fout=.25, hpf=45, top=8000)


for _i in range(2):
    @take('sp_fill', _i)
    def f(i=_i):      # air let in: a long recorded release swelling and settling, the door's lock at the end
        h = env(clip(388568, .15 + .1 * i, 2.5, .03, .2, 140, 6000), [(0, .25), (.7, 1), (1.4, .9), (2.4, .1)])
        low = env(clip(504865, 1.0 + .5 * i, 2.5, .2, .4, 60, 1500), [(0, .3), (1.0, 1), (2.4, .15)])
        return done(layer((click(), 0, -14), (h, .03, 0), (low, .03, -8), (rate(clunk(.37), .95 + .08 * i), 2.38, -3)), 2.75, fout=.2, hpf=45, top=7000)


for _i, (_a, _r) in enumerate([(0.0, 1.0), (0.02, 1.15), (0.0, .88)]):
    @take('sp_jet', _i)
    def f(a=_a, r=_r, i=_i):      # thruster pack: a real air brake letting go, cut short
        x = rate(clip(504865, a, 1.3, .012, .1, 60, 6500), r)
        y = rate(clip(456607, .12 + .1 * i, 1.2, .012, .2, 80, 4000), r)
        z = env(layer((x, 0, 0), (y, 0, -3)), [(0, 1), (.55, .85), (.75, .3), (1.0, 0)])
        return done(layer((z, 0, 0), (clip(753138, .02, .6, .004, .2, 200, 6000), 0, -8)), 1.0, fout=.12, hpf=40, top=6500)


# ---------------------------------------------------------------- signals
@take('sp_lockready')
def f():      # the airlock reports: the two-tone cabin chime of an airliner
    x = S_(457922, .3, 2.0)
    x = x[max(0, onset(hp(x, 420, 4), -12) - int(.004 * SR)):]
    return done(env(hp(x[:int(1.0 * SR)], 380, 2), [(0, 1), (.7, .8), (1.0, 0)]), 1.0, fin=.004, fout=.3, hpf=300, top=3500)


@take('sp_alarm')
def f():      # a navy ship's danger whistle, two of its rising whoops, over the loudspeakers
    a = clip(675782, 3.05, 2.05, .02, .12, 250, 2900)
    b = clip(675782, 5.75, 2.1, .02, .5, 250, 2900)
    return done(layer((a, 0, 0), (b, 2.1, 0)), 4.2, fin=.02, fout=.5, hpf=250, top=2900)


@take('sp_o2low')
def f():      # the suit's warning: a real cab buzzer, three short bursts, twice
    b = [clip(745668, 1.0 + .2 * k, .09, .004, .012, 300, 3500) for k in range(3)]
    return done(layer(*[(b[k], .52 * j + .14 * k, -j) for j in range(2) for k in range(3)]), 1.0, hpf=300, top=2800)


@take('sp_scan')
def f():      # the carriage of a document scanner, then the ping of a hand scanner
    m = clip(680717, .6, 1.95, .12, .15, 90, 3500)
    belt = clip(555163, .3, 1.95, .1, .15, 200, 4000)
    ping = clip(823078, .98, .65, .01, .2, 500, 5000)
    return done(layer((click(.15), 0, -8), (m, .06, -6), (belt, .06, -8), (click(.12), 1.98, -10), (ping, 2.15, -2)), 2.8, fout=.2, hpf=90, top=5000)


for _i in range(8):
    @take('sp_geiger', _i)
    def f(i=_i):      # a real counter with its tube: a stretch with two to seven clicks
        x = hp(S_(870330), 700, 2)
        h = hits(x, -20, .025, 1.0)
        want = 2 + (i * 3) % 6
        starts = [k for k in range(len(h) - 1) if sum(1 for q in h[k:] if q - h[k] < .42 * SR) == want] or list(range(len(h) - want))
        a = h[starts[(i * 5) % len(starts)]] - int(.002 * SR)
        return done(x[a:a + int(.44 * SR)], .46, fin=.0005, fout=.04, hpf=700, top=7500)


for _i, _a in enumerate([1.0, 2.2]):
    @take('sp_radio', _i)
    def f(a=_a, i=_i):      # the key of a real two-way radio and a short breath of its static
        st = clip(701330, a, .14, .004, .05, 600, 3300)
        return done(layer((click(.05), 0, -5), (st, .015, -5), (clip(701327, .05, .06, .002, .03, 500, 3500), .15, -9)), .21 + .05 * i, fin=.001, hpf=350, top=4000)


# ---------------------------------------------------------------- power
@take('sp_power')
def f():      # contactors fall in one after the other; the recorded transformer and a fan come up behind them
    parts, at = [], 0.0
    for j in range(8):
        k = [clunk(.35), click(.22), clip(453302, .3, .3, .002, .15, 80, 5000), rate(clunk(.3), .85)][j % 4]
        parts.append((rate(k, .9 + .03 * (j % 3)), at, -6 + .4 * j))
        at += [.56, .47, .43, .36, .33, .30, .28, .26][j]
    parts.append((rate(clunk(.8), .75), at, 0))
    parts.append((clip(453689, .28, .3, .004, .12, 1200, 6000), at + .01, -15))
    hum = env(ring(453445, 3.0, 6.2, .5, 40, 1800), [(0, 0), (1.5, .15), (3.6, 1), (5.0, 1), (6.2, 0)])
    fan = env(eq(clip(184565, 1.0, 6.2, .5, 1.0, 100, 2500), ('peak', 1292, -24, 14)), [(0, 0), (1.5, .05), (4.5, 1), (5.0, 1), (6.2, 0)])
    parts += [(hum, 0, -5), (fan, 0, -10)]
    return done(layer(*parts)[:int(6.2 * SR)], 6.2, fout=.5, hpf=30, top=7000)


@take('sp_reactor')
def f():      # a real gas turbine starting: ignition, the whine climbing, then the machines of an engine room with it, a clamp as it locks
    t = env(clip(542582, 2.3, 8.2, .1, 1.4, 40, 4500), [(0, .55), (4, .8), (6.2, 1), (8.2, .8)])
    e = env(clip(74915, 5.0, 8.2, .5, 1.5, 30, 900), [(0, .1), (6.2, 1), (8.2, 1)])
    air = clip(504865, 0, 1.8, .05, 1.0, 500, 6000)
    return done(layer((t, 0, 0), (e, 0, -5), (clunk(.5), .06, -7), (rate(clunk(1.0), .62), 6.15, -2), (air, 6.2, -16)), 8.2, fin=.02, fout=1.2, hpf=28, top=3600)


@take('sp_launch')
def f():      # capacitors charge, coils switch in one after another faster and faster, the sled leaves
    D = 9.2
    charge = env(glide(S_(432265, .1, 5.0), [(0, .55), (4.4, 1.15)]), [(0, .2), (3.5, .8), (4.4, 1), (4.7, 0)])
    whine = env(clip(542582, 2.4, 6.5, .3, .2, 90, 4000), [(0, .2), (4.4, .9), (6.4, 1), (6.5, 0)])
    parts = [(norm(charge, 0), 0, -7), (whine, 0, -6), (rate(clunk(.6), .8), 0, -6)]
    ta, gap, j = 4.45, .165, 0
    while ta < 6.35 and gap > .012:
        c = lp(rate(clip(453302, .325, .09, .001, .05, 100, 6000), .8 + .035 * j), 5000, 1)
        parts.append((norm(c, 0), ta, -10 + 6 * (ta - 4.45) / 1.9))
        ta += gap
        gap *= .905
        j += 1
    rush = env(clip(348851, 8.5, 2.4, .02, .3, 45, 5000), [(0, 1), (.8, .7), (2.4, 0)])
    air = env(clip(456607, .03, 2.7, .004, .4, 50, 4500), [(0, 1), (1.0, .6), (2.7, 0)])
    parts += [(env(clip(504865, 0, 2.0, 1.6, .1, 300, 7000), [(0, .1), (2.0, 1)]), 4.45, -10), (rate(clunk(1.2), .55), 6.43, 1), (rate(air, .75), 6.43, -1), (rush, 6.43, -3)]
    return done(layer(*parts)[:int(D * SR)], D, fin=.01, fout=1.4, hpf=26, top=7000)


@take('sp_pump')
def f():      # a real water pump at its work: one round of 7 s, played as a loop
    return norm(ring(568860, 6.0, 7.0, 2.0, 45, 1500), -3)


@take('sp_core')
def f():      # while the reactor runs: the engine room of a ship, a transformer, water in the pipes. One round of 16 s
    a = ring(74915, 16.0, 16.0, 3.0, 30, 1400, ('peak', 531, -15, 9))
    b = ring(453445, 8.0, 16.0, 3.0, 40, 1500)
    c = ring(568860, 20.0, 16.0, 3.0, 250, 1600)
    return norm(a + .45 * b + .25 * c, -3)


# ---------------------------------------------------------------- single events of the places
for _i in range(4):
    @take('spot_relay', _i)
    def f(i=_i):      # a switch in its cabinet, a moment of the transformer's hum behind it
        c = lp(rate(clip(453302 if i % 2 == 0 else 384701, .3 if i % 2 == 0 else .03, .22, .002, .1, 80, 4000), [.8, 1.0, .9, .75][i]), 2200, 1)
        h = env(clip(453445, 3.0 + 2 * i, .8, .01, .2, 70, 900), [(0, 0), (.1, 1), (.8, 0)])
        return done(layer((norm(c, 0), 0, 0), (h, .02, -13)), .9, fout=.25, hpf=90, top=4000)


for _i in range(5):
    @take('spot_vent', _i)
    def f(i=_i):      # a duct breathes: a recorded air return, swelling and going
        D = 1.8 + .25 * i
        x = rate(clip(843295, .2 + 1.0 * i, D * 1.2, .05, .05, 110, 2200), .9 + .05 * i)[:int(D * SR)]
        return done(x * np.sin(np.linspace(0, np.pi, len(x))) ** 1.5, D, fin=.25, fout=.5, hpf=120, top=2500)


def _strike(key, i, n, d, lo, hi, apart=3.0):
    """the n strongest sudden rises of a recording, `apart` seconds from one another, in the order they happen: the i-th, from just before it"""
    x = lp(hp(S_(key), lo, 2), hi, 2)
    e = env_ms(x, 6)
    k = int(.03 * SR)
    rise = np.concatenate([np.zeros(k), np.maximum(0, e[k:] - e[:-k])])
    rise[:SR // 2] = 0
    rise[-int((d + .1) * SR):] = 0
    found = []
    for _ in range(n):
        j = int(np.argmax(rise))
        found.append(j)
        rise[max(0, j - int(apart * SR)):j + int(apart * SR)] = 0
    a = max(0, sorted(found)[i] - int(.025 * SR))
    return x[a:a + int(d * SR)]


for _i in range(5):
    @take('spot_rig', _i)
    def f(i=_i):      # a real halyard beating its mast
        x = _strike(36045, i, 5, .9, 450, 3500)
        return done(env(x, [(0, 1), (.4, .7), (.9, 0)]), .9, fin=.008, fout=.4, hpf=350, top=2800)


for _i in range(3):
    @take('buoy', _i)
    def f(i=_i):      # a real bell buoy, sailing by off Maine
        x = _strike(162657, i, 3, 4.0, 200, 3800, 6.0)
        return done(env(x, [(0, 1), (2.0, .7), (4.0, 0)]), 4.0, fin=.01, fout=1.5, hpf=200, top=3800)


# ---------------------------------------------------------------- the three beds of the base
def two(key, a, d, lo, hi):
    """stereo from one recording: each ear hears it at another moment. A recording shorter than that goes round with 2 s cross-fades"""
    n, k = int(d * SR), 2 * SR
    x = lp(hp(S_(key), lo, 2), hi, 2)[SR // 2:-SR // 2]
    f = np.linspace(0, np.pi / 2, k)
    y = x
    while len(y) < n + int((a + 10) * SR):
        y = np.concatenate([y[:-k], y[-k:] * np.cos(f) + x[:k] * np.sin(f), x[k:]])
    z = np.stack([y[int(a * SR):][:n], y[int((a + 9.3) * SR):][:n]], 1)
    return z / (np.sqrt((z ** 2).mean()) + EPS) * .1


def bedloop(parts, D):
    x = sum(p * amp(g) for p, g in parts)
    y = loopify(x, D, 3.0)
    c = np.sqrt((y ** 2).mean(0))
    return y * (np.sqrt((c ** 2).mean()) / c) ** .9


@amb('space_in')
def f():      # inside: the large ventilation of a building, soft air, an engine two decks away, a transformer
    D = 30.0
    return bedloop([(two(453546, .2, D + 3, 45, 1400), 0), (two(393574, 2, D + 3, 120, 2600), -8), (two(74915, 2, D + 3, 30, 220), -5), (two(453445, 1, D + 3, 40, 600), -13)], D)


@amb('space_low')
def f():      # below: the engine room of a ship through its walls, pumps and water in pipes
    D = 30.0
    engine = eq(two(74915, 20, D + 3, 28, 650), ('peak', 531, -15, 9))       # its one whining note, held down
    return bedloop([(engine, 0), (two(398851, 8, D + 3, 30, 500), -3), (two(568860, 2, D + 3, 150, 1500), -11), (two(453546, 1, D + 3, 45, 500), -9)], D)


@amb('space_out')
def f():      # in the suit: the fan of the life support, one's own calm breath (the recorded takes of sp_breath), a little of the open radio
    D = 34.0
    x = np.zeros(int((D + 3) * SR))
    B = old_takes('space', 'sp_breath')
    r = rng(17)
    t, k = .4, 0
    while t < D - 3.4:
        e = rate(B[(k * 3 + 1) % len(B)], r.uniform(.95, 1.04))
        a = int(t * SR)
        x[a:a + len(e)] += norm(fade(e, .05, .3), 0) * r.uniform(.75, 1)
        t += len(e) / SR + (r.uniform(.15, .35) if k % 2 == 0 else r.uniform(.8, 1.3))
        k += 1
    fan = two(184565, 1.0, D + 3, 70, 1600)
    for f0, g, q in ((1292, -24, 14), (253, -10, 8), (1520, -10, 14), (3124, -18, 14)):        # the laptop fan's whistle: it would sound like an electronic tone
        fan = eq(fan, ('peak', f0, g, q))
    st = clip(701330, .05, 3.6, .3, .3, 900, 2800)
    st = np.tile(st, 12)[:len(x)]
    br_ = stereo(x) / (np.sqrt((x ** 2).mean()) + EPS) * .1
    return bedloop([(fan, -3), (br_, 0), (stereo(st) / (np.sqrt((st ** 2).mean()) + EPS) * .1, -26)], D)


# ---------------------------------------------------------------- pack
# file: (channels, kbit/s opus, aac, decode rate) as in pack.py
FORMAT = {'space': (1, 54, 53, 24000), 'spots': (1, 48, 52, 24000), 'spots_deep': (1, 48, 52, 24000), 'spots_sea': (1, 48, 52, 24000),
          **{'amb_space_' + k: (2, 72, 68, 24000) for k in ('in', 'low', 'out')}}
LOOPS = ('sp_core', 'sp_pump')
TRIM = {'sp_alarm': -2.5, 'sp_o2low': -2.5, 'sp_radio': -1.5, 'sp_reactor': -1.5, 'sp_launch': -1.0, 'sp_geiger': -1.0, 'spot_rig': -2.0}   # brighter than what they replace: that much quieter
ROOT, PUB = real.ROOT, real.PUB
_old = {}


def ff():
    import imageio_ffmpeg
    return os.environ.get('FFMPEG', imageio_ffmpeg.get_ffmpeg_exe())


def old_git(path):
    return subprocess.run(['git', '-C', ROOT, 'show', f'{BASE}:{path}'], capture_output=True, check=True).stdout


def old_manifest():
    s = old_git('src/audio-manifest.js').decode()
    F = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  (\w+): (\{.*\}),$', s, re.M)}
    L = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  (\w+): (\[.*\]),$', s, re.M)}
    return F, L


def old_audio(name):
    """the sprite file of BASE, decoded and aligned on its sync pulse"""
    if name not in _old:
        ch = FORMAT[name][0]
        p = f'{SRC}/_old_{name}.ogg'
        open(p, 'wb').write(old_git(f'public/audio/{name}.ogg'))
        r = subprocess.run([ff(), '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
        os.remove(p)
        x = np.frombuffer(r.stdout, np.float32).astype(float).reshape(-1, ch)
        a = np.abs(x[:int(.2 * SR), 0])
        d = int(np.argmax(a > a.max() * .5)) - int((MARK + .00025) * SR)
        _old[name] = x[d:] if d > 0 else np.concatenate([np.zeros((-d, ch)), x])
    return _old[name]


def old_takes(file, s):
    x = old_audio(file)
    return [np.array(x[int(round(a * SR)):][:int(d * SR), 0]) for a, d, g in old_manifest()[1][s][1]]


def encode(name, x):
    ch, ko, ka, r = FORMAT[name]
    w = f'{SRC}/_{name}.wav'
    sf.write(w, x, SR, subtype='PCM_24')
    q = [ff(), '-y', '-v', 'error', '-i', w, '-map_metadata', '-1']
    subprocess.run(q + ['-c:a', 'libopus', '-b:a', f'{ko}k', '-vbr', 'on', '-compression_level', '9', '-application', 'audio', '-frame_duration', '20', '-cutoff', '12000', f'{PUB}/{name}.ogg'], check=True)
    subprocess.run(q + ['-ar', str(max(24000, r)), '-c:a', 'aac_at', '-b:a', f'{ka}k', '-movflags', '+faststart', f'{PUB}/{name}.m4a'], check=True)
    os.remove(w)


def report(what, x, extra=''):
    print(f'{what:18s} {len(x) / SR:5.2f}s peak {float(db(np.abs(x).max())):5.1f} head {onset(x, -40) / SR * 1000:5.0f} ms {extra}', flush=True)


def build():
    F, L = old_manifest()
    lines_f, lines_s = {}, {}
    out = os.environ.get('GZ_OUT', '')
    for name, (ch, *_) in FORMAT.items():
        head = np.zeros((int(.3 * SR), ch))
        a = int(MARK * SR)
        head[a:a + 48] = (np.hanning(48) * .9)[:, None]
        parts, pos = [head], len(head)
        sets = {s: v[1] for s, v in L.items() if v[0] == name}
        for s, takes in sets.items():
            sl = []
            for i, (at, d, g) in enumerate(takes):
                loop = s in LOOPS or name.startswith('amb_')
                new = name.startswith('amb_') or s in TAKES
                if not new:
                    y = old_audio(name)[int(round(at * SR)):][:int(round(d * SR))]
                else:
                    use(s)
                    if name.startswith('amb_'):
                        y = BEDS[name[4:]]()
                        import pyloudnorm
                        M = pyloudnorm.Meter(SR)
                        was = old_audio(name)[int(round(at * SR)):][:int(round(d * SR))]
                        y = limit(y * amp(M.integrated_loudness(was) - .7 - M.integrated_loudness(y)), -3)        # what the player hears: the old level, a touch under
                    else:
                        y = TAKES[s][i]()[:, None]
                        was = old_audio(name)[int(round(at * SR)):][:int(round(d * SR))]
                        if loop:
                            import pyloudnorm
                            g = REF - pyloudnorm.Meter(SR).integrated_loudness(y) - .7
                        else:
                            g = REF - loud(y[:, 0]) - .7 + TRIM.get(s, 0)
                            for _ in range(2):
                                if g > .8:
                                    y = limit(y[:, 0] * amp(min(g, 8.0)), -1.0, .8, 25)[:, None]
                                    g = REF - loud(y[:, 0]) - .7 + TRIM.get(s, 0)
                        g = round(float(np.clip(g, -30, 30)), 1)
                    report(f'{s}[{i}]', y, f'gain {g:5.1f}' + (f'  seam step {float(np.abs(y[0] - y[-1]).max()):.3f} (inside {float(np.abs(np.diff(y, axis=0)).max()):.3f})' if loop else f'  end {float(db(np.abs(y[-48:]).max())):6.1f}'))
                    if out:
                        os.makedirs(out, exist_ok=True)
                        sf.write(f'{out}/{s}_{i}.wav', y, SR)
                        sf.write(f'{out}/{s}_{i}.was.wav', was, SR)
                w = int(.06 * SR) if loop else 0
                z = np.concatenate([y[-w:], y, y[:w]]) if w else y
                sl.append([round((pos + w) / SR, 5), round(len(y) / SR, 5), g])
                parts += [z, np.zeros((int(.05 * SR), ch))]
                pos += len(z) + int(.05 * SR)
            lines_s[s] = [name, sl]
        parts.append(np.zeros((int(.05 * SR), ch)))
        x = np.concatenate(parts)
        encode(name, x)
        lines_f[name] = dict(F[name], dur=round(len(x) / SR, 2), ogg=os.path.getsize(f'{PUB}/{name}.ogg'), m4a=os.path.getsize(f'{PUB}/{name}.m4a'))
    p = ROOT + '/src/audio-manifest.js'
    s = open(p).read()
    for k, v in lines_f.items():
        s, n = re.subn(r'^  %s: \{.*\n' % k, lambda m: f'  {k}: {json.dumps(v)},\n', s, flags=re.M)
        assert n == 1, k
    for k, v in lines_s.items():
        s, n = re.subn(r'^  %s: \[.*\n' % k, lambda m: f"  {k}: {json.dumps(v, separators=(',', ':'))},\n", s, flags=re.M)
        assert n == 1, k
    open(p, 'w').write(s)
    credits()


def credits():
    meta = json.load(open(SRC + '/meta.json'))
    mark = '\n' + '=' * 80 + '\n4. Recordings that replaced synthesized sounds (tools/audio/real_space.py): space, spots, spots_deep, spots_sea, amb_space_*\n' + '=' * 80 + '\n'
    out, by = [], []
    for k in sorted(real.USED, key=lambda k: meta[str(k)]['who'].lower()):
        m = meta[str(k)]
        cc0 = all('zero' in x for x in m['lic'])
        lic = 'CC0  https://creativecommons.org/publicdomain/zero/1.0/' if cc0 else 'CC-BY  https://creativecommons.org/' + m['lic'][0]
        title = re.sub(r' by %s$' % re.escape(m['who']), '', m['title'])
        if not cc0:
            by.append([m['who'], title, f'https://freesound.org/s/{k}/', 'CC-BY ' + m['lic'][0].rsplit('/', 1)[1]])
        out.append(f"- {title}\n    author: {m['who']}\n    source: https://freesound.org/s/{k}/\n    licence: {lic}\n    used in: {', '.join(sorted(real.USED[k]))}")
    p = PUB + '/CREDITS.txt'
    s = open(p).read().split(mark)[0]
    open(p, 'w').write(s + mark + '\n'.join(out) + '\n')
    p = ROOT + '/src/audio-credits.js'
    s = open(p).read()
    for row in by:
        if row[2] not in s:
            s = s.replace('\n];', '\n  ' + json.dumps(row, ensure_ascii=False) + ',\n];')
            print('CC BY added:', row)
    open(p, 'w').write(s)


if __name__ == '__main__':
    if not SRC:
        raise SystemExit('set GZ_SRC to a folder for the recordings')
    if sys.argv[1] == 'fetch':
        real.FS, real.VSCO = FS, {}
        real.fetch()
    else:
        build()
