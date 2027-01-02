# tools/ai/match.py A.json B.json …  同じ(地図,難度,種)の出撃だけを残して A.m.json … に書く
import json, sys
L = [json.load(open(p)) for p in sys.argv[1:]]; K = set.intersection(*[{(r['map'], r['tier'], r['seed']) for r in l} for l in L])
for p, l in zip(sys.argv[1:], L): json.dump([r for r in l if (r['map'], r['tier'], r['seed']) in K], open(p[:-5] + '.m.json', 'w'))
