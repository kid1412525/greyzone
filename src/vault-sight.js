// ============================================================
// GREYZONE — is a way really open? Climbing (player.js planVault) works with the plain boxes of the physics; where a wall is drawn but its boxes leave a gap,
// one could climb straight through it and stand outside. Before a climb starts, the stretch from this side to the far side is looked at once with a tiny camera
// (16 × 16 points, as wide as a pair of shoulders, only as deep as the way is long): when nearly all of it is filled by something drawn, the way is shut.
// Costs one small picture at the press of the key, nothing per frame.
// ============================================================
import * as THREE from 'three';

const N = 16, FULL = 0.85, HALF_W = 0.16;
let cam = null, rt = null, mat = null, buf = null;
const col = new THREE.Color();

/** Share (0…1) of the way of `plan` that is filled by what is drawn. */
export function wayFilled(g, plan, w = HALF_W) {
  const R = g.renderer, S = g.scene; if (!R || !S || !plan?.pts || plan.pts.length < 3) return 0;
  if (!cam) { cam = new THREE.OrthographicCamera(-HALF_W, HALF_W, HALF_W, -HALF_W, 0, 2); rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: true }); mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false, toneMapped: false }); buf = new Uint8Array(N * N * 4); }
  const A = plan.pts[1], B = plan.pts[2], dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz); if (L < 0.05) return 0;
  cam.far = L; cam.left = cam.bottom = -w; cam.right = cam.top = w; cam.position.set(A.x, plan.kind === 'ledge' ? B.y + 0.5 : A.y + (plan.low ? 0.25 : 0.5), A.z); cam.rotation.set(0, Math.atan2(-dx, -dz), 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const pane = g.glass?.mesh, keep = [S.background, S.fog, S.overrideMaterial, R.shadowMap.autoUpdate, R.getRenderTarget(), R.getClearAlpha(), R.autoClear, pane?.visible], off = []; R.getClearColor(col);
  try {
    S.background = null; S.fog = null; S.overrideMaterial = mat; R.shadowMap.autoUpdate = false; if (pane) pane.visible = false;      // panes are broken on the way through
    for (const o of S.children) if (o.visible && (o === g.bots?.group || o === g.effects?.group || o.isPoints || o.isSprite)) { off.push(o); o.visible = false; }
    R.setClearColor(0x000000, 1); R.setRenderTarget(rt); R.autoClear = true; R.clear(); R.render(S, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, buf);
  } catch (e) { console.warn('[vault]', e); return 0; } finally {
    [S.background, S.fog, S.overrideMaterial, R.shadowMap.autoUpdate] = keep; R.setRenderTarget(keep[4]); R.setClearColor(col, keep[5]); R.autoClear = keep[6]; if (pane) pane.visible = keep[7]; for (const o of off) o.visible = true;
  }
  let n = 0; for (let i = 0; i < N * N; i++) if (buf[i * 4] > 90) n++; return n / (N * N);
}
/** While the map loads: one wide picture, so that the programs of the card are there before the first climb. */
export function warmSight(g) { const p = g.player?.pos; if (p) wayFilled(g, { kind: 'over', pts: [p, { x: p.x, y: p.y, z: p.z + 80 }, { x: p.x, y: p.y, z: p.z - 80 }] }, 80); }
export const wayShut = (g, plan) => wayFilled(g, plan) >= FULL;
