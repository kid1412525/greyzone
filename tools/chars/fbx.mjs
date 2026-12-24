// Reads FBX files in Node with three.js (no browser): geometry, skin weights, skeleton, animation.
import fs from 'node:fs';
const noop = () => {}; globalThis.self ||= globalThis; globalThis.window ||= globalThis;
globalThis.document ||= { createElementNS: () => ({ addEventListener: noop, removeEventListener: noop, style: {}, set src(v) { /* textures are handled elsewhere */ } }), createElement: () => ({ getContext: () => null, style: {} }) };
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
export function loadFBX(file) { const b = fs.readFileSync(file), L = new FBXLoader(); const w = console.warn; console.warn = noop; try { return L.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); } finally { console.warn = w; } }
