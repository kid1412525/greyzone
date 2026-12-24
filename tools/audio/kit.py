"""Source paths, event picking and the small layering vocabulary shared by the recipe files."""
import glob
import os
import re
import sys
from functools import lru_cache
from dsp import *

SRC = os.environ.get('GZ_SRC', '/private/tmp/claude-501/s/760798487519/scratchpad/soundsrc')
OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')
LAV = SRC + '/gh/free-sfx-library/sounds/lavender-cc0-sounds/'
OGA = SRC + '/gh/opengameart-sound-effect'
USED = {}          # path → set of outputs (feeds CREDITS.txt)
_cur = ['']


def F(i):
    """FSD50K clip"""
    return f'{SRC}/fsd/{i}.wav'


def R(k):
    """firearm library take, e.g. 'D_12'"""
    f = glob.glob(f'{SRC}/ffsl/raw/*/{k}.wav')
    if not f:
        raise FileNotFoundError(k)
    return f[0]


def P(pat):
    """first file of the CC0 packs whose path matches (regex on the path below soundsrc/gh)"""
    for f in _files():
        if re.search(pat, f):
            return SRC + '/gh/' + f
    raise FileNotFoundError(pat)


def PP(pat):
    r = [SRC + '/gh/' + f for f in _files() if re.search(pat, f)]
    if not r:
        raise FileNotFoundError(pat)
    return r


@lru_cache(1)
def _files():
    p = os.path.join(SRC, 'gh_files.txt')
    if not os.path.exists(p):
        fs = []
        for a in ('free-sfx-library/sounds', *[f'opengameart-sound-effect{s}' for s in ('', '-3', '-4', '-8', '-9', '-10', '-11', '-12')]):
            for d, _, n in os.walk(f'{SRC}/gh/{a}'):
                fs += [os.path.relpath(os.path.join(d, x), SRC + '/gh') for x in n if x.lower().endswith(('.wav', '.ogg', '.flac', '.mp3'))]
        best = {}
        for f in sorted(fs):          # one file per sound: lossless first
            b = re.sub(r'/(wav|ogg|flac|mp3)/', '/', re.sub(r'\.\w+$', '', f), flags=re.I)
            q = {'flac': 3, 'wav': 3, 'ogg': 1, 'mp3': 0}[f.rsplit('.', 1)[-1].lower()]
            if b not in best or q > best[b][0]:
                best[b] = (q, f)
        open(p, 'w').write('\n'.join(sorted(v[1] for v in best.values())))
    return open(p).read().split('\n')


@lru_cache(160)
def _load(path, st, a, d):
    return load(path, not st, start=a, dur=d)


def src(path, a=0.0, d=None, st=False):
    """a stretch of a source file (seconds), remembered for the credits"""
    USED.setdefault(path, set()).add(_cur[0])
    return np.array(_load(path, st, a, d))


@lru_cache(300)
def _events(path, thr, gap, ms):
    x = mono(_load(path, False, 0.0, None))
    e = env_ms(x, ms)
    pk = e.max()
    idx = np.nonzero(e > pk * amp(thr))[0]
    on, last = [], -1e9
    for k in idx:
        if k - last > gap * SR:
            on.append(int(k))
        last = k
    out = []
    for i, a in enumerate(on):
        b = max(a + int(.02 * SR), on[i + 1] - int(.012 * SR)) if i + 1 < len(on) else len(x)     # stop before the next one begins
        s = e[a:b]
        p = s.max()
        low = np.nonzero(s > p * amp(-46))[0][-1]
        out.append((a, min(b, a + low + int(.03 * SR)), float(db(p))))
    return out


def ev(path, i=None, thr=-20, gap=.12, pre=.004, maxd=.7, ms=3.0, fo=None):
    """separate events of a recording. i: index → one signal; None → all of them"""
    USED.setdefault(path, set()).add(_cur[0])
    x = mono(_load(path, False, 0.0, None))
    E = _events(path, thr, gap, ms)
    r = []
    for k, (a, b, _) in enumerate(E):
        if i is not None and k != i % len(E):
            continue
        a = max(0, a - int(pre * SR))
        y = np.array(x[a:min(b, a + int(maxd * SR))])
        r.append(fade(y, min(.002, pre * .5), fo if fo is not None else min(.06, len(y) / SR * .3)))
    return r if i is None else r[0]


def snap(y, thr=-9.0, lead=.003):
    """start at the real blow: recordings often begin with a softer scrape that would make a layered sound land twice"""
    e = env_ms(y, 2)
    k = int(np.argmax(e > e.max() * amp(thr)))
    a = max(0, k - int(lead * SR))
    return fade(y[a:], min(.0015, lead * .5), min(.03, (len(y) - a) / SR * .3))


def best(path, n, thr=-18, gap=.16, maxd=.5, pre=.005, ms=4.0, lo=.10):
    """the n most typical events (loudness near the median, long enough), in recording order"""
    USED.setdefault(path, set()).add(_cur[0])
    E = _events(path, thr, gap, ms)
    q = [(a, b, p) for a, b, p in E if (b - a) / SR >= lo] or E
    md = np.median([p for _, _, p in q])
    q = sorted(sorted(q, key=lambda t: abs(t[2] - md))[:n])
    x = mono(_load(path, False, 0.0, None))
    r = []
    for a, b, _ in q:
        a = max(0, a - int(pre * SR))
        y = np.array(x[a:min(b, a + int(maxd * SR))])
        r.append(fade(y, .002, min(.09, len(y) / SR * .35)))
    return r


def n1(x):
    """peak 1"""
    return x / (np.abs(x).max() + EPS)


def lay(*parts, dur=None):
    """parts: (signal, start ms, dB re peak 1)"""
    return mix([(n1(x), t / 1000, g) for x, t, g in parts], dur)


def finish(x, dur=None, fin=.0008, fout=None, ceil=-1.0, hpf=40):
    x = hp(x, hpf, 2)
    if dur:
        x = x[:int(dur * SR)]
    x = norm(x, ceil)
    x = fade(x, fin, fout if fout is not None else min(.12, len(x) / SR * .4))
    return fade(x, 0, min(.006, len(x) / SR * .2))             # the very end is always silent


RECIPES = {}


def recipe(name, n=1):
    """@recipe('step/step_snow_run', 6): the function gets the take index"""
    def d(f):
        RECIPES[name] = (f, n)
        return f
    return d


def run(argv):
    """build all recipes, or those whose name contains one of the arguments"""
    todo = [(k, v) for k, v in RECIPES.items() if v[0].__module__ == '__main__' and (not argv or any(a in k for a in argv))]      # not the ones of imported recipe files
    for name, (f, n) in todo:
        for i in range(n):
            _cur[0] = f'{name}_{i}'
            try:
                save(f'{OUT}/{name}_{i}.wav', f(i))
            except FileNotFoundError as e:
                print('MISSING', name, i, e, flush=True)
            except Exception as e:
                print('ERROR', name, i, type(e).__name__, e, flush=True)
        print(name, n, flush=True)
    import json
    p = OUT + '/used.json'
    J = json.load(open(p)) if os.path.exists(p) else {}
    again = {f'{name}_{i}' for name, (f, n) in todo for i in range(n)}
    J = {k: [o for o in v if o not in again] for k, v in J.items()}
    for k, v in USED.items():
        J[k] = sorted(set(J.get(k, [])) | v)
    json.dump({k: v for k, v in J.items() if v}, open(p, 'w'), indent=0)
