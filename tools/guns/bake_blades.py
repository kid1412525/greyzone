"""python bake.py name[:out] …  [full] [light] : both files of close-combat weapons into out/ (export.py of the guns; the light one with finer shapes and a smaller relief picture)"""
import sys, os; sys.path.insert(0, os.environ.get('GUNS', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gunwt/tools/guns')))
import inspect, export as X, blades
lo = inspect.getsource(X.build); assert "if mt == 'gun' and not light" in lo; exec(compile(lo.replace("if mt == 'gun' and not light", "if mt == 'gun'").replace('def build(', 'def build_lo('), 'build_lo', 'exec'), X.__dict__)      # the light ones keep the note of what each corner is made of: a skin must leave the grip alone in the icons too
a = sys.argv[1:]; how = [q for q in a if q in ('full', 'light')] or ['full', 'light']
for q in a:
    if q in ('full', 'light'): continue
    fn, _, nm = q.partition(':'); nm = nm or fn; g = getattr(blades, fn)()
    if 'full' in how: X.build(g, f'out/{nm}.glb', 2048, 2)
    if 'light' in how:
        g = getattr(blades, fn)()
        for p in g.p: p.o.setdefault('ltol', .35)
        X.build_lo(g, f'out/{nm}_lo.glb', 512, 2, light=True, nq=('webp', 84), cq=84, oq=80)
