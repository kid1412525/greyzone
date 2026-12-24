"""public/audio/CREDITS.txt (every source, one line each; CC-BY listed first and apart) + src/audio-credits.js (the CC-BY names for the in-game credits)."""
import json
import os
import pickle
import re
from collections import defaultdict

OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')
SRC = os.environ.get('GZ_SRC', '/private/tmp/claude-501/s/760798487519/scratchpad/soundsrc')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
used = json.load(open(OUT + '/used.json'))
pack = json.load(open(OUT + '/pack.json'))
FS = pickle.load(open(os.path.dirname(OUT) + '/fsd.pkl', 'rb'))
sse = dict((l.split('\t')[0], l.rstrip('\n').split('\t')[1:]) for l in open(SRC + '/sse/sources.tsv')) if os.path.exists(SRC + '/sse/sources.tsv') else {}
oga = {}
for s in ('', '-3', '-4', '-8', '-9', '-10', '-11', '-12'):
    p = f'{SRC}/gh/opengameart-sound-effect{s}/README.md'
    if os.path.exists(p):
        for d, t, a, u in re.findall(r'<b><a href="([^"]+)">(.*?)</a></b><br><sub>by (.*?) · <a href="([^"]+)">source', open(p).read()):
            oga[(s, d)] = (t, a, u)
LAV = {'Micro Pack': ('Micro Pack (bug-bytes / lavender CC0 sound packs)', 'BB'), 'bb - ': ('bb sample packs', 'BB'), 'kenney_': ('Kenney', 'Kenney (www.kenney.nl)'), 'warfork': ('Warfork', 'Warfork team')}
by, zero = defaultdict(set), defaultdict(set)
for path, outs in used.items():
    outs = [o for o in outs if o and os.path.exists(f'{OUT}/{o}.wav')]          # only what is really in the game
    if not outs:
        continue
    rel = path[len(SRC) + 1:]
    f = os.path.basename(rel)
    if rel.startswith('fsd/'):
        i = f[:-4]
        if i not in FS:
            raise SystemExit('unknown licence: ' + rel)
        _, title, _, lic, who, _, _, url = FS[i]
        k = (title, who, f'https://freesound.org/s/{i}/', lic, url)
        (zero if lic == 'CC0' else by)[k] |= set(outs)
    elif rel.startswith('sse/'):
        item, name = sse[f]
        zero[(os.path.basename(name), 'Sunset Editorial / USC Cinema sound effects library (uploaded by Craig Smith)', 'https://archive.org/details/' + item, 'CC0', CC0)] |= set(outs)
    elif rel.startswith('ffsl/'):
        zero[(f, 'Still North Media: Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney', 'https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media', 'CC0', CC0)] |= set(outs)
    elif 'opengameart-sound-effect' in rel:
        m = re.match(r'gh/opengameart-sound-effect(-\d+)?/([^/]+)/', rel)
        t, a, u = oga[(m[1] or '', m[2])]
        zero[(t + ' — ' + f, a, u + ' (copy: https://github.com/zuujis-cc0/opengameart-sound-effect' + (m[1] or '') + ')', 'CC0', CC0)] |= set(outs)
    elif 'free-sfx-library' in rel:
        d = rel.split('lavender-cc0-sounds/')[1].split('/')[0]
        who = 'Kenney (www.kenney.nl)' if d.startswith('kenney') else 'rubberduck' if re.match(r'\d', d) else 'Lavender / BB CC0 packs' if d.startswith(('bb', 'Micro')) else d
        zero[(d + ' — ' + f, who, 'https://github.com/Robj1925/free-sfx-library', 'CC0', CC0)] |= set(outs)
    else:
        raise SystemExit('unknown source: ' + rel)


def lines(D):
    r = []
    for (t, w, u, l, lu), o in sorted(D.items(), key=lambda kv: (kv[0][1].lower(), kv[0][0].lower())):
        o = sorted({re.sub(r'_\d+$', '', x.split('/')[-1]) for x in o if x})
        r.append(f'- {t}\n    author: {w}\n    source: {u}\n    licence: {l}  {lu if l != "CC0" else CC0}\n    used in: {", ".join(o)[:400]}')
    return '\n'.join(r)


txt = f"""GREYZONE — sources of the recorded sounds (public/audio)

All files in this folder are mixes made for this game from the recordings below (cut, equalised, layered, levelled) plus
synthesized layers. Only CC0 / public domain and CC BY recordings were used. Nothing was taken from another game.
How they were built: tools/audio/*.py

================================================================================
1. CC BY — the author must be named (also shown in the game: 設定 → サウンド →「音の素材の作者」)
================================================================================
Changes were made to all of them (cut, equalised, mixed with other sounds).
Clips marked freesound.org come from the FSD50K dataset (E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra, https://zenodo.org/records/4060432, CC BY 4.0).

{lines(by)}

================================================================================
2. CC0 / public domain — no credit needed, listed with thanks
================================================================================
- The Free Firearm Sound Effects Library (gunshots, magazines, slides, bolts; 724 takes)
    author: Still North Media: Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney
    source: https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media
    licence: CC0  {CC0}
    used in: guns1, guns2, tails, hands
- VSCO 2: Community Edition (all instruments of the music)
    author: Versilian Studios LLC. / Sam Gossner, Ivy Audio / Simon Dalzell
    source: https://github.com/sgossner/VSCO-2-CE
    licence: CC0  {CC0}
    used in: mus_lobby, mus_explore, mus_combat, stings
{lines({k: v for k, v in zero.items() if 'Still North' not in k[1]})}
"""
open(ROOT + '/public/audio/CREDITS.txt', 'w').write(txt)
rows = sorted({(w, t, u, l) for (t, w, u, l, lu) in by}, key=lambda r: r[0].lower())
with open(ROOT + '/src/audio-credits.js', 'w') as f:
    f.write('// generated by tools/audio/credits.py: recordings under CC BY (the licence asks for the name to be shown in the game)\nexport const AUDIO_CC_BY = [\n')
    for w, t, u, l in rows:
        f.write('  ' + json.dumps([w, t, u, l], ensure_ascii=False) + ',\n')
    f.write('];\n')
print('CC BY', len(by), 'files by', len({k[1] for k in by}), 'authors; CC0', len(zero))
