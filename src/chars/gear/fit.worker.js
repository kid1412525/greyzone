import { dress } from './dress.js';
self.onmessage = (e) => {
  const { job, bare, pieces, most } = e.data;
  try { const r = dress(bare, pieces, most); self.postMessage({ job, r }, r.pieces.flatMap((q) => [q.p.buffer, q.n.buffer, q.uv.buffer, q.si.buffer, q.sw.buffer])); } catch (err) { self.postMessage({ job, error: String(err?.stack || err) }); }
};
