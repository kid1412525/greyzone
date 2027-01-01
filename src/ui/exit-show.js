// 生還した時の有料の演出。リザルト画面の上に数秒だけ描く。操作は邪魔しない。
const STYLE = {
  flare: { colors: ['#ff5a3a', '#ffb060'], bursts: 5, n: 50 },
  fireworks: { colors: ['#ff5a7a', '#5ac8ff', '#ffe066', '#8fe07a', '#c79bff'], bursts: 14, n: 90 },
  gold: { colors: ['#ffd66b', '#fff1b8', '#e2a93a'], bursts: 22, n: 110 },
};
export function playExitShow(show) {
  const st = STYLE[show?.id];
  if (!st || typeof document === 'undefined') return;
  const cv = document.createElement('canvas');
  cv.className = 'gz-exit-show';
  const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4000';
  document.body.appendChild(cv);
  const c = cv.getContext('2d');
  if (!c) { cv.remove(); return; }
  const parts = [], LIFE = 5.5;
  for (let b = 0; b < st.bursts; b++) {
    const x = W * (0.1 + 0.8 * Math.random()), y = H * (0.12 + 0.4 * Math.random()), at = (b / st.bursts) * 3, col = st.colors[b % st.colors.length];
    for (let i = 0; i < st.n; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 220) * (H / 800);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, at, col, r: 1.2 + Math.random() * 1.8, life: 1.2 + Math.random() * 1.1 });
    }
  }
  let t0 = null;
  const step = (now) => {
    t0 ??= now;
    const t = (now - t0) / 1000;
    c.clearRect(0, 0, W, H);
    for (const p of parts) {
      const a = t - p.at;
      if (a < 0 || a > p.life) continue;
      const drag = (1 - Math.exp(-2.2 * a)) / 2.2;
      c.globalAlpha = 1 - a / p.life; c.fillStyle = p.col;
      c.beginPath(); c.arc(p.x + p.vx * drag, p.y + p.vy * drag + 40 * a * a, p.r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = Math.max(0, Math.min(1, 4.5 - t)); c.fillStyle = st.colors[0]; c.textAlign = 'center';
    c.font = '700 26px "Noto Sans JP", sans-serif'; c.fillText(show.name, W / 2, H * 0.09);
    if (t < LIFE && cv.isConnected) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
