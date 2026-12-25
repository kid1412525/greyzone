// ============================================================
// GREYZONE — the drawn item pictures (weapon-thumbs.js) kept in the browser (IndexedDB), so that the next visit
// shows them from the first frame. They belong to one build: the entry script's hashed file name is the version,
// pictures of any other build are thrown away. In development (no hash) nothing is kept.
// ============================================================
const VER = typeof document === 'undefined' ? '' : (/assets\/([\w-]+)\.js/.exec(document.querySelector('script[type=module][src]')?.src || '') || [])[1] || '';
const MAX = 700, MIN_BYTES = 1200;      // smaller than that is an empty picture
let db = null, count = 0;
const open = () => new Promise((res) => {
  if (!VER || typeof indexedDB === 'undefined') { res(null); return; }
  try { const q = indexedDB.open('gz-icons', 1); q.onupgradeneeded = () => q.result.createObjectStore('i'); q.onsuccess = () => res(q.result); q.onerror = q.onblocked = () => res(null); } catch { res(null); }
});
/** Resolves with [[key, blob], …] of this build. */
export const storedIcons = async () => {
  db = await open(); if (!db) return [];
  return new Promise((res) => {
    const out = [], old = [];
    try {
      const st = db.transaction('i', 'readwrite').objectStore('i'), q = st.openCursor();
      q.onsuccess = () => { const c = q.result; if (!c) { count = out.length; res(count > MAX ? [] : out); if (count > MAX) { st.clear(); count = 0; } return; } const k = String(c.key); if (k.startsWith(VER + '|')) out.push([k.slice(VER.length + 1), c.value]); else old.push(c.delete()); c.continue(); };
      q.onerror = () => res([]);
    } catch { res([]); }
  });
};
export const storeIcon = (k, blob) => { if (!db || !(blob?.size > MIN_BYTES) || count > MAX) return; try { db.transaction('i', 'readwrite').objectStore('i').put(blob, `${VER}|${k}`); count++; } catch { db = null; } };
