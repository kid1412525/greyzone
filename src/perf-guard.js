// Performance guard:
//  - detects which GPU the browser actually uses and warns if it is software / integrated
//  - in a raid, auto-lowers the quality preset when the frame rate stays low
//  - ?fps shows an FPS + GPU overlay
const toast = (m, k = 'info') => import('./ui/inventory-ui.js').then((x) => x.toast(m, k)).catch(() => {});

export function gpuName(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch (e) { return '?'; }
}

/** Plain name for messages: "ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, …)" → "Apple M2 Pro", "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x…) Direct3D11 …" → "NVIDIA GeForce RTX 3060". */
export function gpuLabel(g) {
  const m = /^ANGLE \([^,]+, (?:ANGLE Metal Renderer: )?([^,]+)/.exec(g);
  return (m ? m[1] : g).replace(/\s*\(0x[0-9a-f]+\)/i, '').replace(/\s+Direct3D.*$/i, '').trim();
}

/** AMD integrated graphics (not a discrete Radeon RX / Pro). */
export const isAmdIGPU = (g) => /radeon/i.test(g) && !/\b(rx|pro)\b/i.test(g) && /radeon\(tm\)\s*graphics|radeon graphics|\b\d{3}m\b|vega\s*\d*\s*graphics/i.test(g);

const ORDER = ['low', 'medium', 'high'];
const S = { acc: 0, n: 0, t: 0, warned: false, el: null, fps: 0, gpu: '' };

export function perfInit(game) {
  const g = S.gpu = gpuName(game.renderer);
  const isMac = /Mac/.test(navigator.platform || '');
  let msg = '';
  if (/swiftshader|basic render|llvmpipe|software/i.test(g)) {
    msg = 'グラボが使われていません（ソフトウェア描画）。ブラウザ設定の「グラフィック アクセラレーションを使用」をオンにして再起動してください';
  } else if (!isMac && /intel/i.test(g) && !/arc/i.test(g)) {
    msg = 'CPU内蔵GPU（Intel）で描画中です。Windows の設定 → ディスプレイ → グラフィック でブラウザを「高パフォーマンス」にするか、モニターをグラボ側の端子につないでください';
  } else if (!isMac && isAmdIGPU(g)) {   // Ryzen laptops (780M / 680M / Vega …): the browser often stays on the iGPU instead of the GeForce / Radeon RX
    msg = 'CPU内蔵GPU（AMD Radeon 内蔵）で描画中です。Windows の設定 → システム → ディスプレイ → グラフィック でブラウザを「高パフォーマンス」にしてブラウザを再起動してください';
  }
  if (msg) setTimeout(() => toast(`${msg}（使用中: ${gpuLabel(g)}）`, 'bad'), 2500);
  console.info('[GREYZONE] GPU:', g);
  if (/[?&]fps\b/.test(location.search)) {
    const el = S.el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:9999;font:11px monospace;color:#9f9;background:#000a;padding:3px 6px;pointer-events:none;white-space:pre';
    document.body.appendChild(el);
  }
}

/** Call every frame with the raw (unclamped) frame time. */
export function perfTick(game, rawDt, inRaid) {
  S.acc += rawDt; S.n++;
  if (S.acc < 1) return;
  S.fps = S.n / S.acc; S.acc = 0; S.n = 0;
  if (S.el) S.el.textContent = `${S.fps.toFixed(0)} FPS  ${game.settings?.quality}\n${S.gpu}`;
  if (!inRaid || game.settings?.autoQuality === false) { S.t = 0; return; }
  S.t = S.fps < 40 ? S.t + 1 : 0;
  if (S.t >= 5) {   // 5 straight seconds under 40 fps → step the preset down
    S.t = -10;     // give the new preset time to settle
    if (!game.audio?.lite) import('./settings.js').then((m) => { if (m.prefs.audioQ === 'auto') game.audio?.setLite?.(true); }).catch(() => {});   // heavy frame → lighten the audio too (音質「自動」)
    const i = ORDER.indexOf(game.settings.quality);
    if (i > 0) {
      const q = ORDER[i - 1];
      game.applySettings({ ...game.settings, quality: q });
      toast(`動作が重いため画質を「${q === 'low' ? '低' : '中'}」に下げました（設定で変更可）`, 'info');
    } else if (!S.warned) {
      S.warned = true;
      toast(`画質「低」でも重い状態です（使用中のGPU: ${gpuLabel(S.gpu)}）`, 'bad');
    }
  }
}
