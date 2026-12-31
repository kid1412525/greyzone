"""Pack the rendered takes into sprite files (Ogg Opus + AAC in MP4) and write src/audio-manifest.js + public/audio/CREDITS.txt.

usage: pack.py [file …]      only those sprite files are encoded again, the manifest is always complete
Every sprite starts with a sync pulse at 0.1 s (audio-bank.js measures the decoder delay with it); takes are 50 ms apart.
Loops are stored with 60 ms of their own wrap-around on both sides, so the codec has nothing to do at the seam.
"""
import glob
import json
import os
import re
import subprocess
import sys
from dsp import *

OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PUB = ROOT + '/public/audio'
TMP = OUT + '/_pack'
FF = os.environ.get('FFMPEG', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/venv/lib/python3.9/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
MARK, REF = 0.1, -18.0          # the pulse is a 1 ms bump: a decoder first sees half its height 0.25 ms after MARK

# sprite: (patterns below out/, channels, kbit/s opus, kbit/s aac, decode rate, lite rate). What one hears close by is decoded at the full rate; what comes from
# afar, through a wall or as a bed under everything has nothing above 12 kHz: decoded at 24 kHz it takes half the memory, and the encoders do not spend a bit on it.
G1 = 'pistol smg rifle shotgun'.split()
G2 = 'pdw battle dmr sniper lmg autoshot magnum'.split()
spots = lambda t: [f'spot/{k}_*' for k in t.split()]
FILES = {
    'ui': (['ui/*'], 1, 64, 80, 48000, 32000),
    'guns1': ([f'gun/{k}_[cs]*' for k in G1] + ['gun/crack_*'], 1, 84, 92, 48000, 32000),
    'guns2': ([f'gun/{k}_[cs]*' for k in G2], 1, 84, 92, 48000, 32000),
    'foes': ([f'gun/{k}_[mf]*' for k in G1 + G2] + ['gun/ret_*', 'gun/quiet_*'], 1, 62, 68, 32000, 24000),
    'tail_field': (['tail/field_*'], 2, 84, 84, 20000, 16000),
    'tail_snow': (['tail/snow_*'], 2, 80, 80, 20000, 16000),
    'tail_urban': (['tail/urban_*'], 2, 84, 84, 20000, 16000),
    'tail_in': (['tail/room_*', 'tail/corridor_*', 'tail/hall_*', 'tail/metal_*'], 2, 84, 84, 20000, 16000),
    'tail_deep': (['tail/tunnel_*', 'tail/gallery_*', 'tail/vault_*'], 2, 84, 84, 20000, 16000),
    'hands': (['hand/*'], 1, 64, 70, 32000, 24000),
    'steps': (['step/*'], 1, 66, 72, 32000, 24000),
    'hits': (['hit/*', 'case/*', 'blade/*'], 1, 66, 72, 32000, 24000),
    'foley': (['foley/*', 'search/*', 'med/*'], 1, 52, 56, 24000, 16000),
    'voice': (['voice/*'], 1, 54, 58, 24000, 16000),
    'boom': (['boom/boom*', 'boom/flash*', 'boom/smoke*'], 1, 72, 80, 32000, 24000),
    'thunder': (['boom/thunder*'], 1, 40, 44, 20000, 16000),
    'stings': (['sting/[!h]*'], 2, 88, 88, 20000, 16000),
    'spots': (spots('spot_metal spot_sheet spot_crow spot_drip spot_gust spot_relay gen_pull gen_run radio power'), 1, 48, 52, 24000, 16000),
    'spots_deep': (spots('spot_deep spot_door spot_drop spot_pour spot_pipe spot_vent'), 1, 48, 52, 24000, 16000),
    'spots_sea': (spots('gull wave hull spot_rig buoy ship_horn'), 1, 48, 52, 24000, 16000),
    'space': (['space/*'], 1, 54, 53, 24000, 16000),
    'ir': (['ir/*'], 2, 128, 144, 48000, 32000),
    'mus_lobby_a': (['mus/lobby_a*'], 2, 92, 92, 32000, 24000),
    'mus_lobby_b': (['mus/lobby_b*'], 2, 92, 92, 32000, 24000),
    'mus_lobby_c': (['mus/lobby_c*'], 2, 92, 92, 32000, 24000),
    'mus_explore': (['mus/explore_*'], 2, 66, 68, 16000, 16000),
    'mus_combat': (['mus/combat_*', 'sting/hit*'], 2, 76, 76, 16000, 16000),
    'mus_bossraid': (['mus/bossraid_*'], 2, 72, 72, 16000, 16000),
    'amb_rain': (['bed/rain_*'], 2, 84, 80, 20000, 20000),
    'amb_blizzard': (['bed/blizzard_*'], 2, 76, 72, 24000, 16000),
}
for b in 'yard snow street harbor valley shell lab tunnel gallery hull hideout space_in space_low space_out'.split():
    FILES['amb_' + b] = ([f'bed/{b}_*'], 2, 72, 68, 24000, 16000)
LOOP = re.compile(r'^((bed|mus)/(?!lobby)|space/sp_(core|pump)\.wav)')
RAW = re.compile(r'^(mus|sting|ir)/')            # levels are part of the recording: not normalised
SHARP = re.compile(r'^(gun/crack|hit/whiz)')     # the peak is the sound: never rounded off, the player turns it up instead; one gain for the whole set, so that no take has a smaller head than the others

EVEN = re.compile(r'^step/land_')                # takes of one floor must be equally loud where they are located
STEP = re.compile(r'^step/step_')
STEP_REF = REF - 8.5                             # `step_level` of a step (a step on concrete loses about 9 dB against its loudest 100 ms)


def step_level(z):
    """how loud a step is to the ear: over 0.4 s, half of it judged as a small speaker plays it (nothing below 300 Hz), a little by the 1-5 kHz it is located with"""
    z = np.pad(z, (int(.42 * SR), max(int(.05 * SR), int(.45 * SR) - len(z))))         # (silence in front: the filter mirrors the edge and would count a hard head twice)
    return .42 * loud(z, .4) + .42 * loud(hp(hp(z, 300, 2), 300, 2), .4) + .16 * (loud(bp(z, 1000, 5000, 2), .4) + 2.2)


def set_name(rel):
    g, n = rel[:-4].split('/')
    k = re.match(r'^(.*?)_?(\d+)$', n)
    s, i = (k[1], int(k[2])) if k else (n, 0)
    if g == 'tail':
        s = 'tail_' + s
    elif g == 'bed' and not re.match(r'(rain|blizzard)_', s):
        s = 'amb_' + s
    elif g == 'mus' or g == 'sting' and s != 'drum':
        s = 'mus_' + s
    return s, i


def build(name):
    pats, ch, _, _, rate_, lite = FILES[name]
    fs = sorted({f for p in pats for f in glob.glob(f'{OUT}/{p}.wav')})
    if not fs:
        return None
    n0 = int(.3 * SR)
    head = np.zeros((n0, ch))
    a = int(MARK * SR)
    head[a:a + 48] = (np.hanning(48) * .9)[:, None]
    parts, pos, sl = [head], n0, {}
    off = {}                                         # footsteps: what the ear follows is 1-5 kHz, so part of the levelling happens there (each floor keeps its own balance)
    band = lambda z: bp(z, 1000, 5000, 2)
    for f in fs:
        if EVEN.match(os.path.relpath(f, OUT)):
            z = sf.read(f, always_2d=True, dtype='float64')[0][:, 0]
            off.setdefault(set_name(os.path.relpath(f, OUT))[0], []).append(loud(band(z)) - loud(z))
    off = {k: float(np.mean(v)) for k, v in off.items()}
    one = {}
    for f in fs:
        rel = os.path.relpath(f, OUT)
        if SHARP.match(rel):
            one.setdefault(set_name(rel)[0], []).append(REF - loud(sf.read(f, always_2d=True, dtype='float64')[0][:, 0]))
    for f in fs:
        rel = os.path.relpath(f, OUT)
        x, r = sf.read(f, always_2d=True, dtype='float64')
        assert r == SR, f
        x = np.repeat(x[:, :1], ch, 1) if x.shape[1] < ch else (x.mean(1, keepdims=True) if ch == 1 and x.shape[1] == 2 else x)
        s, i = set_name(rel)
        loop = bool(LOOP.match(rel))
        if RAW.match(rel):
            g = 0.0
        elif loop:
            import pyloudnorm
            g = REF - pyloudnorm.Meter(SR).integrated_loudness(x)
        elif SHARP.match(rel):
            g = float(np.median(one[s]))
        elif STEP.match(rel):
            g = STEP_REF - step_level(x[:, 0])
            for _ in range(2):
                if g > .8:
                    x = limit(x * amp(min(g, 8.0)), -1.0, .8, 25)
                    g = STEP_REF - step_level(x[:, 0])
        else:
            lev = (lambda z: .62 * loud(z) + .38 * (loud(band(z)) - off[s])) if s in off else loud
            g = REF - lev(x[:, 0] if ch == 1 else x)
            for _ in range(2):                       # needle peaks (a dry click, a heel): rounded off so that the take can reach the common level
                if g > .8:
                    x = limit(x * amp(min(g, 8.0)), -1.0, .8, 25)
                    g = REF - lev(x[:, 0] if ch == 1 else x)
        if loop:
            w = int(.06 * SR)
            y = np.concatenate([x[-w:], x, x[:w]])
            t0, d = (pos + w) / SR, len(x) / SR
        else:
            y = x
            t0, d = pos / SR, len(x) / SR
        sl.setdefault(s, []).append((i, round(t0, 5), round(d, 5), round(float(np.clip(g, -30, 30)), 1)))
        parts.append(y)
        gap = int(.05 * SR)
        parts.append(np.zeros((gap, ch)))
        pos += len(y) + gap
    parts.append(np.zeros((int(.05 * SR), ch)))
    x = np.concatenate(parts)
    return x, {k: [v[1:] for v in sorted(L)] for k, L in sl.items()}, len(x) / SR


def enc(name, x):
    os.makedirs(TMP, exist_ok=True)
    os.makedirs(PUB, exist_ok=True)
    _, ch, ko, ka, rate_, _ = FILES[name]
    w = f'{TMP}/{name}.wav'
    sf.write(w, x, SR, subtype='PCM_24')
    q = [FF, '-y', '-v', 'error', '-i', w, '-map_metadata', '-1']
    top = 20000 if rate_ > 24000 else 12000 if rate_ > 16000 else 8000               # Opus: nothing above what is decoded; AAC is stored at the rate it is decoded at (24 kHz at least: below that the start-up delay grows)
    subprocess.run(q + ['-c:a', 'libopus', '-b:a', f'{ko}k', '-vbr', 'on', '-compression_level', '9', '-application', 'audio', '-frame_duration', '20', '-cutoff', str(top), f'{PUB}/{name}.ogg'], check=True)
    subprocess.run(q + ['-ar', str(max(24000, rate_)), '-c:a', 'aac_at', '-b:a', f'{ka}k', '-movflags', '+faststart', f'{PUB}/{name}.m4a'], check=True)
    os.remove(w)


def main(only):
    man = {}
    slices = {}
    P = OUT + '/pack.json'
    old = json.load(open(P)) if os.path.exists(P) else {}
    for name in FILES:
        if only and name not in only and name in old:
            man[name], sl = old[name]['file'], old[name]['slices']
        else:
            b = build(name)
            if not b:
                continue
            x, sl, dur = b
            enc(name, x)
            man[name] = dict(dur=round(dur, 2), ch=FILES[name][1], rate=FILES[name][4], lite=FILES[name][5], ogg=os.path.getsize(f'{PUB}/{name}.ogg'), m4a=os.path.getsize(f'{PUB}/{name}.m4a'))
            print(f"{name:14s} {dur:6.1f}s {len(sl):3d} sets {sum(map(len, sl.values())):4d} takes  ogg {man[name]['ogg'] / 1e3:6.0f} kB  m4a {man[name]['m4a'] / 1e3:6.0f} kB", flush=True)
        old[name] = dict(file=man[name], slices=sl)
        for s, L in sl.items():
            slices[s] = [name, L]
    old = {k: v for k, v in old.items() if k in FILES}
    json.dump(old, open(P, 'w'))
    for f in glob.glob(PUB + '/*.ogg') + glob.glob(PUB + '/*.m4a'):          # files of an earlier list
        if os.path.basename(f)[:-4] not in man and not os.path.basename(f).startswith('x_'):      # x_*: tools/audio/real.py
            os.remove(f)
    with open(ROOT + '/src/audio-manifest.js', 'w') as f:
        f.write('// generated by tools/audio/pack.py — do not edit. FILES: sprite files in public/audio (seconds, channels, decode rates, bytes);\n')
        f.write('// SLICES: set → [file, [[start s, length s, gain dB], …takes]].\n')
        f.write(f'export const MARK = {MARK + .00025};\n')
        f.write('export const FILES = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in man.items()) + '};\n')
        f.write('export const SLICES = {\n' + ''.join(f"  {k}: {json.dumps(v, separators=(',', ':'))},\n" for k, v in sorted(slices.items())) + '};\n')
    print('total ogg %.2f MB, m4a %.2f MB, %d sets' % (sum(v['ogg'] for v in man.values()) / 1e6, sum(v['m4a'] for v in man.values()) / 1e6, len(slices)))


if __name__ == '__main__':
    main(sys.argv[1:])
