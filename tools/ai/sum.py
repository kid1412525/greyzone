# tools/ai/sum.py A.json [B.json …]   observe.mjs の記録を1本ずつ合計し、並べる
import json, sys
from collections import Counter
def load(p):
    R = [r for r in json.load(open(p)) if r.get('t', 0) > 30]
    S = Counter(); F = Counter(); BL = Counter(); ST = Counter(); W = Counter(); TR = Counter(); SS = Counter()
    for r in R:
        for k, v in r['shots'].items():
            for m, n in v.items(): S[m] += n; S[('boss ' if k.startswith('boss') else '') + m] += n if k.startswith('boss') else 0
        for k, v in r['still'].items(): S['still_n'] += v['n']; S['still_t'] += v['t']; S['still_max'] = max(S['still_max'], v['max']); SS[k] += v['t']
        F.update(r['failBy']); BL.update(r['blockBy']); ST.update(r['stuck']); W.update(r['byWho']); TR.update(r['trans'])
        for k in ('hitP', 'hitN', 'overlap', 'pathMs', 'ms', 'blindCrouch', 'stare', 'yawFlip', 't', 'alive', 'kills'): S[k] += r.get(k, 0)
        S['fail'] += r['nopath'].get('fail', 0); S['ok'] += r['nopath'].get('ok', 0); S['err'] += len(r['errors']) + len(r['perr']); S['hide'] += r['hide']['n']; S['hideseen'] += r['hide']['seen']
        S['fight'] += r['state'].get('combat', 0) + r['state'].get('cover', 0)
    S['stuck'] = sum(ST.values()); return len(R), S, F, BL, ST, W, TR, SS
D = [load(p) for p in sys.argv[1:]]
n = lambda d, k: d[1][k]
rows = [('出撃', lambda d: d[0]), ('秒', lambda d: n(d,'t')), ('敵の発砲', lambda d: n(d,'n')), ('手前3m以内の壁に当たる', lambda d: n(d,'near')), ('道のり6割以内の壁に当たる', lambda d: n(d,'mid')), ('射線に味方', lambda d: n(d,'mate')), ('見えていない発砲', lambda d: n(d,'blind')), ('地面・床へ', lambda d: n(d,'ground')),
 ('経路探索 成功', lambda d: n(d,'ok')), ('経路探索 失敗', lambda d: n(d,'fail')), ('経路探索 ms', lambda d: n(d,'pathMs')), ('更新 ms', lambda d: n(d,'ms')), ('足踏み(2秒)回', lambda d: n(d,'stuck')), ('棒立ち4秒以上 回', lambda d: n(d,'still_n')), ('棒立ち 秒', lambda d: n(d,'still_t')), ('棒立ち 最長', lambda d: n(d,'still_max')),
 ('見失ったまましゃがみ 秒', lambda d: n(d,'blindCrouch')), ('横を見たまま歩く 秒', lambda d: n(d,'stare')), ('体が重なる 秒', lambda d: n(d,'overlap')), ('交戦・遮蔽 秒', lambda d: n(d,'fight')), ('自分への命中 発', lambda d: n(d,'hitN')), ('自分への被ダメージ', lambda d: n(d,'hitP')), ('撃破', lambda d: n(d,'kills')), ('エラー', lambda d: n(d,'err'))]
for t, f in rows: print(t.ljust(22, '　'), *[f'{f(d):>10.0f}' for d in D])
for i, t in ((2, '探索'), (3, '壁'), (4, '足踏み'), (7, '棒立ち秒'), (5, '命中元')):
    print('--', t)
    for d in D: print('   ', [(k, round(v)) for k, v in d[i].most_common(12)])
