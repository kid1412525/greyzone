// node-world.mjs — builds the space base in Node (stubbed DOM, no renderer) for the offline tools: light volume, checks.
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
registerHooks({ load(url, c, next) { if (/\.(css|png|webp|jpg|svg|glb|json\?.*|hdr)(\?.*)?$/.test(url)) return { format: 'module', source: 'export default ""', shortCircuit: true }; return next(url, c); } });
const noop = () => {}, ctx = () => new Proxy({ canvas: null }, { get(t, k) { if (k in t) return t[k]; if (k === 'measureText') return (s) => ({ width: String(s).length * 20, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 5, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 20 }); if (/^create(Linear|Radial|Conic)Gradient$/.test(k)) return () => ({ addColorStop: noop }); if (k === 'createPattern') return () => ({}); if (k === 'getImageData' || k === 'createImageData') return (a, b, c, d) => { const w = d === undefined ? a : c, h = d === undefined ? b : d; return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }; return noop; }, set(t, k, v) { t[k] = v; return true; } });
const el = (tag) => ({ tagName: tag, style: {}, width: 1, height: 1, getContext() { return this._c ||= ctx(); }, addEventListener: noop, removeEventListener: noop, appendChild: noop, setAttribute: noop, toDataURL: () => '', classList: { add: noop, remove: noop } });
Object.assign(globalThis, { window: globalThis, location: { search: '', href: 'http://localhost/', pathname: '/' }, addEventListener: noop, requestAnimationFrame: (f) => setTimeout(f, 16), localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, createImageBitmap: async () => el('img'),
  document: { createElement: el, createElementNS: (_, t) => el(t), addEventListener: noop, body: el('body'), querySelector: () => null, getElementById: () => null, documentElement: el('html'), fonts: { ready: Promise.resolve(), load: async () => [] } },
  Image: class { constructor() { return el('img'); } }, OffscreenCanvas: class { constructor(w, h) { const e = el('canvas'); e.width = w; e.height = h; return e; } } });

/** → { boxes: [{ x0, y0, z0, x1, y1, z1, mat }], zones, K, w, terrain } */
export async function buildWorld({ low = false } = {}) {
  const imp = (f) => import('file://' + SRC + f), T = await import('file://' + SRC + '../node_modules/three/build/three.module.js');
  const { spaceMats } = await imp('maps/space-mat.js'), { SpaceKit } = await imp('maps/space-kit.js'); await imp('maps/space-sect.js'); await imp('maps/space-decor.js');
  const { buildBase } = await imp('maps/space-base.js'), { furnish } = await imp('maps/space-rooms.js'), { dress } = await imp('maps/space-dress.js'), terrain = await imp('maps/space-terrain.js'), { SpaceRuntime } = await imp('maps/space-rt.js'), { buildYard } = await imp('maps/space-yard.js');
  const boxes = [], w = { quality: { pbr: !low }, half: 130, loot: [], pois: [], spawns: [], cover: [], windows: [], objects: new T.Scene(), scene: new T.Scene(), rocks: { list: [], add: noop }, wx: {}, sheets: [], mounds: [], doors: [], ladders: [], botSpawns: [], keyDoors: [], lights: [], glass: [], lockedRooms: [], M: new Proxy({}, { get: () => new T.MeshStandardMaterial() }),
    B(x0, y0, z0, x1, y1, z1, mat, o = {}) { const b = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), mat: mat || 'concrete', noBullet: !!o?.noBullet }; if (o?.collide !== false) boxes.push(b); return b; },
    wall(axis, fixed, a0, a1, y0, h, t, mat, openings = [], o = {}) { const ops = openings.map((p) => ({ a: p.at - p.w / 2, b: p.at + p.w / 2, y0: y0 + (p.y0 ?? 0), y1: y0 + (p.y1 ?? 2.2) })).sort((p, q) => p.a - q.a), seg = (s0, s1, u, v) => { if (s1 - s0 < 0.01 || v - u < 0.01) return; if (axis === 'x') this.B(s0, u, fixed - t / 2, s1, v, fixed + t / 2, mat, o); else this.B(fixed - t / 2, u, s0, fixed + t / 2, v, s1, mat, o); }; let cur = a0; for (const p of ops) { seg(cur, p.a, y0, y0 + h); seg(p.a, p.b, y0, p.y0); seg(p.a, p.b, p.y1, y0 + h); cur = p.b; } seg(cur, a1, y0, y0 + h); return []; },
    lootAt(type, x, y, z, rot) { const l = { type, x, y, z, rot }; this.loot.push(l); return l; } };
  w.phys = { boxes, groundAt: terrain.spaceHeight, raycast: () => null, addBox: (...b) => w.B(...b), removeBox: noop, los: () => true, blocked: () => false, near: () => [] };
  const wp = new Proxy(w, { get(t, k) { if (k in t) return t[k]; return typeof k === 'symbol' ? undefined : noop; } }), K = new SpaceKit(wp, spaceMats(w.quality)); K.low = low; const rt = new SpaceRuntime(wp); w.rt = rt;
  buildBase(wp, K, rt); buildYard(wp, K, rt); furnish(wp, K, rt); dress(wp, K); const thin = new Set(K.thin || []);
  return { K, w, T, terrain, zones: K.zones, boxes: boxes.filter((b) => !thin.has(b) && !b.noBullet) };
}
