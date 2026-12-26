"""上着 (searchable work jackets) hanging on the wall -> public/models/props/coat.glb: jacket_w (work jacket), jacket_w_sp (crew jacket of the space base).
    blender -b --factory-startup --python tools/blender/props_coat.py -- [preview] [name…|all]
The sewing pattern of props_loot.jacket() over a clothes hanger, cloth simulation: body = zipped up, open = one front turned back after a search
(same vertices, src/loot.js blends the two). hook = plate, peg and hanger. Origin: the wall behind the peg, +z = into the room."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib, props_loot as PL; importlib.reload(proplib); importlib.reload(PL)
from proplib import *
import props_loot_space as PS

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('coat', size=1024)


def hook():
    P = K.last; P.views = ((0.5, 0.1),); steel = mat('ct_steel', None, base=(0.30, 0.30, 0.30), metal=0.9, rough=0.42, wear=0.3, grime=0.35); wood = mat('ct_wood', None, base=(0.30, 0.17, 0.075), rough=0.5, grime=0.3, wear=0.25, wearc=(0.45, 0.30, 0.17), wearm=0)
    P.box(-0.026, -0.055, 0.0, 0.026, 0.045, 0.004, steel, bev=0.002, part='hook'); P.tube([(0, -0.030, 0.004), (0, -0.034, 0.045), (0, -0.022, 0.088), (0, 0.006, 0.100)], 0.0055, steel, seg=10, bend=0.02, part='hook')
    y = -0.022; z = PL.HZ                                                              # hook of the hanger over the peg, then down its neck to the bar
    P.tube([(0.026, y - 0.020, z), (0.024, y + 0.006, z), (0.004, y + 0.016, z), (-0.018, y + 0.006, z), (-0.018, y - 0.026, z), (0, y - 0.050, z), (0, -PL.HY + 0.012, z)], 0.0026, steel, seg=8, bend=0.012, part='hook')
    for s in (-1, 1): P.tube([(0, -PL.HY - 0.002, z), (s * 0.075, -PL.HY - 0.010, z), (s * 0.180, -PL.HY - 0.040, z)], 0.0080, wood, seg=10, bend=0.03, part='hook')


# khaki, a good deal lighter than the coat that lay on the floors: it has to be seen on a dark wall (2026-12-26)
KHAKI = dict(base=(0.262, 0.205, 0.108), keep=0.5, rough=0.88, nstr=0.7, noisec=0.16, grime=0.42, aod=0.05, bump=0.0012, bumpsc=42, over=dict(img=decal('jacket_c'), h=decal('jacket_h'), su=3.0, sv=0.8, d=0.0035))
def jacket_w(): PL.jacket(K, 'jacket_w', fabk=KHAKI, hang=True); hook()
def jacket_w_sp(): PL.jacket(K, 'jacket_w_sp', *PS.CREW, hang=True); hook()


if __name__ == '__main__': K.run({'jacket_w': jacket_w, 'jacket_w_sp': jacket_w_sp}, ARGS)
