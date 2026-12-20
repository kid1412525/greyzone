# GREYZONE weapon models — HD group "d": original designs.
#   smg_kb — PDW-R 個人防衛火器「紅蜂」 (red-tier 4.7x30mm bullpup PDW, item w_kb)
#
# Same pipeline / space / part contract as guns.py + guns_hd*.py (THREE.js gun space: x right, y up, barrel toward -z,
# origin at the grip). guns.py imports every guns_hd_*.py and overrides BUILD for the kinds in BUILD_HD:
#   Blender -b --factory-startup --python tools/blender/guns.py -- smg_kb
#
# smg_kb is a fictional design (no real-world maker, logo, roll-mark or text): a bullpup with a translucent 50-round
# magazine lying on top of the receiver, a bridge over the magazine front carrying the optic rail and a compact
# enclosed reflex sight, a short under-rail and a left side rail, graphite polymer shell with crimson anodised accents.
#
# Parts / empties read by src/weapons.js buildGunGLB:
#   body, stock (rear butt section, pivot = joint), pgrip, barrel, mdev, sight (built-in reflex), mag (pivot = the
#   magazine's front-bottom edge: the reload rocks the rear up), empties muzzle / sight_anchor / eject and the optional
#   anchors added for this gun: rail (top of the optic rail, mount z), lhand (support-hand axis), grip_anchor
#   (under-rail contact), tac_anchor (side device centre), mag_top (flag: magazine sits on top).
#   Weapon-specific attachments are extra nodes x_supp / x_stock / x_mag / x_tac. They are modelled offset by
#   X_OFF (so the bake's ambient occlusion never sees them overlapping the gun) with their pivot = their mount point
#   (+ X_OFF); weapons.js ignores their node position and puts them on the matching anchor when the part is fitted.
# Materials: 'gun' (baked atlas) + glass / dot + 'tmag' (translucent smoked magazine shell, replaced in weapons.js).
# The translucent / emissive pieces are kept out of the bake (they would black out the rounds inside the magazine).
import sys, os, math
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gunlib
from gunlib import Gun, qb, rrect, chamfer_rect, _xform_three, PAL, MATS, _n
from guns_hd import to_part, hcut, cutall, xcyl
from guns_hd_c import ssec, loft_secs, open_end, rail_c, capscrew, knurl, trigger_hd, tac_grip, butt_pad, proud, lathe_at

PI = math.pi
X_OFF = 0.36          # extra (attachment) nodes are modelled this far to the right of the gun

PAL.update({
    'k_graph':    ((0.026, 0.027, 0.030), 0.60, 0.00, (0.085, 0.085, 0.090), 0.48, 0.0, 0.45, 0.08, 'cast'),     # graphite polymer shell
    'k_graphd':   ((0.016, 0.016, 0.018), 0.62, 0.00, (0.060, 0.060, 0.064), 0.50, 0.0, 0.40, 0.08, 'cast'),     # darker graphite (frame / guard)
    'k_graphtex': ((0.022, 0.023, 0.025), 0.82, 0.00, (0.070, 0.070, 0.074), 0.62, 0.0, 0.30, 0.08, 'pyramid'),  # moulded grip texture
    'k_graphc':   ((0.040, 0.041, 0.044), 0.44, 0.45, (0.36, 0.36, 0.38), 0.30, 1.0, 0.65, 0.08, 'fine'),       # graphite cerakote on metal
    'k_anod':     ((0.030, 0.031, 0.034), 0.42, 0.60, (0.46, 0.46, 0.48), 0.30, 1.0, 0.70, 0.10, 'fine'),       # black hard-anodised alu
    'k_crimson':  ((0.300, 0.010, 0.018), 0.34, 0.70, (0.78, 0.72, 0.72), 0.22, 1.0, 0.65, 0.06, 'fine'),       # crimson anodised alu
    'k_crimsonp': ((0.260, 0.014, 0.020), 0.46, 0.00, (0.42, 0.08, 0.08), 0.42, 0.0, 0.35, 0.06, 'cast'),       # crimson polymer
    'k_nitride':  ((0.016, 0.016, 0.018), 0.34, 0.85, (0.44, 0.44, 0.46), 0.24, 1.0, 0.40, 0.10, 'fine'),
    'k_steel':    ((0.30, 0.30, 0.31), 0.30, 1.00, (0.58, 0.58, 0.59), 0.20, 1.0, 0.35, 0.08, 'fine'),           # bare machined steel
    'k_rubber':   ((0.020, 0.020, 0.021), 0.90, 0.00, (0.045, 0.045, 0.045), 0.80, 0.0, 0.20, 0.08, 'stipple'),
})


def _tmag():
    """Smoked translucent polymer for the magazine shell: special (not baked); weapons.js swaps in its own material."""
    import bpy
    if 'tmag' in MATS:
        return MATS['tmag']['mat']
    m = bpy.data.materials.new('tmag')
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, 'ShaderNodeOutputMaterial', (900, 0))
    bsdf = _n(nt, 'ShaderNodeBsdfPrincipled', (600, 0))
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    bsdf.inputs['Base Color'].default_value = (0.10, 0.025, 0.03, 1)
    bsdf.inputs['Roughness'].default_value = 0.2
    bsdf.inputs['Alpha'].default_value = 0.45
    MATS['tmag'] = {'mat': m, 'out': out, 'bsdf': bsdf, 'special': True}
    return m


class KGun(Gun):
    """Gun whose special-material pieces (glass / dot / tmag) stay out of the UV atlas and the bake, and are joined back
    into their part afterwards (otherwise the closed translucent shell would occlude the rounds inside it)."""
    def __init__(self, kind):
        super().__init__(kind)
        _tmag()

    def build(self, outdir, tex=1024, samples=8, quality=80):
        import bpy, time
        from mathutils import Matrix
        special = {n for n, i in MATS.items() if i.get('special')}
        held = {}
        for part, obs in self.parts.items():
            keep = []
            for ob in obs:
                names = {m.name for m in ob.data.materials if m}
                (held.setdefault(part, []) if names and names <= special else keep).append(ob)
            obs[:] = keep
        for lst in held.values():
            for ob in lst:
                self.col.objects.unlink(ob)
        parts = []
        for part, obs in self.parts.items():
            if not obs:
                continue
            for ob in obs:
                gunlib._bevel(ob)
            gunlib._join(obs)
            ob = obs[0]
            ob.name = part; ob.data.name = part
            pb = gunlib.t2b(*self.pivots.get(part, (0, 0, 0)))
            ob.data.transform(Matrix.Translation(-pb))
            ob.location = pb
            parts.append(ob)
        t0 = time.time()
        tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts)
        print(f'[{self.kind}] parts={[o.name for o in parts]} tris={tris}', flush=True)
        gunlib._uv_atlas(parts)
        gunlib._bake(parts, tex, samples, outdir, self.kind)
        print(f'[{self.kind}] bake {time.time() - t0:.1f}s', flush=True)
        byname = {o.name: o for o in parts}
        for part, lst in held.items():
            for ob in lst:
                self.col.objects.link(ob)
                gunlib._bevel(ob)
                tris += sum(len(p.vertices) - 2 for p in ob.data.polygons)
            tgt = byname.get(part)
            if tgt is None:                       # a part made only of special pieces
                gunlib._join(lst)
                tgt = lst[0]; tgt.name = part; tgt.data.name = part
                pb = gunlib.t2b(*self.pivots.get(part, (0, 0, 0)))
                tgt.data.transform(Matrix.Translation(-pb)); tgt.location = pb
                parts.append(tgt)
            else:
                gunlib._join([tgt] + lst)
        path = os.path.join(outdir, f'{self.kind}.glb')
        for o in bpy.data.objects:
            o.select_set(False)
        for o in parts + list(self.empties.values()):
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                                  export_draco_mesh_compression_enable=False, export_image_format='JPEG', export_jpeg_quality=quality,
                                  export_image_quality=quality, export_vertex_color='NONE', export_animations=False, export_extras=False,
                                  export_cameras=False, export_lights=False, export_tangents=False)
        print(f'[{self.kind}] wrote {path} {os.path.getsize(path) / 1024:.0f} KB tris={tris}', flush=True)
        return tris


def shift_part(G, part, dx):
    """Move every object of a part sideways (extras are modelled at their real place, then parked at X_OFF)."""
    for ob in G.parts.get(part, []):
        _xform_three(ob, loc=(dx, 0, 0))


def hexagon(r, cz, cy, rot=0.0):
    return [(cz + r * math.cos(rot + PI / 3 * i), cy + r * math.sin(rot + PI / 3 * i)) for i in range(6)]


def round_x(G, x_head, y, z, r, case, bullet, part, seg=10):
    """4.7x30 round lying across the magazine: head at +x, nose toward -x."""
    pc = [(0.0, 0.0), (r * 0.86, 0.0), (r, -0.0010), (r, -case * 0.82), (r * 0.80, -case * 0.90), (r * 0.80, -case), (0.0, -case)]
    pb = [(0.0, -case + 0.0004), (r * 0.80, -case + 0.0004), (r * 0.78, -case - bullet * 0.30), (r * 0.42, -case - bullet * 0.82), (r * 0.10, -case - bullet), (0.0, -case - bullet)]
    a = G.lathe(pc, 0, 0, seg, 'brassc', part, bev=0.0, name='case', sharp=40)
    b = G.lathe(pb, 0, 0, seg, 'copper', part, bev=0.0, name='bullet', sharp=40)
    for ob in (a, b):
        _xform_three(ob, rot=(0, PI / 2, 0), pivot=(0, 0, 0))
        _xform_three(ob, loc=(x_head, y, z))


def kb_magazine(G, part, z_rear, rounds):
    """Top-mounted magazine: opaque feed block under the sight bridge, smoked translucent body, rounds lying across it
    in two staggered layers, crimson follower, rear cap with grip ridges and a crimson release tab."""
    yb, yt, W = 0.0748, 0.0995, 0.0520
    yc = (yb + yt) / 2
    H = yt - yb
    feed = G.extrude(rrect(W, H, 0.0050, 3, 0, yc), -0.0905, -0.1040, 'k_graphd', part, bev=0.0006, name='feed')
    hcut(G, feed, G.cutter(G.box, 0.030, 0.004, 0.006, 0, yt, -0.1010))                                   # feed lips
    G.extrude(rrect(W - 0.0006, H - 0.0004, 0.0048, 3, 0, yc), -0.0900, z_rear - 0.002, 'tmag', part, bev=0.0008, name='shell')
    for sx in (-1, 1):                                                                                       # bottom rails (opaque)
        G.box(0.0040, 0.0034, z_rear + 0.088, sx * 0.0225, yb + 0.0017, (z_rear - 0.090) / 2 - 0.001, 'k_graphd', part, bev=0.0004)
    G.box(0.0040, 0.0016, z_rear + 0.086, 0, yt - 0.0009, (z_rear - 0.090) / 2, 'k_graphd', part, bev=0.0003)   # top spine
    cap = G.extrude(rrect(W + 0.0016, H + 0.0012, 0.0055, 3, 0, yc), z_rear - 0.002, z_rear + 0.018, 'k_graph', part, bev=0.0008, name='cap')
    hcut(G, cap, G.join_cutters([G.cutter(G.box, W + 0.01, 0.0016, 0.0016, 0, yt + 0.0006, z_rear + 0.003 + i * 0.0036) for i in range(4)]))
    G.prism([(z_rear + 0.006, yt + 0.0004), (z_rear + 0.016, yt + 0.0004), (z_rear + 0.0185, yt + 0.0034), (z_rear + 0.009, yt + 0.0040)], 0.016, 0, 'k_crimson', part, bev=0.0004, seg=1, name='tab')
    for sx in (-1, 1):
        G.box(0.0008, 0.010, 0.012, sx * (W / 2 + 0.0010), yc, z_rear + 0.009, 'k_graphtex', part, bev=0.0)
    n = rounds // 2
    pitch = 0.0090
    for i in range(n):
        round_x(G, 0.0190, yb + 0.0058, -0.0850 + i * pitch, 0.0028, 0.0255, 0.0125, part)
        round_x(G, 0.0190, yt - 0.0062, -0.0805 + i * pitch, 0.0028, 0.0255, 0.0125, part)
    zf = -0.0805 + (n - 1) * pitch + 0.0058
    G.box(0.044, 0.020, 0.0040, 0, yc, zf, 'k_crimsonp', part, bev=0.0006)                                 # follower
    return cap


def kb_stock(G, part, z_end, extended=False):
    """Rear butt section from the joint at z 0.200: lofted shell, magazine channel tail, honeycomb crimson insets,
    QD cup, rubber pad (the extended version adds a cheek riser, LOP spacers and a thick gel pad)."""
    if extended:
        secs = [(0.200, 0.0580, 0.0835, -0.0560, 3.3), (0.232, 0.0575, 0.0860, -0.0680, 3.2), (0.262, 0.0565, 0.0870, -0.0745, 3.0),
                (0.272, 0.0555, 0.0868, -0.0755, 3.0)]
    else:
        secs = [(0.200, 0.0580, 0.0835, -0.0560, 3.3), (0.232, 0.0570, 0.0845, -0.0660, 3.2), (0.258, 0.0550, 0.0845, -0.0710, 3.0),
                (0.262, 0.0540, 0.0840, -0.0720, 3.0)]
    sb = loft_secs(G, secs, 'k_graph', part, name='butt', n=28, p=3.2)
    cuts = [G.cutter(G.box, 0.0526, 0.04, 0.05, 0, 0.0745 + 0.02, 0.2005),                                   # magazine channel tail
            G.cutter(G.box, 0.03, 0.007, 0.010, 0, secs[-1][3] + 0.004, secs[-1][0] - 0.020)]                 # sling slot
    for sx in (-1, 1):
        cuts.append(G.cutter(G.cyl, 0.0052, 0.008, sx * secs[-1][1] / 2, 0.012, secs[-1][0] - 0.018, 'x', 14))   # QD cup
    cutall(G, sb, cuts)
    open_end(sb, 0.200)
    for sx in (-1, 1):
        xcyl(G, 0.0030, 0.003, sx * (secs[-1][1] / 2 - 0.0015), 0.012, secs[-1][0] - 0.018, 12, 'k_steel', part, 0.0)
        for cz, cy in ((0.226, 0.022), (0.2395, 0.0298), (0.2395, 0.0142)):                               # honeycomb insets
            proud(G, hexagon(0.0066, cz, cy, PI / 6), sx * (0.0286 if cz < 0.23 else 0.0282), t=0.0009, mat='k_crimson', part=part, bev=0.0002)
    z = secs[-1][0]
    top, bot = secs[-1][2], secs[-1][3]
    if extended:
        G.loftz([(0.230, rrect(0.026, 0.004, 0.0018, 3, 0, 0.0870)), (0.236, rrect(0.036, 0.012, 0.0050, 3, 0, 0.0905)),
                 (0.262, rrect(0.036, 0.012, 0.0050, 3, 0, 0.0915)), (0.268, rrect(0.028, 0.006, 0.0025, 3, 0, 0.0890))], 'k_graphtex', part, name='riser', sharp=50)['bev'] = 0.0010
        G.box(0.008, 0.004, 0.006, -0.0185, 0.0905, 0.249, 'k_crimson', part, bev=0.0006)                       # riser lock
        knurl(G, 0.0062, 0.006, 'x', -1, -0.0283, 0.040, 0.252, n=14, depth=0.0006, mat='k_crimson', part=part, cap=0.0007)
        for i, mat in enumerate(('k_crimson', 'k_graphd', 'k_crimson')):
            G.prism([(z + i * 0.0036, top - 0.001), (z + i * 0.0036 + 0.0034, top - 0.001), (z + i * 0.0036 + 0.0034, bot + 0.001), (z + i * 0.0036, bot + 0.001)],
                    secs[-1][1] - 0.002, 0, mat, part, bev=0.0005, seg=1, name='spacer')
        butt_pad(G, z + 0.0108, top - 0.0005, bot + 0.0005, secs[-1][1] - 0.002, t=0.022, mat='k_rubber', part=part, vents=6)
    else:
        butt_pad(G, z, top - 0.0005, bot + 0.0005, secs[-1][1] - 0.002, t=0.016, mat='k_rubber', part=part, spacer='k_crimson', vents=5)
    return sb


def smg_kb():
    """PDW-R 個人防衛火器「紅蜂」 (smg variant, red tier, 4.7x30mm): graphite polymer bullpup shell lofted from nose to butt,
    magazine channel on top with a translucent 50-rd magazine, sight bridge with the optic rail and an enclosed reflex
    sight, ambidextrous charging knobs, hand stop with a crimson insert, short under-rail and left side rail, textured
    support-hand panels, trigger guard + crimson trigger, tactical pistol grip with ambi selector, downward ejection port,
    crimson side stripes and honeycomb insets, two-chamber compensator."""
    G = KGun('smg_kb')
    K, KD, KT, KC, KA, R = 'k_graph', 'k_graphd', 'k_graphtex', 'k_graphc', 'k_anod', 'k_crimson'
    BY = 0.050
    SL = 0.139                      # built-in reflex sight line
    RT = 0.115                      # optic rail top
    # ---------------- main shell (nose -> stock joint at z 0.200)
    secs = [(-0.214, 0.034, 0.0690, 0.0335, 2.4), (-0.208, 0.042, 0.0760, 0.0270, 2.6), (-0.196, 0.046, 0.0790, 0.0230, 2.8),
            (-0.150, 0.046, 0.0800, 0.0220, 3.0), (-0.121, 0.046, 0.0805, 0.0210, 3.0), (-0.101, 0.054, 0.0825, 0.0150, 3.3),
            (-0.086, 0.058, 0.0830, 0.0110, 3.5), (0.030, 0.058, 0.0830, 0.0090, 3.6), (0.070, 0.058, 0.0830, 0.0020, 3.6),
            (0.120, 0.058, 0.0830, -0.0200, 3.5), (0.170, 0.058, 0.0830, -0.0420, 3.4), (0.200, 0.058, 0.0835, -0.0560, 3.3)]
    body = loft_secs(G, secs, K, 'body', name='shell', n=28, p=3.2)
    cuts = [G.cutter(G.box, 0.0526, 0.04, 0.3080, 0, 0.0745 + 0.02, 0.0500),                                     # magazine channel
            G.cutter(G.cyl, 0.0040, 0.03, 0, BY, -0.214, 'z', 16),                                               # bore
            G.cutter(G.box, 0.022, 0.012, 0.034, 0, -0.0156, 0.1100, rot=(0.414, 0, 0))]                         # ejection port (bottom)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.008, 0.0060, 0.060, sx * 0.0232, 0.0665, -0.1580))                        # charging slots
        cuts.append(G.cutter(G.box, 0.0024, 0.0030, 0.1500, sx * 0.0290, 0.0335, 0.0750))                       # parting groove
    cutall(G, body, cuts)
    open_end(body, 0.200, plug=0.002)
    G.box(0.0190, 0.0080, 0.0300, 0, -0.0130, 0.1100, 'k_steel', bev=0.0005, rot=(0.414, 0, 0))                    # bolt face in the port
    G.box(0.0100, 0.0030, 0.0070, 0.0045, -0.0110, 0.1040, KD, bev=0.0004, rot=(0.414, 0, 0))                      # ejector
    # channel floor ribs (visible behind the standard magazine)
    for sx in (-1, 1):
        G.box(0.0030, 0.0016, 0.052, sx * 0.0160, 0.0753, 0.1990, KD, bev=0.0003)
    G.box(0.0400, 0.0040, 0.0040, 0, 0.0765, 0.2240, KD, bev=0.0006)                                              # rear stop
    # ---------------- sight bridge + optic rail
    G.prism([(-0.1270, 0.0770), (-0.1600, 0.0770), (-0.1530, 0.1050), (-0.1270, 0.1050)], 0.0460, 0, K, bev=0.0020, seg=2, name='bridgef')
    for sx in (-1, 1):
        w = G.prism([(-0.0690, 0.0790), (-0.1290, 0.0790), (-0.1290, 0.1050), (-0.0620, 0.1050)], 0.0032, sx * 0.0278, K, bev=0.0008, name='wall')
        hcut(G, w, G.cutter(G.prism, [(-0.0840 + u, 0.0915 + v) for u, v in rrect(0.030, 0.0070, 0.0034, 3)], 0.01, sx * 0.0278, 'poly'))
        proud(G, [(-0.0700, 0.1010), (-0.1240, 0.1010), (-0.1240, 0.1030), (-0.0680, 0.1030)], sx * 0.0294, t=0.0008, mat=R)
    plate = G.extrude(chamfer_rect(0.0590, 0.0048, 0.0016, 0, 0.1036), -0.0400, -0.1560, K, bev=0.0008, name='plate')
    rail_c(G, 0, RT, -0.0440, -0.1520, w=0.0212, mat=KA)
    for sx in (-1, 1):
        capscrew(G, 0.0019, 'x', sx, sx * 0.0295, 0.1036, -0.0500)
        capscrew(G, 0.0019, 'x', sx, sx * 0.0230, 0.0910, -0.1440)
    # ---------------- charging knobs (ambi), nose ring, side + under rails
    for sx in (-1, 1):
        G.box(0.0050, 0.0040, 0.0080, sx * 0.0230, 0.0665, -0.1335, KA, bev=0.0006)
        lathe_at(G, [(0.0, 0.0), (0.0048, 0.0), (0.0052, 0.0020), (0.0052, 0.0070), (0.0044, 0.0090), (0.0, 0.0090)], 'x', sx, sx * 0.0250, 0.0665, -0.1335, seg=16, mat=KA, name='knob')
        lathe_at(G, [(0.0, 0.0), (0.0040, 0.0), (0.0040, 0.0012), (0.0, 0.0012)], 'x', sx, sx * 0.0341, 0.0665, -0.1335, seg=16, mat=R, name='knobcap')
    G.lathe([(0.0052, -0.2110), (0.0118, -0.2110), (0.0122, -0.2135), (0.0118, -0.2170), (0.0052, -0.2170)], 0, BY, 28, KA, bev=0.0004, name='nosering', closed=True)
    rail_c(G, -0.0228, 0.0485, -0.1640, -0.2060, w=0.0180, side='L', mat=KA)
    rail_c(G, 0, 0.0230, -0.1520, -0.2050, w=0.0200, side='B', mat=KA)
    xcyl(G, 0.0050, 0.004, 0.0226, 0.0460, -0.2000, 14, KA, 'body', 0.0004)                                      # front QD cup (right)
    for sx in (-1, 1):                                                                                           # support-hand texture
        proud(G, [(-0.1230, 0.0370), (-0.1550, 0.0370), (-0.1585, 0.0450), (-0.1550, 0.0530), (-0.1230, 0.0530), (-0.1200, 0.0450)], sx * 0.0228, t=0.0008, mat=KT)
    # ---------------- hand stop (crimson insert), trigger guard, trigger, grip
    stop = [(-0.0790, 0.0150), (-0.0820, 0.0000), (-0.0900, -0.0140), (-0.0970, -0.0190), (-0.1040, -0.0170), (-0.1070, -0.0080), (-0.1060, 0.0160), (-0.1000, 0.0200), (-0.0840, 0.0200)]
    G.prism(stop, 0.0380, 0, KD, bev=0.0030, seg=2, name='stop')
    G.prism([(-0.1062, 0.0140), (-0.1076, -0.0060), (-0.1048, -0.0168), (-0.1024, -0.0160), (-0.1052, -0.0060), (-0.1044, 0.0140)], 0.0390, 0, R, bev=0.0004, seg=1, name='stopins')
    trigger_hd(G, -0.0720, 0.0100, 0.0110, depth=0.0260, mat=KD, trig_mat=R, w=0.0120, trig_z=-0.0380)
    tac_grip(G, (0.012, 0.030), 0.22, mat=K, tex=KT, part='pgrip')
    for sx in (-1, 1):                                                                                           # ambi selector
        xcyl(G, 0.0056, 0.0022, sx * 0.0296, 0.0270, 0.0200, 18, KA, 'body', 0.0004)
        G.box(0.0026, 0.0050, 0.0190, sx * 0.0310, 0.0270, 0.0140, KA, bev=0.0008, chamfer=0.0012)
        G.box(0.0028, 0.0030, 0.0040, sx * 0.0312, 0.0270, 0.0060, R, bev=0.0004)
        xcyl(G, 0.0042, 0.0026, sx * 0.0298, 0.0580, 0.0460, 14, R, 'body', 0.0004)                              # bolt release
        for z, y in ((0.0600, 0.0220), (0.1500, 0.0150), (-0.0400, 0.0300)):
            capscrew(G, 0.0021, 'x', sx, sx * 0.0291, y, z)
        proud(G, [(-0.0600, 0.0500), (0.1000, 0.0500), (0.1060, 0.0535), (0.1000, 0.0570), (-0.0600, 0.0570), (-0.0660, 0.0535)], sx * 0.0289, t=0.0009, mat=R)   # crimson stripe
        proud(G, hexagon(0.0060, 0.1280, 0.0460, PI / 6), sx * 0.0289, t=0.0009, mat=R)
    # ---------------- barrel + two-chamber compensator
    to_part(G, G.lathe([(0.0, -0.2000), (0.0078, -0.2000), (0.0078, -0.2290), (0.0068, -0.2300), (0.0068, -0.2400), (0.0, -0.2400)], 0, BY, 24, 'k_nitride', bev=0.0003, name='barrel'),
            'barrel', (0, BY, -0.2140))
    comp = G.lathe([(0.0, -0.2370), (0.0090, -0.2370), (0.0098, -0.2385), (0.0098, -0.2620), (0.0090, -0.2660), (0.0, -0.2660)], 0, BY, 28, 'k_nitride', bev=0.0004, name='comp')
    ports = [G.cutter(G.cyl, 0.0040, 0.03, 0, BY, -0.2655, 'z', 14)]
    for z in (-0.2455, -0.2550):
        ports.append(G.cutter(G.box, 0.030, 0.0050, 0.0050, 0, BY, z))
        ports.append(G.cutter(G.box, 0.0060, 0.03, 0.0050, 0, BY + 0.012, z))
    cutall(G, comp, ports)
    to_part(G, comp, 'mdev', (0, BY, -0.2370))
    to_part(G, G.lathe([(0.0080, -0.2372), (0.0101, -0.2372), (0.0101, -0.2410), (0.0080, -0.2410)], 0, BY, 28, R, bev=0.0002, name='compring', closed=True), 'mdev')
    # ---------------- built-in enclosed reflex sight (hidden when an optic is fitted)
    zc = -0.0940
    G.box(0.0260, 0.0062, 0.0340, 0, RT + 0.0031, zc, KA, 'sight', bev=0.0006, chamfer=0.0010)
    xcyl(G, 0.0026, 0.032, 0, RT - 0.0035, zc - 0.006, 12, 'k_steel', 'sight', 0.0)
    hood = G.extrude(rrect(0.0330, 0.0370, 0.0060, 3, 0, SL + 0.0010), zc + 0.0140, zc - 0.0150, KA, 'sight', bev=0.0008, name='hood',
                     scale1=(1.06, 1.05, 0, SL + 0.0010))
    hcut(G, hood, G.cutter(G.extrude, rrect(0.0252, 0.0252, 0.0040, 3, 0, SL), zc + 0.02, zc - 0.02, KA))
    bez = G.extrude(rrect(0.0356, 0.0392, 0.0064, 3, 0, SL + 0.0010), zc - 0.0150, zc - 0.0172, R, 'sight', bev=0.0004, name='bezel')
    hcut(G, bez, G.cutter(G.extrude, rrect(0.0256, 0.0256, 0.0042, 3, 0, SL), zc, zc - 0.03, R))
    G.box(0.0120, 0.0050, 0.0080, 0, SL - 0.0145, zc + 0.0080, KD, 'sight', bev=0.0005)                          # emitter housing
    for i in range(2):
        xcyl(G, 0.0021, 0.0016, 0.0172, SL + 0.004 - i * 0.0062, zc + 0.002, 12, R if i == 0 else KD, 'sight', 0.0002)
    G.box(0.0252, 0.0252, 0.0008, 0, SL, zc - 0.0110, 'glass', 'sight', bev=0.0)
    G.cyl(0.00075, 0.0004, 0, SL, zc - 0.0122, 'z', 12, 'dot', 'sight', bev=0.0)
    # ---------------- stock (rear butt section)
    kb_stock(G, 'stock', 0.262)
    G.pivot('stock', 0, 0.040, 0.200)
    # ---------------- magazine (50 rd) — pivot = front-bottom edge
    kb_magazine(G, 'mag', 0.1460, 50)
    G.pivot('mag', 0, 0.0748, -0.1000)
    # ================= weapon-specific attachments (extras, parked at X_OFF)
    # x_supp — 4.7mm suppressor: QD sleeve over the compensator, graphite cerakote tube with flutes, crimson band, vented cap
    zm = -0.2660
    G.lathe([(0.0, -0.2400), (0.0128, -0.2400), (0.0136, -0.2420), (0.0136, -0.2700), (0.0, -0.2700)], 0, BY, 32, KA, 'x_supp', bev=0.0005, name='sleeve')
    for i in range(5):
        G.lathe([(0.0136, -0.2445 - i * 0.0048), (0.0141, -0.2455 - i * 0.0048), (0.0141, -0.2470 - i * 0.0048), (0.0136, -0.2480 - i * 0.0048)], 0, BY, 32, KA, 'x_supp', bev=0.0, name='rib', closed=True)
    tubeo = G.lathe([(0.0, -0.2680), (0.0170, -0.2680), (0.0186, -0.2710), (0.0186, -0.3960), (0.0172, -0.3990), (0.0, -0.3990)], 0, BY, 40, KC, 'x_supp', bev=0.0005, name='supp')
    fl = []
    for i in range(6):
        c = G.cutter(G.box, 0.0050, 0.0030, 0.090, 0, 0.0186, -0.3360)
        _xform_three(c, rot=(0, 0, i * PI / 3 + PI / 6), pivot=(0, 0, 0)); _xform_three(c, loc=(0, BY, 0))
        fl.append(c)
    hcut(G, tubeo, G.join_cutters(fl))
    G.lathe([(0.0186, -0.2780), (0.0190, -0.2785), (0.0190, -0.2865), (0.0186, -0.2870)], 0, BY, 40, R, 'x_supp', bev=0.0, name='band', closed=True)
    cap = G.lathe([(0.0, -0.3985), (0.0176, -0.3985), (0.0176, -0.4050), (0.0150, -0.4100), (0.0, -0.4100)], 0, BY, 32, R, 'x_supp', bev=0.0004, name='suppcap')
    vents = [G.cutter(G.cyl, 0.0042, 0.03, 0, BY, -0.4100, 'z', 16)]
    for i in range(6):
        a = i * PI / 3
        vents.append(G.cutter(G.cyl, 0.0016, 0.012, 0.0108 * math.cos(a), BY + 0.0108 * math.sin(a), -0.4100, 'z', 10))
    cutall(G, cap, vents)
    shift_part(G, 'x_supp', X_OFF)
    G.pivot('x_supp', X_OFF, BY, zm)
    # x_stock — extended butt with cheek riser, LOP spacers, thick gel pad
    kb_stock(G, 'x_stock', 0.272, extended=True)
    shift_part(G, 'x_stock', X_OFF)
    G.pivot('x_stock', X_OFF, 0.040, 0.200)
    # x_mag — 60-round magazine (fills the rear of the channel)
    kb_magazine(G, 'x_mag', 0.1920, 60)
    G.box(0.0540, 0.0012, 0.0030, 0, 0.0868, 0.2010, R, 'x_mag', bev=0.0)
    G.box(0.0540, 0.0012, 0.0030, 0, 0.0868, 0.2060, R, 'x_mag', bev=0.0)
    shift_part(G, 'x_mag', X_OFF)
    G.pivot('x_mag', X_OFF, 0.0748, -0.1000)
    # x_tac — laser / light module on the left side rail (origin = module centre)
    tx, ty, tz = -0.0420, 0.0485, -0.1900
    G.box(0.0050, 0.0150, 0.0300, -0.0345, ty, tz + 0.006, KA, 'x_tac', bev=0.0005)                                # rail clamp
    xcyl(G, 0.0022, 0.004, -0.0330, ty, tz + 0.006, 10, 'k_steel', 'x_tac', 0.0)
    G.extrude(rrect(0.0200, 0.0270, 0.0050, 3, tx, ty), tz + 0.0250, tz - 0.0250, KC, 'x_tac', bev=0.0008, name='tac')
    G.lathe([(0.0, tz - 0.0250), (0.0090, tz - 0.0250), (0.0094, tz - 0.0265), (0.0094, tz - 0.0300), (0.0, tz - 0.0300)], tx, ty + 0.0040, 24, KA, 'x_tac', bev=0.0003, name='bezel')
    G.lathe([(0.0, tz - 0.0290), (0.0072, tz - 0.0290), (0.0030, tz - 0.0265), (0.0, tz - 0.0265)], tx, ty + 0.0040, 20, 'k_steel', 'x_tac', bev=0.0, name='refl')
    G.cyl(0.0074, 0.0006, tx, ty + 0.0040, tz - 0.0302, 'z', 24, 'glass', 'x_tac', bev=0.0)
    G.lathe([(0.0, tz - 0.0250), (0.0040, tz - 0.0250), (0.0040, tz - 0.0285), (0.0, tz - 0.0285)], tx, ty - 0.0085, 16, R, 'x_tac', bev=0.0002, name='lasring')
    G.cyl(0.0019, 0.0006, tx, ty - 0.0085, tz - 0.0288, 'z', 12, 'dot', 'x_tac', bev=0.0)
    G.box(0.0110, 0.0060, 0.0100, tx, ty + 0.0150, tz + 0.0150, R, 'x_tac', bev=0.0008)                           # pressure switch
    shift_part(G, 'x_tac', X_OFF)
    G.pivot('x_tac', X_OFF + tx, ty, tz)
    # ---------------- anchors
    G.empty('muzzle', 0, BY, zm)
    G.empty('sight_anchor', 0, SL, zc)
    G.empty('eject', 0, -0.0200, 0.1100)
    G.empty('rail', 0, RT, -0.0960)
    G.empty('lhand', 0, 0.0120, -0.1680)        # support hand wraps the front-bottom (under-rail, ahead of the hand stop)
    G.empty('eye', 0, SL, 0.3200)               # ADS eye point: further back than the 0.24 default so the top magazine doesn't fill the view
    G.empty('grip_anchor', 0, 0.0140, -0.1790)
    G.empty('tac_anchor', tx, ty, tz)
    G.empty('mag_top', 0, 0.0995, 0.0250)
    return G


BUILD_HD = {'smg_kb': smg_kb}
HD_TEX = {'smg_kb': 2048}
HD_JPEG = {'smg_kb': 72}
