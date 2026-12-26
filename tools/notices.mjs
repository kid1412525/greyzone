// Notices on the walls (docs/duet/posters/*.svg) → public/textures/notices/<map>.webp + the cells of src/maps/notices-cells.js.
//   node tools/notices.mjs
// Each sheet is drawn once, aged a little (yellowed edges, folds, a stain, faded colours) and packed into one picture per map.
import fs from 'node:fs';
import { chromium } from 'playwright';
const O = 'public/textures/notices/', L = ['docs/duet/posters/', 'docs/duet/posters2/'].flatMap((D) => JSON.parse(fs.readFileSync(D + 'posters.json', 'utf8')).map((q) => ({ ...q, D }))), W = 2048, cells = {};
fs.mkdirSync(O, { recursive: true });
const b = await chromium.launch(), p = await b.newPage();
for (const map of [...new Set(L.map((q) => q.map))]) {
  const own = L.filter((q) => q.map === map).sort((a, c) => c.h - a.h || a.file.localeCompare(c.file)); let x = 0, y = 0, row = 0;
  for (const q of own) { if (x + q.w > W) { x = 0; y += row + 8; row = 0; } q.x = x; q.y = y; x += q.w + 8; row = Math.max(row, q.h); }
  const H = Math.ceil((y + row) / 4) * 4;
  const url = await p.evaluate(async ({ own, W, H }) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#cfc8b4'; g.fillRect(0, 0, W, H);
    let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const q of own) {
      const i = new Image(); i.src = 'data:image/svg+xml;base64,' + q.svg; await i.decode(); g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); g.translate(q.x, q.y);
      g.drawImage(i, 0, 0, q.w, q.h); s = 7 + q.x * 31 + q.y * 17 + q.w;
      g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(170,158,128,.16)'; g.fillRect(0, 0, q.w, q.h);                         // sun and years take the colour out
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#efe7d3'; g.fillRect(0, 0, q.w, q.h);
      for (const [x0, y0, x1, y1] of [[0, 0, 70, 0], [q.w, 0, q.w - 70, 0], [0, 0, 0, 70], [0, q.h, 0, q.h - 90]]) { const e = g.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, 'rgba(150,122,78,.38)'); e.addColorStop(1, 'rgba(150,122,78,0)'); g.fillStyle = e; g.fillRect(0, 0, q.w, q.h); }
      for (let k = 0; k < 5; k++) { const X = R() * q.w, Y = R() * q.h, r = 30 + R() * 110, e = g.createRadialGradient(X, Y, r * 0.2, X, Y, r); e.addColorStop(0, `rgba(140,110,66,${0.06 + R() * 0.12})`); e.addColorStop(0.92, `rgba(130,98,58,${0.08 + R() * 0.12})`); e.addColorStop(1, 'rgba(130,98,58,0)'); g.fillStyle = e; g.fillRect(0, 0, q.w, q.h); }
      g.globalCompositeOperation = 'source-over';
      for (const [a, t] of [[0, 0.5], [1, 0.5]]) if (R() < 0.75) { const P = (a ? q.h : q.w) * (t + (R() - 0.5) * 0.02); for (const [o, col] of [[0, 'rgba(255,252,240,.42)'], [1.6, 'rgba(60,48,30,.20)']]) { g.fillStyle = col; if (a) g.fillRect(0, P + o, q.w, 1.5); else g.fillRect(P + o, 0, 1.5, q.h); } }      // folds
      for (let k = 0; k < 90; k++) { g.fillStyle = R() < 0.6 ? `rgba(70,58,40,${0.1 + R() * 0.3})` : `rgba(240,234,218,${0.2 + R() * 0.4})`; const z = 0.6 + R() ** 4 * 3; g.fillRect(R() * q.w, R() * q.h, z, z * (0.6 + R())); }
      for (const [X, Y] of [[14, 14], [q.w - 14, 14], [14, q.h - 14], [q.w - 14, q.h - 14]]) { g.fillStyle = 'rgba(110,70,36,.45)'; g.beginPath(); g.arc(X + 1, Y + 3, 9, 0, 7); g.fill(); g.fillStyle = '#8d9091'; g.beginPath(); g.arc(X, Y, 6, 0, 7); g.fill(); g.fillStyle = '#c9cccb'; g.beginPath(); g.arc(X - 1.5, Y - 1.5, 2.4, 0, 7); g.fill(); }      // drawing pins and their rust
      g.restore();
    }
    return c.toDataURL('image/webp', 0.86);
  }, { own: own.map((q) => ({ ...q, svg: fs.readFileSync(q.D + q.file).toString('base64') })), W, H });
  const d = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(O + map + '.webp', d); console.log(map, W, H, (d.length / 1024).toFixed(0) + ' KB');
  cells[map] = { w: W, h: H, at: Object.fromEntries(own.map((q) => [q.file.replace(/^[a-z]+_|\.svg$/g, ''), [q.x, q.y, q.w, q.h]])) };
}
await b.close();
fs.writeFileSync('src/maps/notices-cells.js', '// made by tools/notices.mjs: where each sheet lies in public/textures/notices/<map>.webp [x, y, width, height]\nexport const CELLS = ' + JSON.stringify(cells) + ';\n');
