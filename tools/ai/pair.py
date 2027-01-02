# tools/ai/pair.py 前.json 後.json …  arena.mjs の同じ場面どうしの差（平均と標準誤差）
import json, statistics as st, sys
P = sys.argv[1:]; D = {0: [], 1: []}; BS = {0: [], 1: []}
for p, q in zip(P[::2], P[1::2]):
    a = {r['map']: r for r in json.load(open(p)) if 'A' in r}; b = {r['map']: r for r in json.load(open(q)) if 'A' in r}
    def live(r): return max([j for k in 'AB' for j, x in enumerate(r[k]) if x[2]] + [-1]) + 1      # 後ろがずっと発砲0なら、出撃が途中で終わっている: そこから先は比べない
    for m in a:
        if m in b: c = min(live(a[m]), live(b[m])); [r.__setitem__(k, r[k][:c]) for r in (a[m], b[m]) for k in 'AB']
    for i, n in ((0, '命中'), (1, 'ダメージ')):
        for m in a:
            if m not in b: continue
            for k in 'AB':
                d = [y[i] - x[i] for x, y in zip(a[m][k], b[m][k])]; D[i] += d; BS[i] += [x[i] for x in a[m][k]]; print(m, k, n, sum(x[i] for x in a[m][k]), '→', sum(y[i] for y in b[m][k]))
for i, n in ((0, '命中'), (1, 'ダメージ')): m = st.mean(BS[i]); print(f'{n}: 場面{len(D[i])} 差 {100 * st.mean(D[i]) / m:+.1f}% ± {100 * st.stdev(D[i]) / len(D[i]) ** .5 / m:.1f}%(標準誤差)')
