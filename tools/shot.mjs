#!/usr/bin/env node
// Headless screenshot + console-error checker for the game.
// Usage: node tools/shot.mjs [--url http://localhost:5174/] [--out DIR] [--wait 6000]
//                            [--start] [--actions '<json array>'] [--headed]
// Touch (GZ_TOUCH=1): {"tap":[x,y],"hold":ms?} {"drag":[x1,y1,x2,y2],"ms":600,"hold":ms?}  (1 finger, CDP touch events)
//          {"tapsel":"css","text":"含む文字"}  (要素の中心をタップ)
//          {"tstart":[[x,y],...]} {"tmove":[[x,y],...]} {"tend":1}  (multi-touch: finger i = index; tend lifts all)
// Actions: {"key":"KeyW","down":1500} {"click":"left"|"right","hold":ms?} {"press":"KeyF"}
//          {"wait":500} {"shot":"name"} {"eval":"js expression"} {"move":[dx,dy]}
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { takeSlot } from './slot.mjs';

const args = process.argv.slice(2);
const opt = {
  url: 'http://localhost:5174/',
  out: '/private/tmp/claude-501/s/760798487519/scratchpad/shots',
  wait: 6000,
  start: false,
  actions: null,
  headed: false,
};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--url') opt.url = args[++i];
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--wait') opt.wait = Number(args[++i]);
  else if (a === '--start') opt.start = true;
  else if (a === '--headed') opt.headed = true;
  else if (a === '--actions') opt.actions = args[++i];
  else { console.error(`Unknown arg: ${a}`); process.exit(2); }
}

let actions = [];
if (opt.actions) {
  try {
    actions = JSON.parse(opt.actions);
    if (!Array.isArray(actions)) throw new Error('actions must be a JSON array');
  } catch (e) { console.error('Bad --actions JSON:', e.message); process.exit(2); }
}

fs.mkdirSync(opt.out, { recursive: true });
const shots = [];
const logs = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5) + 's';

await takeSlot();   // at most GZ_SLOTS (2) test browsers at a time on this machine
const browser = await chromium.launch({
  headless: !opt.headed,
  // GPU (Metal) by default — far less CPU than SwiftShader. GZ_GL=swiftshader forces the software path.
  args: [
    ...(process.env.GZ_GL === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal']),
    '--use-gl=angle',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--enable-gpu',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
// GZ_TOUCH=1 → スマホ相当 (844×390, DPR 2, isMobile + hasTouch)。GZ_PORTRAIT=1 で縦向き (390×844)
const TOUCH = !!process.env.GZ_TOUCH;
const context = await browser.newContext(TOUCH
  ? { viewport: process.env.GZ_PORTRAIT ? { width: 390, height: 844 } : { width: Number(process.env.GZ_W || 844), height: Number(process.env.GZ_H || 390) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }
  : { viewport: { width: Number(process.env.GZ_W || 1280), height: Number(process.env.GZ_H || 720) }, deviceScaleFactor: 1 });
const page = await context.newPage();

const NOISE = /GPU stall due to ReadPixels|GL Driver Message/;
const HEADLESS_ONLY = /pointer lock|requestPointerLock|PointerLock/i;
page.on('console', (m) => {
  if (NOISE.test(m.text())) return; // SwiftShader perf chatter
  const loc = m.location();
  const where = loc && loc.url ? ` (${loc.url.replace(/^https?:\/\/[^/]+/, '')}:${loc.lineNumber})` : '';
  logs.push({ t: stamp(), type: m.type(), text: m.text() + (m.type() === 'error' ? where : '') });
});
page.on('pageerror', (e) => {
  const text = e.stack || e.message || String(e);
  // Pointer lock cannot be acquired in headless Chromium: report as a warning, not an error.
  logs.push({ t: stamp(), type: HEADLESS_ONLY.test(text) ? 'headless-warn' : 'pageerror', text });
});
page.on('requestfailed', (r) => logs.push({ t: stamp(), type: 'requestfailed', text: `${r.url()} ${r.failure()?.errorText ?? ''}` }));
page.on('response', (r) => { if (r.status() >= 400) logs.push({ t: stamp(), type: 'http' + r.status(), text: r.url() }); });
page.on('crash', () => logs.push({ t: stamp(), type: 'crash', text: 'Page crashed' }));

async function shot(name) {
  const file = path.join(opt.out, `${name}.png`);
  try {
    await page.screenshot({ path: file, timeout: 30000 });
    shots.push(file);
    console.log(`[shot] ${file}`);
  } catch (e) {
    logs.push({ t: stamp(), type: 'tool-error', text: `screenshot ${name} failed: ${e.message}` });
  }
}

let cdp = null;
let touches = [];
async function sendTouch(type) {
  cdp ||= await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((t, i) => ({ x: t[0], y: t[1], id: i + 1, radiusX: 8, radiusY: 8, force: 1 })) });
}
async function touchDo(step) {
  if (step.tapsel) {   // CSS セレクタの要素の中心をタップ ("text" 指定で innerText が一致する要素を選ぶ)
    const c = await page.evaluate(([sel, text]) => {
      const els = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && (!text || e.innerText.includes(text)));
      const e = els[0]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
    }, [step.tapsel, step.text || '']);
    if (!c) { logs.push({ t: stamp(), type: 'tool-warn', text: `tapsel not found: ${step.tapsel} ${step.text || ''}` }); return; }
    step = { tap: c, hold: step.hold };
  }
  if (step.tap) {
    touches = [step.tap]; await sendTouch('touchStart'); await sleep(step.hold ?? 70); touches = []; await sendTouch('touchEnd');
  } else if (step.drag) {
    const [x1, y1, x2, y2] = step.drag, ms = step.ms ?? 500, n = Math.max(4, Math.round(ms / 16));
    touches = [[x1, y1]]; await sendTouch('touchStart');
    for (let i = 1; i <= n; i++) { touches = [[x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]]; await sendTouch('touchMove'); await sleep(ms / n); }
    if (step.hold) await sleep(step.hold);
    if (!step.keep) { touches = []; await sendTouch('touchEnd'); }
  } else if (step.tstart) { touches = step.tstart.map((t) => [...t]); await sendTouch('touchStart');
  } else if (step.tmove) { touches = step.tmove.map((t) => [...t]); await sendTouch('touchMove');
  } else if (step.tend) { touches = []; await sendTouch('touchEnd'); }
}

let exitCode = 0;
try {
  try {
    await page.goto(opt.url, { waitUntil: 'load', timeout: 30000 });
  } catch (e) {
    logs.push({ t: stamp(), type: 'tool-error', text: `goto failed: ${e.message}` });
    exitCode = 1;
  }
  await sleep(opt.wait);
  await shot('01_title');

  if (opt.start) {
    const btn = await page.$('#start-btn');
    if (btn) {
      try {
        if (TOUCH) await btn.tap({ timeout: 5000 }); else await btn.click({ timeout: 5000 }); console.log('[start] clicked #start-btn');
        // main menu: pick 脱出 (standard mode) to reach the hideout
        await sleep(500);
        const raid = await page.$('.gz-tm-item[data-id="raid"]');
        if (raid) { if (TOUCH) await raid.tap({ timeout: 5000 }); else await raid.click({ timeout: 5000 }); console.log('[start] clicked main menu: raid'); }
      }
      catch (e) { logs.push({ t: stamp(), type: 'tool-warn', text: `click #start-btn failed: ${e.message}` }); }
    } else {
      console.log('[start] #start-btn not found (skipped)');
    }
    await sleep(Math.max(1500, Math.min(opt.wait, 4000)));
    await shot('02_game');

    let n = 3;
    const cx = 640, cy = 360;
    for (const step of actions) {
      try {
        if (step.tapsel || step.tap || step.drag || step.tstart || step.tmove || step.tend) { await touchDo(step); }
        else if (step.key) {
          await page.keyboard.down(step.key);
          await sleep(step.down ?? 500);
          await page.keyboard.up(step.key);
        } else if (step.press) {
          await page.keyboard.press(step.press);
        } else if (step.click) {
          const button = step.click === 'right' ? 'right' : step.click === 'middle' ? 'middle' : 'left';
          await page.mouse.move(cx, cy);
          await page.mouse.down({ button });
          await sleep(step.hold ?? 60);
          await page.mouse.up({ button });
        } else if (step.move) {
          const [dx, dy] = step.move;
          await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
        } else if (step.wait != null) {
          await sleep(step.wait);
        } else if (step.shot) {
          const name = `${String(n++).padStart(2, '0')}_${String(step.shot).replace(/[^\w.-]/g, '_')}`;
          await shot(name);
        } else if (step.eval) {
          const res = await page.evaluate((src) => {
            // eslint-disable-next-line no-eval
            const v = (0, eval)(src);
            return Promise.resolve(v).then((x) => {
              try { return JSON.stringify(x); } catch { return String(x); }
            });
          }, step.eval);
          console.log(`[eval] ${step.eval} => ${res}`);
        } else {
          console.log('[action] unknown step', JSON.stringify(step));
        }
      } catch (e) {
        logs.push({ t: stamp(), type: 'tool-warn', text: `action ${JSON.stringify(step)} failed: ${e.message}` });
      }
    }
  }
} finally {
  await browser.close().catch(() => {});
}

const isErr = (t) => ['error', 'pageerror', 'crash', 'tool-error', 'requestfailed'].includes(t) || t.startsWith('http');
const errors = logs.filter((l) => isErr(l.type));
console.log('\n===== CONSOLE (' + logs.length + ' messages) =====');
for (const l of logs) {
  const mark = isErr(l.type) ? '!!! ERROR ' : l.type === 'warning' || l.type.endsWith('warn') ? '  ~ WARN  ' : '          ';
  console.log(`${mark}[${l.t}] [${l.type}] ${l.text}`);
}
console.log(`\n===== ERRORS: ${errors.length} =====`);
for (const l of errors) console.log(`!!! [${l.type}] ${l.text.split('\n').slice(0, 4).join('\n    ')}`);
console.log('\n===== SCREENSHOTS =====');
for (const s of shots) console.log(s);
process.exit(errors.length ? (exitCode || 1) : exitCode);
