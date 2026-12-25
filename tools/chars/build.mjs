// Builds public/models/chars/: people.bin + chars.json from the Rocketbox avatars, clips.bin from its animations.
//   node tools/chars/build.mjs AVATARS_DIR ANIM_DIR [people] [clips]
import fs from 'node:fs';
import path from 'node:path';
import { Avatar } from './people.mjs';
import { Pack, Part } from './geo.mjs'; import { HANDS } from './people.mjs';
import { NAMES, ID, SC } from './skel.mjs';
import { readClip, BONES, PARENT } from './clip.mjs';
import * as THREE from 'three';
const [SRC, ANIM, ...WHAT] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(here, '../../public/models/chars'); fs.mkdirSync(OUT, { recursive: true });
const B = JSON.parse(fs.readFileSync(path.join(here, 'bodies.json'))), H = JSON.parse(fs.readFileSync(path.join(here, 'heads.json'))), want = (k) => !WHAT.length || WHAT.includes(k);
const cache = new Map(), av = (n) => { if (!cache.has(n)) cache.set(n, new Avatar(`${SRC}/${n}/${n}.fbx`, n)); return cache.get(n); };
const J = fs.existsSync(OUT + '/chars.json') ? JSON.parse(fs.readFileSync(OUT + '/chars.json')) : {}; J.bones = NAMES; J.bind = [...av('Military_Male_05').bind].map((v) => +v.toFixed(5));
{ // hands in the rest pose: directions of the palm, and the axes the finger joints turn around (index … little finger, thumb, base of the thumb)
  const a = av('Military_Male_05'), r4 = (v) => v.toArray().map((q) => +q.toFixed(4)); J.hands = {};
  for (const s of ['L', 'R']) { const f = (k) => a.fp.get(`${s}_Finger${k}`).clone(), h = a.at(s === 'L' ? ID.lHand : ID.rHand), k = s === 'L' ? 1 : -1, along = f('2').sub(h).normalize(), across = f('1').sub(f('4')).normalize(), palm = along.clone().cross(across).multiplyScalar(k).normalize(), wide = across.clone(); across.copy(palm).cross(along).multiplyScalar(k).normalize();
    const flex = [1, 2, 3, 4].map((n) => f(n + '1').sub(f(String(n))).normalize().cross(palm).normalize()), thumb = f('01').sub(f('0')).normalize().cross(palm.clone().addScaledVector(wide, -0.9).normalize()).normalize(); J.hands[s.toLowerCase()] = { along: r4(along), across: r4(across), palm: r4(palm), flex: flex.map(r4), thumb: r4(thumb), swing: r4(along.clone().multiplyScalar(-k)) }; }
}
/** Three levels: full, about 4 of 10 triangles, about 1 of 9. */
export const levels = (g, r1 = 0.42, r2 = 0.12) => [g, g.simplify(r1, 0.012), g.simplify(r2, 0.05)];
if (want('people')) {
  const P = new Pack(), parts = {};
  for (const [n, d] of Object.entries(B)) { if (n === '_') continue; const a = av(d.src), zone = (uv) => { for (const [id, x0, y0, x1, y1] of d.z) if (uv[0] >= x0 && uv[0] < x1 && uv[1] >= y0 && uv[1] < y1) return id; return 0; };
    // whole islands of the picture belong to one zone (the rectangles only say which); the map is also used by textures.py
    const islands = (g) => { const par = Int32Array.from({ length: g.V }, (_, i) => i), f = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, at = new Map(); for (let v = 0; v < g.V; v++) { const k = g.u.slice(v * 2, v * 2 + 2).map((q) => q.toFixed(4)).join(); if (at.has(k)) par[f(v)] = f(at.get(k)); else at.set(k, v); } for (let t = 0; t < g.i.length; t += 3) { par[f(g.i[t + 1])] = f(g.i[t]); par[f(g.i[t + 2])] = f(g.i[t]); } const W = new Map(); for (let t = 0; t < g.i.length; t += 3) { const [a, b, c] = g.i.slice(t, t + 3), U = (v) => [g.u[v * 2], g.u[v * 2 + 1]], [p, q, r] = [U(a), U(b), U(c)], ar = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])), z = zone([(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3]), k = f(a); if (!W.has(k)) W.set(k, {}); W.get(k)[z] = (W.get(k)[z] || 0) + ar; } for (let v = 0; v < g.V; v++) { const w = W.get(f(v)); if (w) g.z[v] = +Object.entries(w).sort((x, y) => y[1] - x[1])[0][0]; } };
    const raster = (g) => { const N = 512, M = new Uint8Array(N * N).fill(255); for (let t = 0; t < g.i.length; t += 3) { const P3 = g.i.slice(t, t + 3).map((v) => [g.u[v * 2] * N, g.u[v * 2 + 1] * N]), z = g.z[g.i[t]], x0 = Math.floor(Math.min(...P3.map((p) => p[0]))) - 1, x1 = Math.ceil(Math.max(...P3.map((p) => p[0]))) + 1, y0 = Math.floor(Math.min(...P3.map((p) => p[1]))) - 1, y1 = Math.ceil(Math.max(...P3.map((p) => p[1]))) + 1, [A, B2, C] = P3, d = (B2[1] - C[1]) * (A[0] - C[0]) + (C[0] - B2[0]) * (A[1] - C[1]) || 1e-9; for (let y = Math.max(0, y0); y < Math.min(N, y1); y++) for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) { const a = ((B2[1] - C[1]) * (x + 0.5 - C[0]) + (C[0] - B2[0]) * (y + 0.5 - C[1])) / d, b = ((C[1] - A[1]) * (x + 0.5 - C[0]) + (A[0] - C[0]) * (y + 0.5 - C[1])) / d; if (a > -0.05 && b > -0.05 && a + b < 1.05) M[y * N + x] = z; } } for (let it = 0; it < 5; it++) { const o = M.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; if (o[k] === 255) M[k] = Math.min(o[k - 1], o[k + 1], o[k - N], o[k + N]); } } fs.mkdirSync(SRC + '/../../zones', { recursive: true }); fs.writeFileSync(`${SRC}/../../zones/${n}.pgm`, Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(M)])); };
    const g = a.part((m, p) => /_body$/.test(m) && !(d.drop || []).includes(p), { zone }); islands(g); raster(g); const L = levels(g, 0.80, 0.27); if (n !== 'captain') L[0] = new Part().add(g).round(HANDS); parts['b_' + n] = { tex: n, l: L.map((q) => P.part(q)) }; console.log(n, L.map((q) => q.T).join(' / '));
    if (a.at(ID.head).distanceTo(av('Military_Male_05').at(ID.head)) > 0.01) { J['bind_' + n] = [...a.bind].map((v) => +v.toFixed(5)); }
  }
  for (const [n, d] of Object.entries(H)) { if (n === '_' || d.gear) continue; const a = av(d.src), hm = d.tex; const g = a.part((m, p) => m === hm && !(d.drop || []).includes(p)); const L = levels(g, 0.5, 0.18); parts['h_' + n] = { tex: n, l: L.map((q) => P.part(q)) }; console.log(n, L.map((q) => q.T).join(' / ')); }
  fs.writeFileSync(OUT + '/people.bin', P.buffer()); for (const k in J.parts || {}) if (J.parts[k].f === 'people') delete J.parts[k]; J.parts = { ...(J.parts || {}), ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, { f: 'people', ...v }])) }; J.heads = Object.fromEntries(Object.entries(H).filter(([k, v]) => k !== '_' && v.skin).map(([k, v]) => [k, v.skin])); console.log('people.bin %s MB', (P.n / 1e6).toFixed(2));
}
if (want('clips')) {
  const rest = av('Military_Male_05').a.world, N = BONES.length, clips = {}, P = new Pack(); const L = JSON.parse(fs.readFileSync(path.join(here, 'clips.json')));
  for (const [name, c] of Object.entries(L)) {
    if (name === '_') continue; const k = readClip(`${ANIM}/${c.f}.fbx`, rest, 30), g = (f, b, q) => k.J[(f * N + b) * 3 + q]; let n = k.n, move = 0, s0 = 0; const loco = c.loop === 'gait';
    if (c.loop) n = k.n - 1; if (c.from) s0 = c.from; if (c.to) n = Math.min(n, c.to - s0);
    if (loco) { move = (g(k.n - 1, 0, 2) - g(0, 0, 2)) * SC; let best = -9; for (let f = 0; f < n; f++) { const d = g(f, 17, 2) - g(f, 0, 2); if (d > best) { best = d; s0 = f; } } }   // starts with the left foot furthest ahead
    const Q = new Int16Array(n * N * 4), pos = new Float32Array(n * 3), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), prev = [];
    for (let f = 0; f < n; f++) { const s = c.loop ? (f + s0) % n : f + s0; for (let b = 0; b < N; b++) { q.fromArray(k.D, (s * N + b) * 4); if (PARENT[b] >= 0) q.premultiply(pq.fromArray(k.D, (s * N + PARENT[b]) * 4).invert()); if (prev[b] && prev[b].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); prev[b] = q.clone(); Q.set([q.x, q.y, q.z, q.w].map((v) => Math.round(v * 32767)), (f * N + b) * 4); } const T = loco ? (g(k.n - 1, 0, 2) - g(0, 0, 2)) * s / (k.n - 1) : 0; pos.set([g(s, 0, 0) * SC, g(s, 0, 1) * SC, (g(s, 0, 2) - g(0, 0, 2) - T) * SC], f * 3); }
    clips[name] = { n, dur: +(c.loop === 'gait' ? k.dur : c.loop ? n / 30 : (n - 1) / 30).toFixed(4), loop: c.loop ? 1 : 0, v: loco ? +(move / k.dur).toFixed(3) : 0, q: P.put(Q), p: P.put(pos) }; console.log(name.padEnd(12), c.f.padEnd(26), n, 'frames', clips[name].dur, 's', clips[name].v, 'm/s');
  }
  fs.writeFileSync(OUT + '/clips.bin', P.buffer()); J.clips = clips; console.log('clips.bin %s MB', (P.n / 1e6).toFixed(2));
}
fs.writeFileSync(OUT + '/chars.json', JSON.stringify(J)); console.log('chars.json', (fs.statSync(OUT + '/chars.json').size / 1024).toFixed(0), 'KB');
