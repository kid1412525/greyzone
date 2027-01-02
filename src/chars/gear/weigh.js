// Which bones carry a gear model: the corners take the weights of the clothes below them, hard things and packs move as one.
const HIPS = { 14: 0, 18: 0 }, ARM = { 7: 6, 24: 6, 8: 6, 9: 6, 22: 6, 11: 10, 25: 10, 12: 10, 13: 10, 23: 10 }, BAG = 36, HEAD = 5;
export const X = { capL: 68, capR: 71, sack: 74, nape1: 75, nape2: 76, throat: 77 };   // the bones of bones.js
/** Loose pieces of a model (corners at the same place belong together): number per corner, count. */
export function pieces(P, I) {
  const n = P.length / 3, up = new Int32Array(n).map((_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, at = new Map(); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`, q = at.get(k); if (q === undefined) at.set(k, i); else up[find(i)] = find(q); }
  for (let t = 0; t < I.length; t += 3) { const a = find(I[t]); up[find(I[t + 1])] = a; up[find(I[t + 2])] = a; } const no = new Map(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const r = find(i); if (!no.has(r)) no.set(r, no.size); id[i] = no.get(r); } return { id, n: no.size };
}
/** body: { p, si, sw } the clothes at rest. */
const OWN = new Set(['sack', 'link', 'collar', 'cap']);
export function weigh(id, P, I, body, part = []) {
  const n = P.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), kind = id.split('_')[0]; if (kind === 'hm') { const nape = (i) => { const k = part[i] === 'n2' ? 0.5 : part[i] === 'n3' ? 1 : part[i] === 'n4' ? 2 : part[i] === 'curtain' ? 0.9 + 0.95 * sm((1.555 - P[i * 3 + 1]) / 0.06) : 0; return k; }; for (let i = 0; i < n; i++) {
    const k = nape(i); if (part[i] === 'throat') { si[i * 4] = X.throat; sw[i * 4] = 255; continue; } if (!k) { si[i * 4] = HEAD; sw[i * 4] = 255; continue; }
    const up = part[i] === 'curtain' ? sm((1.622 - P[i * 3 + 1]) / 0.06) : 1, b = Math.round(255 * up * Math.max(0, k - 1)), a = Math.round(255 * up * Math.min(1, k)) - b; si.set([HEAD, X.nape1, X.nape2, 0], i * 4); sw.set([255 - a - b, a, b, 0], i * 4); }   /* the lower plates of the neck guard have bones of their own */
    return { si, sw }; }
  const C = 0.03, grid = new Map(), cellKey = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512; for (let v = 0; v < body.p.length / 3; v++) { const y = body.p[v * 3 + 1]; if (y < 0.6 || y > 1.56 || Math.abs(body.p[v * 3]) > 0.36 || body.si[v * 4] === HEAD) continue; const k = cellKey(Math.floor(body.p[v * 3] / C), Math.floor(y / C), Math.floor(body.p[v * 3 + 2] / C)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); }
  const cap = (i) => part[i] === 'cap';
  const arms = (v) => { let w = 0; for (let e = v * 4; e < v * 4 + 4; e++) if (ARM[body.si[e]]) w += body.sw[e]; return w > 128; }; const isArm = new Uint8Array(body.p.length / 3); for (const g of grid.values()) for (const q of g) isArm[q] = arms(q) ? 1 : 0;
  // the twelve corners of the clothes nearest by: shell by shell of the grid, until eight are found (kept sorted, nothing allocated)
  const D = new Float64Array(12), Q = new Int32Array(12);
  const near = (i, arm) => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = Math.floor(x / C), b = Math.floor(y / C), c = Math.floor(z / C); let m = 0; for (let r = 1; r < 9; r++) { for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) { const side = r === 1 || u === -r || u === r || v === -r || v === r; for (let w = -r; w <= r; w += side ? 1 : 2 * r) { const g = grid.get(cellKey(a + u, b + v, c + w)); if (!g) continue; for (const q of g) { const d = (body.p[q * 3] - x) ** 2 + (body.p[q * 3 + 1] - y) ** 2 + (body.p[q * 3 + 2] - z) ** 2; if ((m === 12 && d >= D[11]) || (!arm && isArm[q])) continue; let k = m < 12 ? m++ : 11; while (k > 0 && D[k - 1] > d) { D[k] = D[k - 1]; Q[k] = Q[k - 1]; k--; } D[k] = d; Q[k] = q; } } } if (m >= 8) break; } return m; };
  const B = 80, full = new Float32Array(n * B), pc = pieces(P, I), seen = new Map();
  for (let i = 0; i < n; i++) { if (OWN.has(part[i])) continue;   /* tune() gives these bones of their own */
    const k = cellKey(Math.round(P[i * 3] * 125), Math.round(P[i * 3 + 1] * 125), Math.round(P[i * 3 + 2] * 125));   /* one answer for every 8 mm */ let f = seen.get(k); if (!f) { f = new Float32Array(B); const arm = cap(i); let s = 0; for (let j = 0, m = near(i, arm); j < m; j++) { const q = Q[j], w = 1 / (D[j] + 2e-4); for (let e = 0; e < 4; e++) { const b = body.si[q * 4 + e], x = body.sw[q * 4 + e] * w; if (!x || b >= B) continue; f[arm ? b : ARM[b] ?? HIPS[b] ?? b] += x; s += x; } } if (s) for (let b = 0; b < B; b++) f[b] /= s; else f[3] = 1; seen.set(k, f); } full.set(f, i * B); }
  tune(id, P, full, B, part); 
  // what is hard or small moves as one
  const box = Array.from({ length: pc.n }, () => [9, 9, 9, -9, -9, -9, 0]); for (let i = 0; i < n; i++) { const q = box[pc.id[i]]; q[6]++; for (let k = 0; k < 3; k++) { q[k] = Math.min(q[k], P[i * 3 + k]); q[k + 3] = Math.max(q[k + 3], P[i * 3 + k]); } }
  const sum = box.map((q) => (Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) < 0.045 ? new Float32Array(B) : null)); for (let i = 0; i < n; i++) { const s = sum[pc.id[i]]; if (s) for (let b = 0; b < B; b++) s[b] += full[i * B + b] / box[pc.id[i]][6]; } for (let i = 0; i < n; i++) { const s = sum[pc.id[i]]; if (s) full.set(s, i * B); }
  for (let i = 0; i < n; i++) { const L = []; for (let b = 0; b < B; b++) if (full[i * B + b] > 0.004) L.push([full[i * B + b], b]); L.sort((a, b) => b[0] - a[0]); L.length = Math.min(4, L.length); const s = L.reduce((a, b) => a + b[0], 0) || 1; let left = 255; L.forEach(([w, b], e) => { const q = e === L.length - 1 ? left : Math.min(left, Math.round(w / s * 255)); si[i * 4 + e] = b; sw[i * 4 + e] = q; left -= q; }); }
  return { si, sw };
}
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function tune(id, P, F, B, part) {
  const n = P.length / 3, set = (i, L) => { F.fill(0, i * B, i * B + B); for (const [b, w] of L) F[i * B + b] += w; };
  for (let i = 0; i < n; i++) {
    if (part[i] !== 'cap') { const k = 1 - sm((P[i * 3 + 1] - 1.28) / 0.12); for (const c of [6, 10]) { const q = F[i * B + c] * k; F[i * B + c] -= q; F[i * B + 3] += q; } }   // below the shoulders nothing swings with the arms
    if (part[i] === 'sack') set(i, id === 'bp_waist' ? [[0, 0.5], [1, 0.5]] : [[X.sack, 1]]);                    // the sack hangs on its own bone, straps and belt go with the body …
    else if (part.sewn && part.sewn[i] > 0) { const k = part.sewn[i]; for (let b = 0; b < B; b++) F[i * B + b] *= 1 - k; F[i * B + X.sack] += k; }   // … but for the ends that are sewn to it
    else if (part[i] === 'link') set(i, [[P[i * 3] > 0 ? 6 : 10, 0.3], [3, 0.7]]);
    else if (part[i] === 'collar') set(i, [[3, 0.75], [4, 0.25]]);
    else if (part[i] === 'cap') { const o = P[i * 3] > 0 ? X.capL : X.capR, t = (part.tier ? part.tier[i] : 0), a = Math.max(0, Math.min(1.999, t)), k = Math.floor(a); set(i, [[o + k, 1 - (a - k)], [o + k + 1, a - k]]); }   // shoulder plates: three tiers on three bones, the padding below bends between them
  }
}
