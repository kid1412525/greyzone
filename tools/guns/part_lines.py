"""part_lines.py TREE — 前の握り 3 つ（vgrip_vstab, vgrip_balance, stubby_hip）、拳銃の弾倉の延長底（mods/mag9p）、散弾の延長管（mods/tube）をゲームにつなぐ。
attach-extra.js の 3 か所、real-attachments.js の 1 行、weapons.js の 2 か所、tools/grip-fit-page.js の 1 か所。入っていれば何もしない。mag_lines.py の前でも後でもよい
延長管: 銃の tube_end の節に付ける。節がない銃（水平二連、箱形弾倉）と、管がもう銃口の近くまである銃（M1014）には何も出さない。延長底: 拳銃の弾倉の底の板に、傾きと幅を合わせて付ける。ファイルが届くまでは、これまでどおり"""
import os, sys
def ed(p, L):
    s = open(p, encoding='utf-8').read(); t = s
    for have, a, b in L:
        if have in t: continue
        assert t.count(a) == 1, (t.count(a), a[:110]); t = t.replace(a, b)
    if t != s: open(p + '.new', 'w', encoding='utf-8').write(t); os.replace(p + '.new', p); print('直した', p)
R = sys.argv[1] + '/src/'
ed(R + 'attach-extra.js', [
    ("variant: 'vstab'", "recoilV: 0.78, ergo: -1, model: 'vgrip', variant: 'basic'", "recoilV: 0.78, ergo: -1, model: 'vgrip', variant: 'vstab'"),
    ("variant: 'balance'", "ergo: -3, model: 'vgrip', variant: 'heavy'", "ergo: -3, model: 'vgrip', variant: 'balance'"),
    ("model: 'stubby', variant: 'hip'", "balance: 3, model: 'stubby', w: 1", "balance: 3, model: 'stubby', variant: 'hip', w: 1")])
ed(R + 'real-attachments.js', [("model: 'mag9p'", "  md_mag9p: { name:", "  md_mag9p: { model: 'mag9p', name:")])
ed(R + 'weapons.js', [
    ('function magFoot(', "const DRUM_MAT = {};", """/** A longer foot (mods/mag9p.glb: origin = its upper face) under the magazine a pistol already has; false = nothing to measure. */
function magFoot(G, foot) {
  if (!foot || !G.mag.children.length) return false;
  G.mag.updateWorldMatrix(true, true);
  const inv = G.mag.matrixWorld.clone().invert(), v = new THREE.Vector3(), m = new THREE.Matrix4(), pts = [];
  G.mag.traverse((o) => { const a = o.isMesh && o.geometry?.attributes?.position; if (!a) return; m.copy(inv).multiply(o.matrixWorld); for (let i = 0; i < a.count; i++) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m).clone()); });
  // the longest straight stretch along the bottom of the side view is the foot plate; it may lean
  const h = []; for (const p of pts.sort((a, b) => a.z - b.z || a.y - b.y)) { while (h.length > 1 && (h.at(-1).z - h.at(-2).z) * (p.y - h.at(-2).y) - (h.at(-1).y - h.at(-2).y) * (p.z - h.at(-2).z) <= 1e-9) h.pop(); h.push(p); }
  let A = null, B = null, L = 0;
  for (let i = 0; i < h.length; i++) for (let j = h.length - 1; j > i; j--) {      // edges are rounded: 1 mm of bulge still counts as straight
    const dz = h[j].z - h[i].z, dy = h[j].y - h[i].y, l = Math.hypot(dz, dy); if (l <= L) break; if (Math.abs(dy) > 0.5 * dz) continue;
    let d = 0; for (let k = i + 1; k < j; k++) d = Math.max(d, Math.abs((h[k].z - h[i].z) * dy - (h[k].y - h[i].y) * dz) / l); if (d < 0.001) { L = l; A = h[i]; B = h[j]; }
  }
  if (!A || L < 0.015) return false;
  const nz = -(B.y - A.y) / L, ny = (B.z - A.z) / L; let x0 = Infinity, x1 = -Infinity; for (const p of pts) if ((p.z - A.z) * nz + (p.y - A.y) * ny < 0.006) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); }
  foot.rotation.x = -Math.atan2(B.y - A.y, B.z - A.z); foot.scale.set(Math.min(1.3, Math.max(0.9, (x1 - x0) / 0.025)), 1, Math.min(1.12, Math.max(0.88, (L + 0.003) / 0.050)));
  foot.position.set((x0 + x1) / 2, (A.y + B.y) / 2 + ny * 0.0055, (A.z + B.z) / 2 + nz * 0.0055); G.mag.add(foot); return true;
}
const DRUM_MAT = {};"""),
    ("getObjectByName('tube_end')", "    else if (mag.model === 'tube') { cyl(g, 0.012, 0.14, M.metal2, 0, 0.03, -0.64); anchors.mag.set(0, 0.03, -0.64); }\n", """    else if (mag.model === 'tube') {      // screwed to the end of the magazine tube; a gun without one, or whose tube already reaches the muzzle, shows nothing
      const te = G.src?.getObjectByName('tube_end'), mz = G.src?.getObjectByName('muzzle'), tf = PARTS.has('tube') ? te && mz && te.position.z - mz.position.z > 0.12 && modGLB(mag, M, item?.skin) : null;
      if (tf) { tf.position.copy(te.position); g.add(tf); anchors.mag.copy(te.position); }
      else if (!PARTS.has('tube')) { cyl(g, 0.012, 0.14, M.metal2, 0, 0.03, -0.64); anchors.mag.set(0, 0.03, -0.64); }
    }
    else if (mag.model === 'mag9p' && magFoot(G, modGLB(mag, M, item?.skin))) anchors.mag.y -= 0.03;
""")])
ed(R + 'weapons.js', [('G.pump.add(gg)', "G.gripModel = modName(grip); }   // where the left hand grips (gun-hands.js)\n", """G.gripModel = modName(grip); }   // where the left hand grips (gun-hands.js), action closed
      if (G.pump) { gg.position.sub(G.pump.position); G.pump.add(gg); }      // screwed to the fore-end: slides with it
""")])
ed(R + 'gun-hands.js', [      # 先台に付けた前握り: 左手は握りを持ち、先台といっしょに動く
    ('if (G.pump && !G.gripHand) return', "if (G.pump) return { pose: 'l_pump'", "if (G.pump && !G.gripHand) return { pose: 'l_pump'"),
    ("const fl = G.gripHand && !pistol ? fitted", "const fl = G.gripHand && !pistol && !G.pump ? fitted", "const fl = G.gripHand && !pistol ? fitted"),
    ('H.lAt.sub(G.pump.position)', "H.lAnchor = G.pump ? G.pump : null; H.lAt = G.pump ? V(0, 0, 0) : G.gripHand && !pistol ? G.gripHand.clone() : V(0, 0, 0);", "H.lAnchor = G.pump ? G.pump : null; H.lAt = G.gripHand && !pistol ? G.gripHand.clone() : V(0, 0, 0); if (G.pump && G.gripHand) H.lAt.sub(G.pump.position);"),
    ('ruleHold(L.pose, G.pump ? H.lAt', "ruleHold(L.pose, G.pump ? V(0, 0, 0) : L.at, true)", "ruleHold(L.pose, G.pump ? H.lAt : L.at, true)")])
ed(sys.argv[1] + '/tools/grip-fit-page.js', [('hstop|balance|_hip', '/agrip|hstop|bipod/', '/agrip|hstop|balance|_hip/')])      # vgrip_bipod は縦の筒、vgrip_balance と stubby_hip は手のひらを添える形
