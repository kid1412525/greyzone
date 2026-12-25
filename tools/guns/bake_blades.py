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
        for p in g.p:
            if fn == 'machete' and p.name.startswith('cup'): c = (p.bb[0] + p.bb[1]) / 2; s = 1 if c[0] > 0 else -1; p.solid = blades.cyl('x', (c[1], c[2]), 6.0, s * .4, s * 15.0, .5); p.o.update(me=.4, ro=.5)      # build() leaves out what is under 14 mm, and the bored holes would stay open: a plain head on a long pin
        for p in g.p: p.o.setdefault('ltol', .22 if p.mat == 'lamp' else .16 if p.name in ('blade', 'forging') else .35)      # thin edges and lines of light break up first
        for p in g.p:
            if max(p.bb[1] - p.bb[0]) < 16: p.dens *= 2.4      # studs and rings: smaller than a texel they come out black
            if p.mat == 'lamp' and p.part != 'edge': p.solid = p.solid.grow(.22)      # drawn small, the walls of a channel close over its light
        X.build_lo(g, f'out/{nm}_lo.glb', 512, 2, light=True, nq=('webp', 84), cq=84, oq=80)
