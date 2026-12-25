// ============================================================
// GREYZONE — downloads a map wants before its first frame (textures / models that are not part of the code).
// A map registers PRELOADERS.<id> = () => Promise; the map selection starts it as soon as the map is picked, and the
// deploy waits for it a few seconds at most (late assets still attach when they arrive).
// ============================================================
export const PRELOADERS = {};
const running = {};
export function preloadMap(id) { if (!PRELOADERS[id]) return null; return (running[id] ||= Promise.resolve().then(PRELOADERS[id]).catch((e) => { console.warn('[preload]', id, e); running[id] = null; })); }
export async function awaitMap(id, ms = 9000) { const p = preloadMap(id); if (p) await Promise.race([p, new Promise((r) => setTimeout(r, ms))]); }
