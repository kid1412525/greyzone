// ============================================================
// GREYZONE — contact shadows: soft darkness where things stand on the floor (接地の影).
//
// The sun's shadow map and the ambient occlusion pass miss what grounds an object in flat light: the dim strip around its foot, the
// dark under a table, a car or a rack. One instanced quad per object — props, loot, furniture boxes — in one draw call.
// ============================================================
import * as THREE from 'three';
import { propParts } from '../prop-models.js';
import { placeLoot, seatOf } from './loot-fix.js';

const CARS = /^(car|pickup|van|keitruck|miltruck|boxtruck|trailer|tanker|bus|apc|forklift)/, LEGS = /^(desk|longtable|bench|workbench|chair|stool|cot|foldchair|sawhorse|gondola|handtruck|ladder|sofa|toolcart|shelf|counter|trashcan|sticks|litter|files|rubbish|suitcase_b|futon|cables|toolspread|archive|ceildebris|papers|planks|pipestack|matroll|bicycle)/, PLANT = /^(fir|bush|weed|snag)/;
const SKIP = /^(track|pole|mast|slamp|baylamp|tubelamp|walllamp|camera|aircon|pbox|roofunit|ventcap|towerroof|tent|container|load_|poster|flyer|board|wboard|mapboard|clock|calendar|exitsign|extsign|lightswitch|pipes|cabletray|keybox|dboard|hydrant|radiator|sandbags_heap|soil|grass|blind|curtain|hooks|wallshelf|hose|duct|crane|ceilfan|deskset|ceilhang|gunrack|tableset|door|frame|railpanel|wallphone|timetable|hvsign|cigrack|register|logbooks|pumpset|razorwire)/;
const LOOT = { safe: [0.36, 0.34], crate: [0.52, 0.36], filing: [0.25, 0.32], toolbox: [0.28, 0.16], medcase: [0.22, 0.16], weaponbox: [0.62, 0.26], military: [0.46, 0.32], computer: [0.12, 0.25], jacket: [0.29, 0.2, 0.55, 0.09] };   // half size, then (flat things) darkness and margin

export function addContact(w, parent) {
  if (!w.props.on || /[?&]nocontact\b/.test(globalThis.location?.search || '')) return;
  const L = [], ray = (x, y, z) => w.phys.raycast(x, y, z, 0, -1, 0, 0.5);
  /** Something of half size hx × hz (turned by yaw) standing at height y. */
  const put = (x, y, z, yaw, hx, hz, k, m) => {
    if (y > 0.34 || y < -0.4) {                                          // upstairs, on a platform, on another object: only where the floor goes on all around
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = a * (hx + m * 0.7), pz = b * (hz + m * 0.7), h = ray(x + px * c + pz * s, y + 0.3, z - px * s + pz * c); if (!h || Math.abs(h.t - 0.3) > 0.1) return; }
    }
    L.push([x, y, z, yaw, hx, hz, k, m]);
  };
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  for (const it of w.props.items) {
    const n = it.model; if (it.part !== 'body' && propParts(n)?.has('body') || SKIP.test(n)) continue;
    it.m.decompose(_p, _q, _s); _e.setFromQuaternion(_q, 'YXZ'); if (Math.abs(_e.x) > 0.3 || Math.abs(_e.z) > 0.3) continue;
    let b = it.q.lods[0].boundingBox; if (n === 'car_wreck_b') { b = b.clone(); b.min.x = -b.max.x; }      // its open door throws no shadow of a whole car
    const x = (b.min.x + b.max.x) / 2 * _s.x, z = (b.min.z + b.max.z) / 2 * _s.z, c = Math.cos(_e.y), s = Math.sin(_e.y), y = _p.y + (b.min.y + it.q.pivot.y * 0) * _s.y;
    let hx = (b.max.x - b.min.x) / 2 * _s.x, hz = (b.max.z - b.min.z) / 2 * _s.z, k = 0.62, m = 0.16 + 0.10 * Math.min(1.6, (b.max.y - b.min.y) * _s.y);
    if (/^(ceildebris|cables|files|papers|litter|sticks|toolspread|rubbish|tableset)/.test(n)) continue;                                // bits lying about: their bounding box is no footprint
    if (/^(cone_b|files|archive|planks|pipestack|jerrycan|duffel|chunk|rock)/.test(n)) { k = 0.42; m = 0.09; }
    else if (CARS.test(n)) { k = 0.86; m = 0.42; hx *= 0.94; hz *= 0.96; } else if (LEGS.test(n)) { k = 0.44; m = 0.18; } else if (PLANT.test(n)) { const t = /^bush|^weed/.test(n) ? 0.55 : 0.28; hx = Math.min(hx * t, 0.8); hz = Math.min(hz * t, 0.8); k = /^bush/.test(n) ? 0.42 : 0.5; m = /^fir/.test(n) ? 1.1 : 0.6; } else if (/^(rock|wagon|loco)/.test(n)) { hx *= 0.86; hz *= 0.86; k = 0.7; m = 0.4; }
    if (hx > 9 || hz > 9 || Math.max(hx, hz) < 0.06) continue;
    put(_p.x + x * c + z * s, y, _p.z - x * s + z * c, _e.y, hx, hz, k, m);
  }
  for (const l0 of w.loot) {                                             // under the container as it is really put down (facing and place corrected)
    const l = placeLoot(w.mapId, l0), d = LOOT[l.type], y = l.y || 0; if (!d || l.hang) continue;
    const [x, z, lift] = seatOf(w, l.type, l.x, y, l.z, l.rot || 0, l.fitted); put(x, y + lift, z, l.rot || 0, d[0], d[1], d[2] ?? 0.62, d[3] ?? 0.17);
  }
  for (const r of w.recs) {                                              // code-built boxes standing on the ground
    if (!r.bt || !r.pb || r.tag || r.dead || r.y0 > 0.08 || r.y0 < -0.1 || r.y1 < 0.3) continue;
    const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2; if (hx < 0.04 || hz < 0.04 || hx > 5 || hz > 5) continue;
    put((r.x0 + r.x1) / 2, 0.03, (r.z0 + r.z1) / 2, 0, hx, hz, 0.58, 0.14 + 0.09 * Math.min(1.6, r.y1));
  }
  if (!L.length) return;
  const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
  const n = L.length, A = new Float32Array(n * 4), im = new THREE.InstancedMesh(geo, material(), n), M = new THREE.Matrix4(), tr = w.traces;
  L.forEach(([x, y, z, yaw, hx, hz, k, m], i) => { const f = y < 0.2 && y > -0.2 ? Math.max(y, tr?.ground(x, z) ?? 0) : y; M.compose(_p.set(x, f + 0.007, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(hx + m, 1, hz + m)); im.setMatrixAt(i, M); A.set([hx, hz, m, k], i * 4); });
  geo.setAttribute('aBox', new THREE.InstancedBufferAttribute(A, 4)); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.name = 'contact'; im.renderOrder = 0; parent.add(im);
}

let _mat = null;
function material() {
  if (_mat) return _mat;
  _mat = new THREE.MeshBasicMaterial({ color: '#060504', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); _mat.name = 'contact';
  _mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBox; varying vec4 vBox; varying vec2 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBox = aBox; vPos = position.xz * ( aBox.xy + aBox.z );');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vBox; varying vec2 vPos;').replace('#include <color_fragment>', `
      { vec2 q = abs( vPos ) - vBox.xy + vBox.z * 0.35; float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - vBox.z * 0.35, f = 1.0 - smoothstep( - vBox.z * 0.5, vBox.z, d ); diffuseColor.a = vBox.w * f * f; }`);
  };
  return _mat;
}
