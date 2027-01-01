"""ダイヤモンド「紅涙」と金・赤の品の取得音（src/ui/rare-sfx.js が鳴らす）。CC0 の録音だけ（切る・重ねる・音程を変える）。合成音は足さない。

    GZ_SRC=folder python tools/audio/dia.py     # folder は real.py fetch と同じ形（<id>.mp3, vsco/<name>.wav, meta.json）

public/audio/rare_*.{ogg,m4a} を書き、CREDITS.txt の末尾に 4 章を足す。real.py build / credits.py を回した後はもう一度実行する。
"""
import json
import os
import re
import subprocess
import imageio_ffmpeg
import real
from real import PUB, REF, SRC, USED, layer, note, done
from dsp import SR, amp, db, loud, np

FF = os.environ.get('FFMPEG', imageio_ffmpeg.get_ffmpeg_exe())
R = {
    # 探索完了: a singing bowl, two high glass-like notes, a triangle far behind
    'rare_dia_found': lambda: done(layer((note(411481, d=2.4), 0, -5), (note('glock_C5', d=1.2, semi=7), .10, -8), (note('glock_C5', d=1.6, semi=12), .24, -9),
                                         (note(449946, d=1.6), .38, -10), (note('tri', d=1.4), .24, -17)), 2.4, fout=.9, hpf=120, top=8000),
    # 持ち帰り成功: the harp climbs, the bowl and a chime stay
    'rare_dia_home': lambda: done(layer((note('harp_C3', d=2.6), 0, -6), (note('harp_G3', d=2.4), .12, -6), (note('harp_C5', d=2.2), .26, -5), (note('harp_E5', d=2.0), .40, -5),
                                        (note('harp_G5', d=1.9), .54, -5), (note(411481, d=2.6), .54, -7), (note(449946, d=1.8), .80, -10)), 3.0, fout=1.0, hpf=60, top=8000),
    # 金の品を手にした: one soft chime
    'rare_take4': lambda: done(layer((note(449947, d=.7), 0, -6), (note('harp_C5', d=.7), 0, -7)), .7, fout=.35, hpf=250, top=6500),
    # 赤の品を手にした: the chime, then a fourth higher
    'rare_take5': lambda: done(layer((note(449947, d=.6), 0, -7), (note(449947, d=.8, semi=5), .11, -7), (note('harp_G3', d=.9), 0, -5)), .95, fout=.4, hpf=150, top=7000),
}


def main():
    for name, fn in R.items():
        real._cur[0] = name
        x = fn()
        x = x * amp(min(REF - loud(x), -1.0 - float(db(np.abs(x).max()))))
        raw = np.asarray(x, np.float32).tobytes()
        q = [FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1']
        subprocess.run(q + ['-c:a', 'libopus', '-b:a', '64k', f'{PUB}/{name}.ogg'], input=raw, check=True)
        subprocess.run(q + ['-c:a', 'aac_at', '-b:a', '96k', '-movflags', '+faststart', f'{PUB}/{name}.m4a'], input=raw, check=True)
        print(name, f'{len(x) / SR:.2f}s', 'peak', round(float(db(np.abs(x).max())), 1), 'loud', round(float(loud(x)), 1))
    credits()


def credits():
    meta = json.load(open(SRC + '/meta.json'))
    mark = '\n' + '=' * 80 + '\n4. Rare finds (tools/audio/dia.py): rare_*\n' + '=' * 80 + '\n'
    out = []
    for k in sorted((k for k in USED if isinstance(k, int)), key=lambda k: meta[str(k)]['who'].lower()):
        m = meta[str(k)]
        assert all('zero' in x for x in m['lic']), (k, m['lic'])
        title = re.sub(r' by %s$' % re.escape(m['who']), '', m['title'])
        out.append(f"- {title}\n    author: {m['who']}\n    source: https://freesound.org/s/{k}/\n    licence: CC0  https://creativecommons.org/publicdomain/zero/1.0/\n    used in: {', '.join(sorted(USED[k]))}")
    v = sorted(set().union(*(USED[k] for k in USED if not isinstance(k, int))))
    out.append('- VSCO 2: Community Edition (glockenspiel, harp, triangle)\n    author: Versilian Studios LLC. / Sam Gossner\n'
               f"    source: https://github.com/sgossner/VSCO-2-CE\n    licence: CC0  https://creativecommons.org/publicdomain/zero/1.0/\n    used in: {', '.join(v)}")
    p = PUB + '/CREDITS.txt'
    s = open(p).read().split(mark)[0].rstrip('\n') + '\n'
    open(p, 'w').write(s + mark + '\n'.join(out) + '\n')


if __name__ == '__main__':
    if not SRC:
        raise SystemExit('set GZ_SRC')
    main()
