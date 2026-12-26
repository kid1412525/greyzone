// three.js を入れずに src/ の本物のモジュールを Node で読み込むための代役。Vector3 だけは計算できる物、ほかは何もしない物。
import { registerHooks } from 'node:module'; import fs from 'node:fs';
const N = JSON.parse(fs.readFileSync(new URL('./names.json', import.meta.url)));
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } copy(v) { return this.set(v.x, v.y, v.z); } clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); } sub(v) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); } subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  multiplyScalar(s) { return this.set(this.x * s, this.y * s, this.z * s); } divideScalar(s) { return this.multiplyScalar(1 / s); } addScaledVector(v, s) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } lengthSq() { return this.dot(this); } length() { return Math.sqrt(this.lengthSq()); } normalize() { return this.divideScalar(this.length() || 1); }
  crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); } distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); } distanceToSquared(v) { return this.distanceTo(v) ** 2; }
  lerp(v, k) { return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k); }
}
for (const k of ['applyQuaternion', 'applyMatrix4', 'applyEuler', 'applyAxisAngle', 'transformDirection', 'setFromMatrixPosition', 'setFromMatrixColumn', 'fromArray', 'project', 'unproject', 'negate', 'setScalar', 'min', 'max', 'multiply', 'lerpVectors', 'setLength', 'clampLength', 'addVectors']) Vector3.prototype[k] = function () { return this; };   // 読み込みのためだけ。再現では使わない
Vector3.prototype.toArray = function () { return [this.x, this.y, this.z]; };
globalThis.__V3 = Vector3;
const S = `const P=new Proxy(function(){}, {get:(t,k)=>k==='loadAsync'?()=>new Promise(()=>{}):k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:k==="then"?undefined:P,apply:()=>P,construct:()=>P,set:()=>true});`;
registerHooks({ resolve(s, c, n) { return s.startsWith('three') ? { url: 'stub:' + s, shortCircuit: true } : n(s, c); },
  load(u, c, n) { if (u.split('?')[0].endsWith('.css')) return { format: 'module', shortCircuit: true, source: 'export default 1' }; if (!u.startsWith('stub:')) return n(u, c);
    return { format: 'module', shortCircuit: true, source: S + (N[u.slice(5)] || []).map((x) => x === 'Vector3' ? 'export const Vector3=globalThis.__V3;' : x === 'Pass' ? 'export class Pass{constructor(){this.uniforms={}}};' : `export const ${x}=P;`).join('') + 'export default P;' }; } });
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = v; }, removeItem(k) { delete this._[k]; } };
{ const f = () => U; const U = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' ? 0 : k === 'matches' ? false : k === 'search' || k === 'href' || k === 'userAgent' ? '' : U, apply: f, construct: f, set: () => true, has: () => true });
  for (const k of ['document', 'window', 'location', 'matchMedia', 'addEventListener', 'requestAnimationFrame', 'Image', 'Audio', 'ResizeObserver', 'MutationObserver', 'CustomEvent', 'HTMLElement', 'dispatchEvent', 'sessionStorage']) if (!(k in globalThis)) globalThis[k] = U; }
