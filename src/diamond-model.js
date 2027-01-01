// ダイヤモンド「紅涙」の立体（ブリリアントカット）。面は素の数の配列で持つので、画面の上の2D描画（ui/diamond-fx.js）と three.js（展示）で同じ形を使う。
// 半径 1、上の面（テーブル）y=+0.36、胴回り y=0、下の頂点 y=-0.85。
const P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const STEP = Math.PI / 4;

function build() {
  const T = [], S = [], M = [], G = [], tri = [];
  for (let i = 0; i < 8; i++) { T.push(P(0.55, i * STEP, 0.36)); S.push(P(0.78, (i + 0.5) * STEP, 0.22)); M.push(P(0.47, (i + 0.5) * STEP, -0.42)); }
  for (let j = 0; j < 16; j++) G.push(P(1, j * STEP / 2, 0));
  const C = [0, -0.85, 0];
  for (let i = 1; i < 7; i++) tri.push([T[0], T[i], T[i + 1]]);
  for (let i = 0; i < 8; i++) {
    const n = (i + 1) % 8, p = (i + 7) % 8, g = 2 * i;
    tri.push([T[i], T[n], S[i]], [T[i], S[p], G[g]], [T[i], G[g], S[i]]);   // star / kite
    tri.push([S[i], G[g], G[g + 1]], [S[i], G[g + 1], G[(g + 2) % 16]]);   // upper girdle
    tri.push([C, M[p], G[g]], [C, G[g], M[i]]);                            // pavilion mains
    tri.push([M[i], G[g], G[g + 1]], [M[i], G[g + 1], G[(g + 2) % 16]]);   // lower halves
  }
  // 表が外を向くように回り順をそろえる
  return tri.map(([a, b, c]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1] + 0.4) + n[2] * (a[2] + b[2] + c[2]);
    return out < 0 ? [a, c, b] : [a, b, c];
  });
}
export const FACETS = build();

/** three.js の形（面ごとの法線 = 反射がくっきり切り替わる）。 */
export function brilliantGeometry(THREE, radius = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(FACETS.flat(2).map((v) => v * radius), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(FACETS.length * 6), 2));   // 展示のまとめ描きは uv もそろっている必要がある
  g.computeVertexNormals();
  return g;
}
