// ============================================================
// GREYZONE — 霧ヶ崎旧市街: small things of the drinking lanes that have to stand up to a look from one metre.
//   lanterns(w)              every paper lantern K.lantern() asked for (w._lanterns): a body with ribs instead of two crossed pictures; lit · burnt out and faded · torn open, hanging askew
//   scraps(w, [[x, z, size], …])     paper that has lain there for years: folded, torn, trodden grey
//   bottles(w, [[x, z, yaw, y], …])  empties lying about      umbrella(w, x, z, yaw)
// Looks only, nobody bumps into them. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';

// the bulb in it: hot behind the paper where one looks through towards the middle, a hoop's shadow every few centimetres, dim at the shoulders
const CORE = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float t_ = clamp( ( vMapUv.y - 0.6667 ) * 3.0, 0.0, 1.0 ), q_ = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), y_ = ( t_ - 0.46 ) / 0.30, c_ = exp( - y_ * y_ ) * pow( q_, 5.0 ), rb_ = abs( fract( t_ * 15.0 ) - 0.5 ) * 2.0;
    totalEmissiveRadiance *= ( 0.34 + 0.42 * q_ + 1.55 * c_ ) * ( 1.0 - 0.30 * smoothstep( 0.55, 1.0, rb_ ) ) * mix( vec3( 1.0 ), vec3( 1.0, 1.22, 1.25 ), c_ ); }`); };
const lit = (m, key, more) => { m.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); more?.(sh); }; m.customProgramCacheKey = () => key; m.name = key; return m; };
const rnd = (seed) => { let i = seed; return () => { i += 1; const s = Math.sin(i * 12.9898 + seed * 4.13) * 43758.5453; return s - Math.floor(s); }; };
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

let paperT = null;
/** Three rows: whole · faded and stained · torn. Twice round: the character looks both ways. */
const lanternTex = () => (paperT ||= tex(1024, 1536, (c, W, H) => { const Q = H / 3, r = rnd(7); c.clearRect(0, 0, W, H);
  ['#c8301c', '#8f5144', '#a24a36'].forEach((col, k) => { const y0 = k * Q; c.save(); c.beginPath(); c.rect(0, y0, W, Q); c.clip(); c.fillStyle = col; c.fillRect(0, y0, W, Q);
    for (let i = 0; i < (k ? 60 : 16); i++) { const x = W * r(), l = Q * (0.2 + 0.8 * r()), g = c.createLinearGradient(0, y0, 0, y0 + l), d = r() < 0.6; g.addColorStop(0, d ? 'rgba(40,20,14,.34)' : 'rgba(214,186,164,.22)'); g.addColorStop(1, d ? 'rgba(40,20,14,0)' : 'rgba(214,186,164,0)'); c.fillStyle = g; c.fillRect(x, y0, 4 + 46 * r(), l); }
    c.font = `900 ${Q * 0.42}px "Hiragino Mincho ProN", "Noto Serif JP", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = k ? 'rgba(28,20,18,.80)' : 'rgba(18,12,12,.94)'; for (const x of [0.25, 0.75]) c.fillText('酒', W * x, y0 + Q * 0.51);
    for (let i = 1; i < 15; i++) { const y = y0 + Q * i / 15; c.fillStyle = 'rgba(40,8,4,.46)'; c.fillRect(0, y - 2, W, 4); c.fillStyle = 'rgba(255,214,180,.15)'; c.fillRect(0, y + 3, W, 5); }
    if (k) { const g = c.createLinearGradient(0, y0 + Q, 0, y0 + Q * 0.55); g.addColorStop(0, 'rgba(34,24,18,.62)'); g.addColorStop(1, 'rgba(34,24,18,0)'); c.fillStyle = g; c.fillRect(0, y0, W, Q); }
    if (k === 2) { c.globalCompositeOperation = 'destination-out'; for (const [x, y, a, b] of [[0.13, 0.62, 0.16, 0.30], [0.60, 0.30, 0.13, 0.20], [0.86, 0.72, 0.09, 0.24]]) { c.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26 * 6.283, q = 0.55 + 0.6 * r(); c[i ? 'lineTo' : 'moveTo'](W * (x + a / 2 * Math.cos(t) * q), y0 + Q * (y + b * 0.8 * Math.sin(t) * q)); } c.fill(); }
      c.globalCompositeOperation = 'source-over'; c.fillStyle = '#2c211a'; for (let i = 1; i < 15; i++) c.fillRect(0, y0 + Q * i / 15 - 2.5, W, 5); }      // the hoops hold longer than the paper
    c.restore(); }); }));
export function lanterns(w) {
  if (!w.props?.on || w._ghost || !w._lanterns?.length) return; const T = lanternTex(), on = [], off = [], P = new THREE.Vector3(), N = 16, M = 11;
  for (const [x, y, z, s, burns] of w._lanterns) { const h = w.hash(x * 3.3, z * 2.1, 8), k = burns ? 0 : h < 0.42 ? 2 : 1, R = s * 0.45, Hh = s * 0.56, g = new THREE.BufferGeometry(), A = [], U = [], C = [], I = [], yaw = (z < -51 && z > -53 ? 0.98 : Math.PI / 2) + (h - 0.5) * 0.24, tilt = k === 2 ? 0.16 + 0.1 * h : (h - 0.5) * 0.08, wob = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.6)).setPosition(x, y, z), g0 = burns ? 1 : 0.78 + 0.3 * h;
    const put = (r, a, yy, u, v, c) => { P.set(Math.cos(a) * r, yy, -Math.sin(a) * r).applyMatrix4(wob); A.push(P.x, P.y, P.z); U.push(u, v); C.push(c, c, c); };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = j / M * 2 - 1, a = i / N * 6.2832, r = R * (0.46 + 0.54 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6))) * (k === 2 && t < 0 ? 1 - 0.14 * Math.cos(a * 2 + h * 9) * -t : 1), low = k === 2 ? -0.10 * s * Math.max(0, -t) * (1 + Math.sin(a + h * 7)) * 0.5 : 0; put(r, a, t * Hh + low, i / N, 1 - (k + (1 - (t + 1) / 2) * 0.98 + 0.01) / 3, g0); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    // rings of black wood at both ends, open below
    for (const e of [-1, 1]) { const y0 = e * Hh - 0.012 * s, y1 = y0 + e * s * 0.10, o = A.length / 3; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832; for (const [r, yy] of [[R * 0.50, y0], [R * 0.50, y1], [R * (e > 0 ? 0 : 0.40), y1]]) put(r, a, yy, 0.25, 1 - 0.51 / 3, 0.10); } for (let i = 0; i < N; i++) for (const q of [0, 1]) { const a = o + i * 3 + q, b = a + 3; e > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); (burns ? on : off).push(g); }
  const o = { map: T, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.86 };
  if (on.length) { const m = lit(new THREE.MeshStandardMaterial({ ...o, emissive: new THREE.Color('#ff8a50'), emissiveMap: T, emissiveIntensity: 1.25 }), 'lantern-lit', CORE); (w.powerMats ||= []).push(m); const q = new THREE.Mesh(mergeGeometries(on), m); q.name = 'lanterns'; w.objects.add(q); }
  if (off.length) { const q = new THREE.Mesh(mergeGeometries(off), lit(new THREE.MeshStandardMaterial(o), 'lantern-dark')); q.name = 'lanterns'; q.receiveShadow = true; w.objects.add(q); } w._lanterns = null;
}

let scrapM = null;
const scrapMat = () => (scrapM ||= lit(new THREE.MeshStandardMaterial({ alphaTest: 0.5, vertexColors: true, roughness: 0.97, side: THREE.DoubleSide, map: tex(1024, 1024, (c, W) => { const Q = W / 2, r = rnd(3); c.clearRect(0, 0, W, W);
  for (let k = 0; k < 4; k++) { const x0 = (k % 2) * Q, y0 = (k >> 1) * Q; c.save(); c.translate(x0, y0); c.beginPath();      // the outline: torn on one or two sides, corners gone
    const E = []; for (let e = 0; e < 4; e++) for (let i = 0; i < 22; i++) { const t = i / 22, rough = e === k || e === (k + 2) % 4 && k > 1 ? 58 : 7, d = 34 + rough * r(); E.push(e === 0 ? [34 + t * (Q - 68), d] : e === 1 ? [Q - d, 34 + t * (Q - 68)] : e === 2 ? [Q - 34 - t * (Q - 68), Q - d] : [d, Q - 34 - t * (Q - 68)]); } E.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.save(); c.clip();
    c.fillStyle = ['#a7a294', '#a59c86', '#7d6a50', '#8f8b80'][k]; c.fillRect(0, 0, Q, Q); c.fillStyle = 'rgba(40,38,36,.58)';
    if (k === 0 || k === 3) { for (let col = 0; col < 4; col++) for (let i = 0; i < 40; i++) if (r() < 0.93 && !(col === 1 && i > 6 && i < 20)) c.fillRect(48 + col * 108, 92 + i * 10, 96 * (0.72 + 0.28 * r()), 4); c.fillRect(48, 48, 300, 26); c.fillStyle = 'rgba(70,68,64,.7)'; c.fillRect(156, 156, 96, 134); }
    if (k === 1) { c.fillStyle = 'rgba(96,40,32,.66)'; c.fillRect(70, 70, Q - 140, 62); c.fillStyle = 'rgba(40,38,36,.55)'; for (let i = 0; i < 9; i++) c.fillRect(80, 170 + i * 28, (Q - 170) * (0.6 + 0.4 * r()), 9); }
    for (let i = 0; i < 26; i++) { const x = Q * r(), y = Q * r(), R = 24 + 120 * r(), g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(44,36,26,${0.10 + 0.22 * r()})`); g.addColorStop(1, 'rgba(44,36,26,0)'); c.fillStyle = g; c.fillRect(0, 0, Q, Q); }
    for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? 'rgba(30,26,20,.36)' : 'rgba(214,208,190,.30)'; c.lineWidth = 2; c.beginPath(); c.moveTo(Q * r(), 0); c.lineTo(Q * r(), Q); c.stroke(); c.beginPath(); c.moveTo(0, Q * r()); c.lineTo(Q, Q * r()); c.stroke(); } c.restore(); c.restore(); } }) }), 'scraps'));
export function scraps(w, L) {
  if (!w.props?.on || w._ghost) return; const P = [], U = [], C = [], I = [], n = 6;
  L.forEach(([x, z, s], q) => { const h = (k) => w.hash(q * 1.7 + x, z * 2.3 + k, k + 4), a = h(1) * 6.283, c = Math.cos(a), S = Math.sin(a), k = Math.floor(h(2) * 3.99), asp = 0.66 + 0.2 * h(3), g = 0.42 + 0.34 * h(4), o = P.length / 3, y0 = w.traces.ground(x, z) + 0.006, F = [0, 1, 2].map((i) => [h(10 + i) * 3.14, (h(14 + i) - 0.5) * 0.7, 0.10 + 0.34 * h(18 + i) ** 1.5]), cu = 0.25 + 0.5 * h(22), cs = h(23) < 0.5 ? 1 : -1;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1; let y = 0; for (const [t, d, f] of F) y += Math.abs(u * Math.cos(t) + v * Math.sin(t) - d) * f; y = Math.max(0, y - 0.30) * 0.5; const e = Math.max(0, u * cs + v - 0.75); y += cu * e * e; const shr = 1 - 0.16 * Math.min(1, y * 2), px = u * s / 2 * shr, pz = v * s / 2 * asp * shr; P.push(x + px * c + pz * S, y0 + y * s * 0.5, z - px * S + pz * c); U.push(((k % 2) + (u + 1) / 2) / 2, 1 - ((k >> 1) + (v + 1) / 2) / 2); const b = g * (0.86 + 0.28 * h(30 + ((i * 3 + j) % 7))); C.push(b, b * 0.97, b * 0.90); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = o + j * (n + 1) + i, t = p + n + 1; I.push(p, t, p + 1, p + 1, t, t + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, scrapMat()); m.name = 'scraps'; m.receiveShadow = true; w.objects.add(m);
}

/** Beer and sake bottles lying on their side. y: the height of what they lie on, if not the ground. */
export function bottles(w, L) {
  if (!w.props?.on || w._ghost || !L.length) return; const r = 0.0375, g = new THREE.LatheGeometry([[0, 0.012], [0.030, 0], [r, 0.008], [r, 0.150], [0.034, 0.172], [0.018, 0.206], [0.0135, 0.222], [0.0135, 0.262], [0.0165, 0.264], [0.0165, 0.278], [0, 0.278]].map(([x, y]) => new THREE.Vector2(x, y)), 12), m = new THREE.InstancedMesh(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.24, metalness: 0 }), 'bottles'), L.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  L.forEach(([x, z, yaw, y], i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(x, (y ?? w.traces.ground(x, z)) + r, z), q.setFromEuler(e.set(Math.PI / 2, yaw, 0, 'YXZ')), one)); m.setColorAt(i, c.set(['#2c1409', '#3a1c0b', '#17261a', '#2c1409'][Math.floor(w.hash(i, x, 3) * 3.99)])); }); m.name = 'bottles'; m.receiveShadow = true; w.objects.add(m);
}

/** A folded umbrella on the ground. */
export function umbrella(w, x, z, yaw, col = '#1c2438') {
  if (!w.props?.on || w._ghost) return; const G = [], c = new THREE.Color(), add = (g, k) => { c.set(k); const n = g.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.push(g); };
  const b = new THREE.CylinderGeometry(0.012, 0.040, 0.60, 24, 8, true), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.26 * Math.sin(a * 8 + y * 3) * (0.5 - y / 1.2) + 0.12 * Math.sin(a * 3 + y * 9) - 0.22 * Math.exp(-(((y + 0.06) / 0.03) ** 2)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.computeVertexNormals(); add(b, col);
  const s = new THREE.CylinderGeometry(0.005, 0.005, 0.86, 6); s.translate(0, -0.04, 0); add(s, '#8a8c8c'); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.44, 0], [0, -0.52, 0], [0.02, -0.565, 0], [0.055, -0.565, 0], [0.072, -0.53, 0]].map((v) => new THREE.Vector3(...v))), 14, 0.010, 7), '#4a3220');
  const m = new THREE.Mesh(mergeGeometries(G), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), 'umbrella')); m.rotation.set(Math.PI / 2, 0, yaw, 'XYZ'); m.position.set(x, w.traces.ground(x, z) + 0.040, z); m.name = 'umbrella'; m.receiveShadow = true; w.objects.add(m);
}
