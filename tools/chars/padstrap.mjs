// The strap over a soft shoulder pad moves with the pad below it, not with the arm (it came through the pad in splinters when the arm was bent): node tools/chars/padstrap.mjs   (after gear.mjs and fur.mjs; changes gear.bin in place, may be repeated)
import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../public/models/chars'), J = JSON.parse(fs.readFileSync(OUT + '/chars.json')), b = fs.readFileSync(OUT + '/gear.bin'), B = new Uint8Array(b).buffer;
for (const [name, part] of Object.entries(J.parts)) if (/^sp_/.test(name)) for (const L of part.l) {
  const q = new Uint16Array(B, L.o[0], L.v * 3), z = new Uint8Array(B, L.o[1], L.v * 4), si = new Uint8Array(B, L.o[3], L.v * 4), sw = new Uint8Array(B, L.o[4], L.v * 4), P = (v) => [0, 1, 2].map((k) => L.lo[k] + q[v * 3 + k] / 65535 * L.sz[k]), Z = (v) => z[v * 4 + 3] & 15, pad = [], tape = [];
  for (let v = 0; v < L.v; v++) (Z(v) === 2 ? tape : pad).push([v, P(v)]);
  let n = 0; for (const [v, p] of tape) { let best = 0.022, at = -1; for (const [w, r] of pad) { const d = Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]); if (d < best) { best = d; at = w; } } if (at < 0) continue; n++; for (let k = 0; k < 4; k++) { si[v * 4 + k] = si[at * 4 + k]; sw[v * 4 + k] = sw[at * 4 + k]; } }
  console.log(name, 'tape', tape.length, 'pad', pad.length, 'moved', n);
}
fs.writeFileSync(OUT + '/gear.bin', new Uint8Array(B));
