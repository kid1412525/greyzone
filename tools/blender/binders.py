"""Ring binders on a shelf: one table for the artwork (decals.py, needs Pillow) and for the boxes (props_dress.py, runs in Blender)."""
import random


def spines(seed):
    """[(x0, width, height, colour, lean)] in metres; lean = the binder has fallen against its neighbour."""
    R = random.Random(seed); out = []; x = 0.004; P = ((30, 32, 36), (34, 48, 74), (92, 30, 28), (44, 66, 54), (106, 108, 106), (30, 32, 36), (34, 48, 74), (128, 116, 88))
    while x < 0.80:
        if R.random() < 0.14: x += R.uniform(0.05, 0.16); continue
        n = R.randrange(1, 5); c = P[R.randrange(len(P))]; w = R.choice((0.045, 0.062, 0.062, 0.080))
        for i in range(n):
            if x + w > 0.855: break
            out.append((round(x, 4), w, R.choice((0.305, 0.312, 0.318)), c, 0.0)); x += w + 0.0015
    return out
