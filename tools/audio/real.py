"""Sounds that used to be synthesized only (item reveal, boss and dam sounds, a few electronic-sounding UI cues), rebuilt from recordings.

    GZ_SRC=folder python tools/audio/real.py fetch          # download the recordings (an empty folder of its own); licences are checked page by page
    GZ_SRC=folder python tools/audio/real.py build [name…]  # render, pack into public/audio/x_*.{ogg,m4a}, add to src/audio-manifest.js and CREDITS.txt

Nothing here touches the other sprite files: the manifest and CREDITS.txt are only extended. Run it again after pack.py / credits.py,
which write those two files from scratch. No synthesized tone or noise is mixed in: only recordings (cut, filtered, re-pitched, layered).
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from dsp import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PUB = ROOT + '/public/audio'
SRC = os.environ.get('GZ_SRC', '')
REF, MARK = -18.0, 0.1

# freesound.org sound id → author (all CC0; fetch() reads every page again and stops if a licence is not CC0 / CC BY)
FS = [418424, 438696, 637823, 524512, 539823, 468854, 528419, 676988, 708772, 718445, 479296, 549897, 549898, 218318, 854646, 432265, 453689, 79696,
      340643, 530116, 816964, 701314, 701327, 701330, 453683, 637959, 453445, 233254, 742725, 432495, 451933, 759010, 467880, 332563, 547305, 665139]
_V, _W = 'VSCO 1 Percussion/varMetal/', 'VSCO 1 Percussion/varWood/'
VSCO = {
    **{f'glock_{n}': f'Percussion/Glock/glock_medium_{n}.wav' for n in 'G4 C5 G5 C6'.split()},
    **{f'harp_{n}': f'Strings/Harp/KSHarp_{n}_mf.wav' for n in 'C3 G3 C5 E5 G5 E3'.split()},
    'tri': 'Percussion/Triangle3-Hit_v1_rr1_Sum.wav', 'chimes': _V + 'various/windchimes_asc1.wav',
    'swell': 'Percussion/susCymb1-cresc-Short_v1.wav', 'wood': _W + 'wood_click_pp_1.wav', 'ratchet': _W + 'ratchet1.wav',
}


# ---------------------------------------------------------------- fetch
def _get(url):
    for k in range(8):
        try:
            time.sleep(1.6)
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'gz-sound/1.0'}), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(20 * (k + 1))
    raise SystemExit('rate limited')


def fetch():
    os.makedirs(SRC + '/vsco', exist_ok=True)
    meta_p = SRC + '/meta.json'
    meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
    for i in map(str, FS):
        if i in meta and os.path.exists(f'{SRC}/{i}.mp3'):
            continue
        h = _get(f'https://freesound.org/s/{i}/').decode()
        lic = set(re.findall(r'creativecommons\.org/(publicdomain/zero/1\.0|licenses/[a-z-]+/[0-9.]+)', h))
        if not lic or not all(x.startswith(('publicdomain/zero', 'licenses/by/')) for x in lic):
            raise SystemExit(f'licence of {i}: {lic}')
        mp3 = re.search(r'https://cdn\.freesound\.org/previews/[^"\']+-[lh]q\.mp3', h)[0].replace('-lq.mp3', '-hq.mp3')
        who = re.search(r'/people/([^/]+)/sounds/%s/' % i, h)[1]
        title = re.search(r'<meta property="og:title" content="([^"]*)"', h)
        open(f'{SRC}/{i}.mp3', 'wb').write(_get(mp3))
        meta[i] = dict(who=who, title=title[1] if title else i, lic=sorted(lic))
        json.dump(meta, open(meta_p, 'w'), ensure_ascii=False, indent=1)
        print(i, meta[i]['title'], flush=True)
    for k, p in VSCO.items():
        f = f'{SRC}/vsco/{k}.wav'
        if not os.path.exists(f):
            open(f, 'wb').write(_get('https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/' + urllib.parse.quote(p)))
            print(k, flush=True)


# ---------------------------------------------------------------- the small vocabulary
_cache, USED, _cur = {}, {}, ['']


def S(key, a=0.0, d=None):
    """stretch [a, a + d] s of a recording (freesound id or VSCO name), mono 48 kHz"""
    if key not in _cache:
        import imageio_ffmpeg
        p = f'{SRC}/{key}.mp3' if isinstance(key, int) else f'{SRC}/vsco/{key}.wav'
        r = subprocess.run([os.environ.get('FFMPEG', imageio_ffmpeg.get_ffmpeg_exe()), '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
        _cache[key] = np.frombuffer(r.stdout, np.float32).astype(float)
    USED.setdefault(key, set()).add(_cur[0])
    x = _cache[key]
    i = int(a * SR)
    return np.array(x[i:] if d is None else x[i:i + int(d * SR)])


def note(key, a=0.0, d=None, semi=0):
    """an instrument note from its attack, peak 1"""
    x = S(key)
    i = max(0, onset(x, -26) - int(.003 * SR))
    x = x[i:]
    if semi:
        x = rate(x, 2 ** (semi / 12))
    return norm(fade(x[int(a * SR):][:int((d or 9) * SR)], .001, min(.5, (d or 1) * .6)), 0)


def cut_(key, a, d, fin=.004, fout=.03):
    return norm(fade(S(key, a, d), fin, fout), 0)


def layer(*parts):
    """(signal, start s, gain dB)"""
    return mix([(x, t, g) for x, t, g in parts])


def glide(x, points):
    """varispeed: points [(output second, playback rate), …] — the pitch of a recorded motor or siren rising and falling"""
    n = int(points[-1][0] * SR)
    t = np.arange(n) / SR
    pos = np.cumsum(np.interp(t, [p[0] for p in points], [p[1] for p in points]))
    return np.interp(pos, np.arange(len(x)), x, right=0)


def done(x, dur=None, fin=.002, fout=None, hpf=50, top=9000):
    """no rumble below, no needles above, silent ends"""
    x = hp(x, hpf, 2)
    x = lp(x, top, 2)
    if dur:
        x = x[:int(dur * SR)]
    x = norm(x, -1)
    x = fade(x, fin, fout if fout is not None else min(.2, len(x) / SR * .35))
    return fade(x, 0, min(.008, len(x) / SR * .2))


def bed(x, dur, over, top, hpf=40):
    """one piece of a continuous sound: equal-power fades of `over` seconds, so that pieces `dur - over` apart add up to a steady level"""
    x = lp(hp(x, hpf, 2), top, 2)[:int(dur * SR)]
    n = int(over * SR)
    w = np.sin(np.linspace(0, np.pi / 2, n))
    x[:n] *= w
    x[-n:] *= w[::-1]
    return norm(x, -3)


R = {}


def recipe(name):
    def d(f):
        R[name] = f
        return f
    return d


# ---- an item appears: the rarer, the richer (ladder of length, notes and instruments; loudness is set in audio-defs.js)
@recipe('x_ui/r_reveal0')
def f():      # a small thing is put down: one soft wooden tick
    return done(note('wood', d=.14), .14, top=3500, hpf=180)


@recipe('x_ui/r_reveal1')
def f():      # one small glockenspiel note, damped with the finger
    x = note('glock_G4', d=.5)
    x *= np.exp(-np.arange(len(x)) / SR / .14)
    return done(x, .48, fin=.004, top=6000, hpf=200)


@recipe('x_ui/r_reveal2')
def f():      # two notes upwards, C - G
    return done(layer((note('glock_C5', d=.55, semi=-12), 0, -5), (note('glock_G4', d=.8), .11, -3), (note('harp_C5', d=.8), 0, -4)), .85, top=6500, hpf=180)


@recipe('x_ui/r_reveal3')
def f():      # three notes (C E G) over a low harp string
    return done(layer((note('glock_G4', d=1.0, semi=-7), 0, -7), (note('glock_G4', d=1.0, semi=-3), .1, -7), (note('glock_G4', d=1.2), .2, -6),
                      (note('harp_C5', d=1.3), 0, -2), (note('harp_G3', d=1.3), .02, -5)), 1.3, top=7000, hpf=110)


@recipe('x_ui/r_reveal4')
def f():      # gold: harp arpeggio, glockenspiel on top, a triangle
    return done(layer((note('harp_C3', d=1.8), 0, -4), (note('harp_C5', d=1.5), .02, -3), (note('harp_E5', d=1.4), .11, -3), (note('harp_G5', d=1.3), .2, -3),
                      (note('glock_C5', d=1.4), .3, -8), (note('glock_C5', d=1.1, semi=4), .41, -10), (note('tri', d=1.4), .3, -11)), 1.8, top=8000, hpf=70)


@recipe('x_ui/r_reveal5')
def f():      # red: a tubular bell, low harp chord, a rising glockenspiel, chimes, a soft cymbal that opens under it
    swell = note('swell', d=2.3)[:int(2.3 * SR)]
    up = [(note('glock_G4', d=1.5, semi=-7), .26, -10), (note('glock_G4', d=1.4, semi=-3), .36, -10), (note('glock_G4', d=1.4), .46, -10), (note('glock_C5', d=1.6), .60, -9)]
    return done(layer((note(418424, d=2.6), .14, -2), (note('harp_C3', d=2.6), 0, -3), (note('harp_G3', d=2.4), .06, -6), (note('harp_E5', d=1.8), .12, -7),
                      (note('harp_G5', d=1.7), .19, -7), *up, (note('tri', d=1.6), .62, -12), (note('chimes', d=1.8), .7, -15), (swell, 0, -17)),
                2.6, fout=.8, top=8500, hpf=50)


# ---- menu and machines: recordings only
@recipe('x_ui/r_ex_start')
def f():      # a two-way radio is keyed: its own power-on tones between two clicks of the key
    k = cut_(451933, 1.67, .09, .001, .04)
    return done(layer((lp(k, 3500), 0, -12), (cut_(701327, 0, .55, .003, .08), .07, -2)), .66, hpf=250, top=4500)


@recipe('x_ui/r_ex_tick')
def f():      # one tick of a mechanical clock
    return done(cut_(547305, .02, .09, .001, .04), .09, fin=.001, hpf=350, top=5000)


@recipe('x_ui/r_card_ok')
def f():      # the reader's own beep, a second one higher, the magnet lets go
    b = cut_(759010, 0, .11, .002, .02)
    return done(layer((b, 0, -4), (rate(b, 1.26), .13, -3), (lp(cut_(451933, 1.67, .12, .001, .06), 2600), .34, -5)), .5, hpf=150, top=5500)


@recipe('x_ui/r_card_deny')
def f():      # two short bursts of a door buzzer
    z = lp(S(332563, 1.0, 1.0), 2600, 2)
    a, b = norm(fade(z[:int(.12 * SR)], .006, .02), 0), norm(fade(z[int(.3 * SR):int(.5 * SR)], .006, .03), 0)
    return done(layer((a, 0, 0), (b, .18, 0)), .4, hpf=150, top=3500)


@recipe('x_ui/r_laser')
def f():      # sniper lock: the double beep of a camera that has found focus
    return done(cut_(467880, .18, .16, .003, .02), .16, hpf=500, top=5000)


@recipe('x_ui/r_power')
def f():      # the breaker falls; the recorded hum of the transformer sinks away
    hum = lp(glide(S(453445, 2.0, 4.0), [(0, 1.0), (.5, .8), (1.9, .28)]), 1800)
    hum = norm(hum, 0) * np.exp(-np.arange(len(hum)) / SR / .9)
    return done(layer((cut_(451933, 1.65, .5, .001, .2), 0, -3), (cut_(432495, 1.8, .7, .003, .3), .01, -6), (fade(lp(cut_(453689, .28, .25), 5000), .004, .12), .02, -16), (hum, .03, -3)),
                2.0, fout=.7, hpf=45, top=6000)


@recipe('x_ui/r_nvg_on')
def f():      # night vision: a high-voltage supply coming up (a flash capacitor charging)
    k = cut_(451933, 1.68, .06, .001, .03)
    return done(layer((lp(k, 3500), 0, -8), (fade(cut_(432265, .1, .55), .06, .3), .03, -4)), .6, hpf=500, top=6000)


@recipe('x_ui/r_nvg_off')
def f():      # … and running down
    w = glide(S(432265, .5, 1.2), [(0, 1.3), (.5, .4)])
    k = cut_(451933, 1.68, .06, .001, .03)
    return done(layer((lp(k, 3500), 0, -6), (norm(fade(w, .02, .35), 0), .02, -6)), .55, hpf=300, top=5000)


@recipe('x_ui/r_radio_static')
def f():      # a hand radio opened on a channel
    return done(S(701330, .5, 2.4), 2.4, fin=.05, fout=.25, hpf=300, top=4000)


@recipe('x_ui/r_radio_blip')
def f():      # squelch, then the radio's own key tone
    return done(layer((fade(cut_(701330, 1.0, .3), .02, .06), 0, -10), (cut_(701314, 0, .2, .002, .03), .3, -3)), .52, hpf=300, top=4500)


# ---- 「潮目」: diving, the harpoon gun
@recipe('x_world/r_fk_bubbles')
def f():
    return done(cut_(539823, 1.9, .9, .02, .25), .9, hpf=90, top=4500)


@recipe('x_world/r_fk_splash')
def f():
    return done(layer((cut_(637823, .5, 1.1, .004, .5), 0, 0), (cut_(524512, .72, .35, .004, .15), 0, -7)), 1.1, hpf=70, top=8000)


@recipe('x_world/r_fk_wind')
def f():      # the rubbers are drawn, tooth by tooth
    tooth = lp(cut_('ratchet', .02, .045, .001, .02), 3200)
    r = [(rate(tooth, .72 + .03 * i), i * .13 + .02, -9) for i in range(6)]
    return done(layer((rate(cut_(528419, .15, .7, .04, .1), .85), 0, -3), (cut_(676988, 0, .5, .05, .15), .55, -4), *r, (lp(cut_(451933, 1.68, .08), 2500), .9, -8)), 1.25, hpf=90, top=5500)


@recipe('x_world/r_fk_shot')
def f():
    return done(layer((cut_(468854, .08, .35, .001, .2), 0, 0), (lp(cut_(528419, .6, .12), 2500), .0, -10)), .36, fin=.001, hpf=60)


# ---- 「土竜」: the hatch lid, the warning
@recipe('x_world/r_mg_lid')
def f():      # the heavy cover scrapes aside and settles
    return done(layer((cut_(708772, 1.75, .45, .02, .12), 0, -4), (rate(cut_(718445, .5, .5, .002, .25), .8), .27, -2)), .72, hpf=55, top=6000)


@recipe('x_world/r_mg_rattle')
def f():      # the lid chatters three times over hissing steam
    k = cut_(718445, .545, .2, .001, .1)
    steam = fade(hp(S(479296, .3, 1.55), 1800, 2), .3, .6)
    return done(layer((k, 0, -3), (rate(k, 1.07), .17, -6), (rate(k, .94), .52, -1), (norm(steam, 0), 0, -18)), 1.55, fin=.002, hpf=110, top=7000)


@recipe('x_world/r_mg_bell')
def f():      # trip wire: two small bells on it
    a, b = cut_(549898, 0, .5, .001, .3), cut_(549897, 0, .45, .001, .25)
    return done(layer((a, 0, -2), (rate(b, 1.3), .09, -5), (rate(a, 1.02), .21, -7), (rate(b, 1.29), .36, -11)), .75, fin=.001, hpf=500, top=6500)


# ---- 「織姫」: the drones
@recipe('x_world/r_or_chirp')
def f():      # the drone's own beeps
    return done(cut_(854646, .02, .34, .004, .05), .34, hpf=300, top=6000)


@recipe('x_world/r_or_charge')
def f():      # a flash capacitor charging: the real rising whine
    x = S(432265, .12, 1.45)
    ramp = np.linspace(.35, 1.0, len(x))
    return done(norm(x * ramp, 0), 1.45, fin=.15, fout=.12, hpf=600, top=6500)


@recipe('x_world/r_or_beam')
def f():      # an arc
    return done(layer((cut_(453689, .27, .55, .004, .2), 0, 0), (cut_(79696, 1.0, .55, .01, .2), 0, -7)), .55, hpf=200, top=4800)


@recipe('x_world/r_or_mend')
def f():      # short welding
    return done(cut_(79696, 2.1, .66, .05, .25), .66, hpf=500, top=5000)


@recipe('x_world/r_or_down')
def f():      # the rotors lose their speed, it hits the floor
    m = glide(S(854646, 2.85, 1.2), [(0, 1.0), (.45, .35)])
    return done(layer((norm(fade(m, .004, .15), 0), 0, -2), (rate(cut_(718445, .545, .35, .001, .2), 1.2), .34, -4)), .7, hpf=90, top=6500)


# ---- 「堰守」: the valve, the siren, the water
@recipe('x_world/r_sk_siren')
def f():      # one swell of a motor siren (the recording of a real one, run up and down)
    return done(glide(S(438696, 6.0, 4.0), [(0, .62), (.55, 1.12), (.95, 1.12), (1.55, .72)]), 1.55, fin=.12, fout=.4, hpf=150, top=5000)


@recipe('x_world/r_sk_valve')
def f():      # the wheel gives, pressure behind it
    water = fade(lp(S(665139, 2.0, 1.25), 2200), .5, .35)
    return done(layer((cut_(340643, .05, 1.1, .005, .3), 0, -2), (norm(water, 0), .1, -5)), 1.3, hpf=100, top=6000)


@recipe('x_world/r_sk_wave')
def f():      # the released water comes down the floor
    w = norm(S(453683, 4.0, 1.9), 0)
    t = np.arange(len(w)) / SR
    w = w * np.interp(t, [0, .25, 1.0, 1.9], [0, 1, .9, 0])
    return done(layer((w, 0, -1), (norm(fade(lp(S(665139, 5.9, 1.9), 900), .15, .7), 0), 0, -3), (cut_(637823, .5, .9, .01, .5), 0, -8)), 1.9, fin=.03, fout=.5, hpf=45, top=7000)


@recipe('x_world/r_sk_shut')
def f():      # the monitor shutter drops, the water dies to a hiss
    h = fade(hp(S(479296, .2, .75), 1500), .03, .6)
    return done(layer((cut_(432495, 1.78, .5, .002, .3), 0, 0), (norm(h, 0), .05, -15)), .8, hpf=110, top=6500)


# ---- 「鈴蘭」
@recipe('x_world/r_sz_glass')
def f():      # two flasks touch
    return done(cut_(816964, .04, .5, .002, .15), .5, hpf=600, top=8000)


@recipe('x_world/r_sz_ampoule')
def f():      # the neck snaps, a small knock of glass, the injector
    snap = hp(cut_(530116, 0, .07, .001, .035), 2000)
    hiss = fade(hp(S(479296, 1.0, .35), 2500), .08, .2)
    return done(layer((norm(snap, 0), 0, 0), (cut_(816964, .42, .2, .002, .1), .34, -9), (norm(hiss, 0), .66, -15)), 1.05, hpf=600, top=6500)


# ---- 「山鳴り」
@recipe('x_world/r_bl_whistle')
def f():      # three long blasts on a pea whistle
    b = cut_(218318, .13, .72, .006, .2)
    b = stretch(b, 1.08)
    return done(layer((b, 0, 0), (rate(b, 1.005), .95, 0), (stretch(b, 1.12), 1.9, 0)), 2.75, fout=.15, hpf=500, top=6000)


# ---- ダム: continuous beds (see bed()), bird, siren, lift
@recipe('x_world/r_dm_roar_1')
def f():
    return bed(S(453683, 8.0, 6.0), 5.9, 1.7, 3200)


@recipe('x_world/r_dm_roar_2')
def f():
    return bed(S(453683, 19.0, 6.0), 5.9, 1.7, 3200)


@recipe('x_world/r_dm_river_1')
def f():
    return bed(S(637959, 5.0, 6.0), 5.6, 1.6, 5000, 120)


@recipe('x_world/r_dm_river_2')
def f():
    return bed(S(637959, 23.0, 6.0), 5.6, 1.6, 5000, 120)


@recipe('x_world/r_dm_hum')
def f():
    return bed(S(453445, 8.0, 7.7), 7.6, 1.6, 2500, 40)


@recipe('x_world/r_dm_bird_1')
def f():
    b = cut_(233254, .1, .8, .02, .2)
    return done(layer((b, 0, 0), (rate(b, 1.06), .42, -4)), 1.1, hpf=900, top=7000)


@recipe('x_world/r_dm_bird_2')
def f():
    return done(rate(cut_(233254, .1, .8, .02, .2), .92), .85, hpf=900, top=7000)


@recipe('x_world/r_dm_siren')
def f():      # one cycle of the discharge warning: up, hold, down (the map asks again every 6.2 s)
    return done(glide(S(438696, 6.0, 9.0), [(0, .55), (2.0, 1.0), (3.6, 1.0), (6.3, .55)]), 6.3, fin=.35, fout=.5, hpf=140, top=5000)


@recipe('x_world/r_dm_lift')
def f():
    return done(S(742725, 1.55, 1.65), 1.65, fin=.12, fout=.45, hpf=40, top=3500)


@recipe('x_world/r_dm_clunk')
def f():
    return done(layer((cut_(432495, 1.8, .4, .003, .25), 0, 0), (cut_(451933, 1.67, .2, .001, .1), 0, -6)), .4, fin=.003, hpf=45, top=4000)


# ---------------------------------------------------------------- pack
FILES = {'x_ui': (64, 80, 48000, 32000), 'x_world': (64, 72, 32000, 24000)}       # kbit/s opus, aac, decode rate, lite rate


def encode(name, x):
    import imageio_ffmpeg
    ff = os.environ.get('FFMPEG', imageio_ffmpeg.get_ffmpeg_exe())
    ko, ka, r, _ = FILES[name]
    w = f'{SRC}/_{name}.wav'
    sf.write(w, x, SR, subtype='PCM_24')
    q = [ff, '-y', '-v', 'error', '-i', w, '-map_metadata', '-1']
    subprocess.run(q + ['-c:a', 'libopus', '-b:a', f'{ko}k', '-vbr', 'on', '-compression_level', '9', '-frame_duration', '20', '-cutoff', str(20000 if r > 24000 else 12000), f'{PUB}/{name}.ogg'], check=True)
    subprocess.run(q + ['-ar', str(r), '-c:a', 'aac_at', '-b:a', f'{ka}k', '-movflags', '+faststart', f'{PUB}/{name}.m4a'], check=True)
    os.remove(w)


def build():
    takes = {}
    for key, fn in R.items():
        file, name = key.split('/')
        m = re.match(r'^(.*?)_(\d)$', name)
        s = m[1] if m else name
        _cur[0] = s[2:]
        takes.setdefault(file, []).append((s, fn()))
    man, slices = {}, {}
    for file, L in takes.items():
        head = np.zeros(int(.3 * SR))
        a = int(MARK * SR)
        head[a:a + 48] = np.hanning(48) * .9
        parts, pos = [head], len(head)
        for s, x in L:
            g = REF - loud(x)
            for _ in range(2):              # as pack.py: needle peaks are rounded off so that the take reaches the common level
                if g > .8:
                    x = limit(x * amp(min(g, 8.0)), -1.0, .8, 25)
                    g = REF - loud(x)
            slices.setdefault(s, [file, []])[1].append([round(pos / SR, 5), round(len(x) / SR, 5), round(float(np.clip(g, -30, 30)), 1)])
            print(f'{file:8s} {s:14s} {len(x) / SR:5.2f}s  peak {float(db(np.abs(x).max())):5.1f}  loud+gain {loud(x) + g:6.1f}  head {onset(x, -40) / SR * 1000:5.0f} ms  end {float(db(np.abs(x[-48:]).max())):6.1f}')
            parts += [x, np.zeros(int(.05 * SR))]
            pos += len(x) + int(.05 * SR)
        parts.append(np.zeros(int(.05 * SR)))
        x = np.concatenate(parts)
        os.makedirs(PUB, exist_ok=True)
        encode(file, x)
        man[file] = dict(dur=round(len(x) / SR, 2), ch=1, rate=FILES[file][2], lite=FILES[file][3], ogg=os.path.getsize(f'{PUB}/{file}.ogg'), m4a=os.path.getsize(f'{PUB}/{file}.m4a'))
    manifest(man, slices)
    credits()


def manifest(man, slices):
    """replace / add the lines of x_* files and r_* sets, leave every other line as it is"""
    p = ROOT + '/src/audio-manifest.js'
    s = open(p).read()
    s = re.sub(r'^  (x_\w+|r_\w+): .*\n', '', s, flags=re.M)
    files = ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in man.items())
    sets = ''.join(f"  {k}: {json.dumps(v, separators=(',', ':'))},\n" for k, v in sorted(slices.items()))
    s = s.replace('export const FILES = {\n', 'export const FILES = {\n' + files).replace('export const SLICES = {\n', 'export const SLICES = {\n' + sets)
    open(p, 'w').write(s)


def credits():
    meta = json.load(open(SRC + '/meta.json'))
    mark = '\n' + '=' * 80 + '\n3. Sounds added later (tools/audio/real.py): x_ui, x_world\n' + '=' * 80 + '\n'
    out, by = [], []
    for k in sorted((k for k in USED if isinstance(k, int)), key=lambda k: meta[str(k)]['who'].lower()):
        m = meta[str(k)]
        cc0 = all('zero' in x for x in m['lic'])
        lic = 'CC0  https://creativecommons.org/publicdomain/zero/1.0/' if cc0 else 'CC-BY  https://creativecommons.org/' + m['lic'][0]
        if not cc0:
            by.append(k)
        title = re.sub(r' by %s$' % re.escape(m['who']), '', m['title'])
        out.append(f"- {title}\n    author: {m['who']}\n    source: https://freesound.org/s/{k}/\n    licence: {lic}\n    used in: {', '.join(sorted(USED[k]))}")
    v = sorted(set().union(*(USED[k] for k in USED if not isinstance(k, int))))
    out.append('- VSCO 2: Community Edition (glockenspiel, harp, triangle, wind chimes, cymbal, wood block, ratchet)\n    author: Versilian Studios LLC. / Sam Gossner\n'
               f"    source: https://github.com/sgossner/VSCO-2-CE\n    licence: CC0  https://creativecommons.org/publicdomain/zero/1.0/\n    used in: {', '.join(v)}")
    p = PUB + '/CREDITS.txt'
    s = open(p).read().split(mark)[0]
    open(p, 'w').write(s + mark + '\n'.join(out) + '\n')
    if by:
        print('CC BY — add to src/audio-credits.js:', by)


if __name__ == '__main__':
    if not SRC:
        raise SystemExit('set GZ_SRC to a folder for the recordings')
    {'fetch': fetch, 'build': build}[sys.argv[1]]()
