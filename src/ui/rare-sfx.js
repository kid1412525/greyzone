// 金・赤の品とダイヤの取得音（public/audio/rare_*、作り方と出典は tools/audio/dia.py）。UI の音量・消音に従う。演出オフなら鳴らさない。
import { prefs } from '../settings.js';

const LEVEL = { rare_dia_found: 0.5, rare_dia_home: 0.5, rare_take4: 0.22, rare_take5: 0.26 };   // 大きくしない
const cache = new Map();

export function playRare(audio, name) {
  const ctx = audio?.ctx;
  if (!ctx || !audio.ui || !prefs.rareFx) return;
  let buf = cache.get(name);
  if (!buf) {
    const ext = globalThis.document?.createElement('audio').canPlayType('audio/ogg; codecs=opus') ? 'ogg' : 'm4a';
    buf = fetch(`${import.meta.env.BASE_URL}audio/${name}.${ext}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a));
    cache.set(name, buf);
    buf.catch(() => cache.delete(name));
  }
  buf.then((b) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.value = LEVEL[name] ?? 0.25;
    s.connect(g); g.connect(audio.ui); s.start();
  }).catch((e) => console.warn('[rare-sfx]', name, e));
}
