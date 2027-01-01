// The papers of 酒処 かすみ (docs/duet/tavern/*.svg: 24 menu strips, the menu sheet, the blackboard) → public/textures/tavern/papers.webp. One picture, with alpha (two strips are torn).
//   node tools/tavern-paper.mjs        layout: src/maps/tavern-paper.js
import fs from 'node:fs';
import { chromium } from 'playwright';
const D = 'docs/duet/tavern/', O = 'public/textures/tavern/', L = JSON.parse(fs.readFileSync(D + 'tavern.json', 'utf8')).filter((q) => q.type !== 'harigami'), W = 1536, H = 1792; let n = 0;
for (const q of L) Object.assign(q, q.type === 'tanzaku' ? { x: (n % 12) * 128, y: (n++ / 12 | 0) * 512, w: 128, h: 512 } : q.type === 'shinagaki' ? { x: 0, y: 1024, w: 576, h: 768 } : { x: 576, y: 1024, w: 512, h: 768 }, { svg: fs.readFileSync(D + q.file).toString('base64') });
fs.mkdirSync(O, { recursive: true }); const b = await chromium.launch(), p = await b.newPage();
const url = await p.evaluate(async ({ L, W, H }) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const q of L) {
    const i = new Image(); i.src = 'data:image/svg+xml;base64,' + q.svg; await i.decode(); g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); g.translate(q.x, q.y); g.drawImage(i, 0, 0, q.w, q.h); g.globalCompositeOperation = 'source-atop';
    if (q.type !== 'kokuban') {      // years over a grill: browner towards the top, a little fat, the odd ring
      const e = g.createLinearGradient(0, 0, 0, q.h); e.addColorStop(0, 'rgba(120,82,38,.26)'); e.addColorStop(0.5, 'rgba(140,104,58,.10)'); e.addColorStop(1, 'rgba(120,88,48,.16)'); g.fillStyle = e; g.fillRect(0, 0, q.w, q.h);
      for (let k = 0; k < 7; k++) { const X = R() * q.w, Y = R() * q.h, r = q.w * (0.03 + 0.16 * R() ** 2), f = g.createRadialGradient(X, Y, 0, X, Y, r); f.addColorStop(0, `rgba(104,72,34,${0.08 + 0.14 * R()})`); f.addColorStop(0.8, `rgba(104,72,34,${0.06 + 0.10 * R()})`); f.addColorStop(1, 'rgba(104,72,34,0)'); g.fillStyle = f; g.fillRect(X - r, Y - r, 2 * r, 2 * r); }
      for (const X of q.type === 'tanzaku' ? [q.w / 2] : [16, q.w - 16]) { g.fillStyle = 'rgba(70,42,20,.5)'; g.beginPath(); g.arc(X + 0.8, 14, 4.6, 0, 7); g.fill(); g.fillStyle = '#a5803c'; g.beginPath(); g.arc(X, 12.4, 3.8, 0, 7); g.fill(); g.fillStyle = '#dcc07c'; g.beginPath(); g.arc(X - 1, 11.4, 1.4, 0, 7); g.fill(); }      // brass drawing pins
    } g.restore();
  } return c.toDataURL('image/webp', 0.88);
}, { L, W, H }); await b.close(); const d = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(O + 'papers.webp', d); console.log(W, H, (d.length / 1024).toFixed(0) + ' KB');
