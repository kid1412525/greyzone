// The pictures of all items with a model → public/icons/<id>.<hash>.webp + src/ui/icon-files.js.
//   node tools/icons.mjs          draw them (after a gun, part, blade or prop has changed)
//   node tools/icons.mjs add 正規表現   ID が合う品だけを描いて足す（ほかの絵はそのまま）。公開前の専用パーツ（src/master-flag.js）も描ける
//   node tools/icons.mjs check    "icons are up to date" or exit 1
import { createHash } from 'crypto'; import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { chromium } from 'playwright';
const root = path.resolve(import.meta.dirname, '..'), dir = path.join(root, 'public/icons'), list = path.join(root, 'src/ui/icon-files.js'), h = (b) => createHash('sha1').update(b).digest('hex').slice(0, 8);
const models = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'gear' ? [] : models(path.join(d, e.name))) : e.name.endsWith('.glb') ? [path.join(d, e.name)] : [])).sort();
const src = h([...models(path.join(root, 'public/models')).filter((f) => !/arm/.test(path.basename(f))).map((f) => path.basename(f) + h(fs.readFileSync(f))), ...['src/item-props.js', 'src/ui/studio.js'].map((f) => h(fs.readFileSync(path.join(root, f))))].join());
if (process.argv[2] === 'check') { const ok = fs.readFileSync(list, 'utf8').includes(`ICON_SRC = '${src}'`); console.log(ok ? 'icons are up to date' : 'icons are OLD: node tools/icons.mjs'); process.exit(ok ? 0 : 1); }
const sv = await createServer({ root, server: { port: 5790 + Math.floor(Math.random() * 9), hmr: false, watch: null }, logLevel: 'error' }); await sv.listen();
const b = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
const only = process.argv[2] === 'add' ? process.argv[3] : '';
if (only) await p.route(/\/src\/master-flag\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const MASTER_LIVE = true; export const heldModel = () => false;' }));
try {
  await p.addInitScript(() => { window.__gzBake = true; }); await p.goto(sv.resolvedUrls.local[0] + '?test'); await p.waitForFunction(() => window.game?.hideout, null, { timeout: 90000 });
  const L = await p.evaluate(async (only) => { const M = await import('/src/weapon-models.js'), T = await import('/src/ui/weapon-thumbs.js'); await M.preloadWeaponModels(); await document.fonts?.ready; return T.bakeIcons(0.86, only ? new RegExp(only) : null); }, only);
  fs.mkdirSync(dir, { recursive: true });   // the old pictures stay: a page left open since the last release still asks for them
  const old = fs.readFileSync(list, 'utf8'), F = JSON.parse(/ICON_FILES = (\{[^}]*\})/.exec(old)[1]); if (!only) for (const k in F) if (!/^(ar|hm|rig|bp)_/.test(k)) delete F[k];   /* the gear pictures come from tools/gear/pack.mjs */ let n = 0;
  for (const [id, u] of L) { const d = Buffer.from(u.split(',')[1], 'base64'); if (d.length < 300) console.log('EMPTY?', id, d.length); F[id] = h(d); n += d.length; fs.writeFileSync(path.join(dir, `${id}.${F[id]}.webp`), d); }
  fs.writeFileSync(list, old.replace(/ICON_SRC = '.*'/, only ? '$&' : `ICON_SRC = '${src}'`).replace(/ICON_FILES = \{[^}]*\}/, `ICON_FILES = ${JSON.stringify(F)}`)); console.log(L.length, 'pictures', (n / 1e6).toFixed(2), 'MB');
} finally { await b.close(); await sv.close(); }
process.exit(0);
