// 不具合の再現と回帰の試験（画面なしの Chrome）。テスト用セーブ（?testsave）と、この試験だけの空のブラウザで動かす。手元のセーブには触れない。
// 使い方: 開発サーバーを立ててから  node tools/bugs/browser.mjs http://localhost:5174/ [試験名...]
import { chromium } from 'playwright';
import { takeSlot } from '../slot.mjs';

const base = process.argv[2] || 'http://localhost:5174/', only = process.argv.slice(3);
await takeSlot();
const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
const ok = (name, cond, info = '') => { if (!cond) failed++; console.log(`${cond ? 'OK' : 'NG'} ${name}${info ? `  ${info}` : ''}`); };

async function open(q = '?testsave', init = null) {
  const ctx = await B.newContext({ viewport: { width: 1280, height: 720 } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message.slice(0, 200)));
  page.on('dialog', (d) => d.accept());
  await page.goto(base + q); await ready(page);
  return { ctx, page };
}
async function ready(page) {
  await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { game.titleMenu.dismiss?.(); game.tutorial?.finish?.(); document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove()); });
}
/** 出撃する（読み込みの覆いと描画の準備は待たない） */
const raid = (page) => page.evaluate(async () => { game.forceControls = true; game.startRaid('outskirts');   // 画面なしではポインターロックが取れないので、lock 以外は試験操作にする
   await new Promise((r) => setTimeout(r, 800)); return game.state; });
const saved = (page, key = 'greyzone_test_profile_v1') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

const T = {
  // ポインターロックを断られ続ける時: 取り直しが増え続けない / 取れた後に届いた失敗でポーズに戻らない
  async lock() {
    const { ctx, page } = await open();
    ok('lock: テスト用セーブでも、ふだんの操作と同じ（?testsave だけで試験操作にならない）', !(await page.evaluate(() => game.forceControls)));
    await raid(page);
    const r = await page.evaluate(async () => {
      game.forceControls = false;
      const cv = document.getElementById('game'), pause = document.getElementById('pause'), sl = (t) => new Promise((q) => setTimeout(q, t));
      let held = null, calls = 0, until = 0;
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => held });
      // Chrome の動き: 断る時は pointerlockerror を出して Promise も失敗させる。取れる時は少し後に pointerlockchange
      cv.requestPointerLock = () => { calls++; return new Promise((res, rej) => setTimeout(() => {
        if (performance.now() < until) { document.dispatchEvent(new Event('pointerlockerror')); rej(new DOMException('cooldown', 'SecurityError')); }
        else { held = cv; document.dispatchEvent(new Event('pointerlockchange')); res(); }
      }, 10)); };
      const esc = () => { held = null; document.dispatchEvent(new Event('pointerlockchange')); };
      const press = () => { pause.querySelector('[data-resume]').click(); };
      // 1) Esc の直後（1.25秒は断られる）に再開
      held = cv; esc(); calls = 0; until = performance.now() + 1250; press(); await sl(2000);
      const a = { calls, locked: game.input.locked, paused: pause.classList.contains('show') };
      // 2) 取れた後、遅れて失敗の知らせが届く（再試行の時間が過ぎてから）
      await sl(1200); document.dispatchEvent(new Event('pointerlockerror')); await sl(50);
      const b = { locked: game.input.locked, paused: pause.classList.contains('show') };
      // 3) ずっと断られる（窓に焦点がない等）: 最後はポーズに戻り、そこで取り直しが止まる
      esc(); calls = 0; until = performance.now() + 1e9; press(); await sl(3200);
      const n = calls; await sl(800);
      const c = { calls: n, after: calls - n, paused: pause.classList.contains('show') };
      // 4) 素早い Esc → 再開を5回くり返しても、最後は遊べる
      until = 0; for (let i = 0; i < 5; i++) { press(); await sl(60); esc(); until = performance.now() + 1250; await sl(60); }
      press(); await sl(2200);
      const d = { locked: game.input.locked, paused: pause.classList.contains('show') };
      return { a, b, c, d };
    });
    ok('lock: Esc 直後の再開は取れる', r.a.locked && !r.a.paused, JSON.stringify(r.a));
    ok('lock: 取り直しの回数が増え続けない（2秒で30回まで）', r.a.calls <= 30, `calls=${r.a.calls}`);
    ok('lock: 取れた後の遅れた失敗でポーズに戻らない', r.b.locked && !r.b.paused, JSON.stringify(r.b));
    ok('lock: 取れない時はポーズに戻って止まる', r.c.paused && r.c.after === 0 && r.c.calls <= 40, JSON.stringify(r.c));
    ok('lock: 素早い Esc と再開のくり返し', r.d.locked && !r.d.paused, JSON.stringify(r.d));
    await ctx.close();
  },

  // 射程の端で長さ0の区切りができた弾が、どこにいても当たる（NaN ダメージの原因。ボスレイドで起きた値そのまま）
  async phantom() {
    const { ctx, page } = await open();
    await raid(page);
    const r = await page.evaluate(() => {
      game.bots.clear(); game.bullets = [];
      const got = [], real = game.player.hurt; game.player.hurt = (part, res) => got.push(String(res.dmg));
      const V = game.player.pos.constructor, shooter = { faction: 'enemy', pos: new V(80, 0, 68), hostileTo: () => true };
      const b = { origin: new V(80.57722258446157, 1.48, 68.21890425051525), dir: new V(0.9780056780499522, 0.03127818629671603, 0.20621970993103703), ammoId: 'a_556fmj', shooter, wdef: null, withFx: false, zero: 12.139028755167802, kG: 4.905 / (880 * 880), speed: 880,
        s: 419.99999999999994, range: 420, whizzed: false, pierce: 0, keep: 1, passed: null };
      game.player.pos.set(-100, 0, -100);
      const spent = game.stepBullet(b, 29.333333333333332);
      game.player.hurt = real;
      return { got, spent };
    });
    ok('phantom: 420m 先で消える弾がプレイヤーに当たらない', r.spent && r.got.length === 0, JSON.stringify(r));
    await ctx.close();
  },

  // 射撃場の中で閉じても、テスト用セーブが本番のセーブに書き戻されない
  async range() {
    const { ctx, page } = await open('');
    await page.evaluate(() => { game.profile.money = 111111; game.profile.save(); });
    await page.goto(base + '?testsave'); await ready(page);
    await page.evaluate(async () => { const R = await import('/src/ui/range-ui.js'); game.profile.money = 999999; game.profile.save(); R.enterRange(game); await new Promise((r) => setTimeout(r, 500)); });
    await page.goto(base); await ready(page);   // 射撃場の中でタブを閉じて、本番を開き直した
    const money = await page.evaluate(() => game.profile.money);
    ok('range: 本番のセーブはそのまま', money === 111111, `money=${money}`);
    await page.goto(base + '?testsave'); await ready(page);
    const t = await page.evaluate(() => game.profile.money);
    ok('range: テスト用セーブは射撃場に入る前に戻る', t === 999999, `money=${t}`);
    await ctx.close();
  },

  // 出撃中の「設定」から全体の保存が走らない（拾った物を持ったままタブを閉じられない）
  async raidsave() {
    const { ctx, page } = await open();
    await raid(page);
    await page.evaluate(async () => {
      const M = await import('/src/inventory.js'), S = await import('/src/ui/raid-settings.js');
      window.__n = () => JSON.parse(localStorage.getItem('greyzone_test_profile_v1')).pockets.items.filter((i) => i.id === 'l_ssd').length;
      game.profile.pockets.items.length = 0;
      game.profile.pockets.autoAdd(M.newItem('l_ssd'));   // 出撃中に拾った物
      S.openRaidSettings(game);
    });
    const dl = page.waitForEvent('download', { timeout: 3000 }).catch(() => null);
    const btn = await page.$('#raid-settings [data-save-export]');
    if (btn) await btn.click();
    const d = await dl;
    ok('raidsave: 出撃中の書き出しで拾った物が保存されない', (await page.evaluate(() => __n())) === 0);
    ok('raidsave: 出撃中も書き出しはできる', !!d);
    const coupon = await page.$('#raid-settings [data-coupon-go]');
    if (coupon) { await page.fill('#raid-settings [data-coupon]', 'WELCOME'); await coupon.click(); await page.waitForTimeout(200); }
    ok('raidsave: 出撃中のクーポンで全体が保存されない', (await page.evaluate(() => __n())) === 0, coupon ? '' : '(欄なし)');
    // 依頼の画面を開いたまま出撃し、日付が変わった
    await page.evaluate(() => { document.getElementById('raid-settings')?.querySelector('[data-rs-close]').click(); game.endRaid('mia'); document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove()); });
    await page.evaluate(async () => { game.hideout.mode = 'menu'; game.hideout.show(); game.hideout.setTab('tasks', true); });
    await raid(page);
    await page.evaluate(async () => { const M = await import('/src/inventory.js'); game.profile.pockets.items.length = 0; game.profile.pockets.autoAdd(M.newItem('l_ssd')); });
    await page.evaluate(() => { const R = Date, off = 8 * 86400000; window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [R.now() + off])); } static now() { return R.now() + off; } }; });
    await page.waitForTimeout(2500);
    ok('raidsave: 出撃中に日付が変わっても全体が保存されない', (await page.evaluate(() => __n())) === 0);
    await ctx.close();
  },

  // 出撃の途中で再読み込み: 装備はそのまま・拾った物はなし・出撃1回に数える。略奪者・無料チケットは自分の装備に戻る
  async interrupt() {
    const { ctx, page } = await open();
    const snap = () => page.evaluate(() => { const p = game.profile, ids = (g) => g.items.map((i) => `${i.id}x${i.count}`).sort(); return { money: p.money, eq: Object.values(p.equip).map((i) => i?.id || null), pk: ids(p.pockets), sec: ids(p.secure), raids: p.stats.raids || 0 }; });
    const before = await snap();
    await raid(page);
    await page.evaluate(async () => { const M = await import('/src/inventory.js'); game.profile.pockets.autoAdd(M.newItem('l_ssd')); });
    await page.reload(); await ready(page);
    const a = await snap();
    ok('interrupt: 通常の出撃', JSON.stringify(a.eq) === JSON.stringify(before.eq) && !a.pk.some((s) => s.startsWith('l_ssd')) && a.raids === before.raids + 1, JSON.stringify({ before, a }));
    const s0 = await snap();
    await page.evaluate(async () => { const S = await import('/src/scav.js'); S.startScavRun(game, 'outskirts'); await new Promise((r) => setTimeout(r, 800)); });
    await page.reload(); await ready(page);
    const s1 = await snap();
    ok('interrupt: 略奪者出撃', JSON.stringify([s1.eq, s1.pk, s1.sec]) === JSON.stringify([s0.eq, s0.pk, s0.sec]), JSON.stringify({ s0, s1 }));
    const t0 = await snap();
    const began = await page.evaluate(async () => { const T = await import('/src/tickets.js'); const t = T.ensureTickets(game.profile); t.low = 1; game.profile.save(); if (!T.beginTicket(game, 'low', 'normal')) return false; game.startRaid('outskirts'); await new Promise((r) => setTimeout(r, 800)); return game.state === 'raid'; });
    await page.reload(); await ready(page);
    const t1 = await snap();
    ok('interrupt: 無料チケット', began && JSON.stringify([t1.eq, t1.pk, t1.sec]) === JSON.stringify([t0.eq, t0.pk, t0.sec]), JSON.stringify({ t0, t1 }));
    await ctx.close();
  },

  // 2タブ: 古いタブの略奪者出撃・チケット出撃は始めない（控えを書くと、次の起動で古い装備に戻り、しまった物が増える）
  async stale() {
    for (const kind of ['scav', 'ticket']) {
      const { ctx, page: old } = await open();
      const a = await ctx.newPage(); await a.goto(base + '?testsave'); await ready(a); await a.waitForTimeout(1500);
      const snap = () => a.evaluate(() => ({ sec: game.profile.equip.secondary?.id || null, stash: game.profile.stash.items.filter((i) => i.id === 'w_px9').length }));
      await a.evaluate(() => { const P = game.profile, it = P.equip.secondary; P.equip.secondary = null; P.stash.autoAdd(it); P.save(); });
      const before = await snap();
      const began = await old.evaluate(async (kind) => {
        if (kind === 'scav') { const S = await import('/src/scav.js'); S.ensureScav(game.profile).readyAt = 0; return S.startScavRun(game, 'outskirts'); }
        const T = await import('/src/tickets.js'); T.ensureTickets(game.profile).low = 1; return T.beginTicket(game, 'low', 'normal');
      }, kind);
      await old.close(); await a.reload(); await ready(a);
      const after = await snap();
      ok(`stale: 古いタブの${kind === 'scav' ? '略奪者' : 'チケット'}出撃で装備が戻らない`, !began && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ began, before, after }));
      await ctx.close();
    }
  },

  // 一度きりの購入: 購入ボタンを二度押しして、出た確認を全部「購入」にしても、支払いは1回分
  async pay() {
    const { ctx, page } = await open();
    await page.evaluate(async () => { game.profile.money = 5e9; game.hideout.show();
      const F = await import('/src/econ-funds.js'); F.onMoney((p, d, kind) => { if (d < 0) (window.__paid ||= []).push([d, kind]); }); });   // 支払いだけを数える（実績の報酬などは除く）
    const twice = async (name, sel, prep) => {
      await page.evaluate(() => { document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove()); });
      await page.evaluate(prep); await page.waitForTimeout(600);
      const btn = page.locator(`${sel}:not([disabled])`).first();
      if (!(await btn.count())) return ok(`pay: ${name}`, false, 'ボタンがない');
      await page.evaluate(() => { window.__paid = []; });
      await btn.evaluate((b) => { b.click(); b.click(); }); await page.waitForTimeout(300);
      const r = await page.evaluate(async () => {
        const oks = [...document.querySelectorAll('.gz-modal-wrap [data-a="ok"]')], price = +(oks[0]?.textContent.replace(/\D/g, '') || 0);
        for (const b of oks) { b.click(); await new Promise((q) => setTimeout(q, 150)); }
        return { dialogs: oks.length, price };
      });
      const paid = await page.evaluate(() => window.__paid);
      ok(`pay: ${name}は1回分`, paid.length === 1, JSON.stringify({ ...r, paid }));
    };
    await twice('模様替え', '[data-dc-buy]', () => { game.hideout.baseSub = 'decor'; game.hideout.setTab('base', true); });
    await twice('名品', '[data-pr-host] [data-buy]', () => { game.hideout.baseSub = 'prestige'; game.hideout.setTab('base', true); });
    await twice('近接武器', '[data-melee-buy]', () => { game.profile.melee.owned = ['w_knife']; game.profile.progress = { ...game.profile.progress, xp: 1e8 }; game.profile.traders = { legacy: true }; game.hideout.setTab('loadout', true); const ui = game.hideout.invLoadout; ui.profile = game.profile; ui.openMeleePick(); });
    ok('pay: 例外なし', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  },

  // 拡張の確認が2枚重なっても、支払いは1回分
  async twice() {
    const { ctx, page } = await open();
    const r = await page.evaluate(async () => {
      const P = game.profile; P.money = 1e9;
      const I = await import('/src/ui/inventory-ui.js'), ui = game.hideout.invLoadout, sl = () => new Promise((q) => setTimeout(q, 100));
      ui.profile = P; const out = {};
      for (const [name, fn, size] of [['secure', 'buySecureUpgrade', () => P.secure.w], ['keys', 'buyKeysUpgrade', () => P.keys.lv]]) {
        const m0 = P.money, s0 = size();
        ui[fn](); ui[fn](); await sl();
        const price = +(document.querySelector('.gz-modal-wrap [data-a="ok"]')?.textContent.replace(/\D/g, '') || 0);
        const n = document.querySelectorAll('.gz-modal-wrap').length;
        for (const b of [...document.querySelectorAll('.gz-modal-wrap [data-a="ok"]')]) b.click();
        await sl();
        const paid = m0 - P.money, m1 = P.money;
        out[name] = { dialogs: n, paid, price, grew: size() - s0, m1 };
      }
      return out;
    });
    console.log('  twice:', JSON.stringify(r));
    // 画面の操作だけで確認を2枚重ねられるか（押す → Shift+Tab で後ろのボタンへ戻る → Space）
    await page.evaluate(() => { game.profile.secure.w = 2; game.profile.secure.h = 2; game.hideout.show(); game.hideout.setTab('loadout', true); });
    await page.waitForTimeout(500);
    const btn = await page.$('[data-secure-up]:not([disabled])');
    if (btn && await btn.isVisible()) {
      await btn.click(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Space'); await page.waitForTimeout(200);
      console.log('  twice(キーボードだけ): 確認の枚数', await page.evaluate(() => document.querySelectorAll('.gz-modal-wrap').length));
      await page.evaluate(() => document.querySelectorAll('.gz-modal-wrap [data-a="cancel"]').forEach((b) => b.click()));
    } else console.log('  twice: ボタンが見つからない');
    // 正しい値段: セキュアポーチ1段階、鍵ポーチ1段階（src/key-pouch.js の KEY_SIZES[1]）
    ok('twice: セキュアポーチは1回分', r.secure.paid === r.secure.price, JSON.stringify(r.secure));
    ok('twice: 鍵ポーチは1段階ぶんの値段で1段階', r.keys.grew === 1 && r.keys.paid === 100000, JSON.stringify(r.keys));
    await ctx.close();
  },

  // 音: 拠点の画面を行き来して出撃をくり返しても、鳴りっぱなしの音が増えない。1回の押下で同じ音は1回
  async sound() {
    const { ctx, page } = await open('?testsave', () => {
      const live = new Set(); window.__loops = live;
      const C = window.AudioContext.prototype, make = C.createBufferSource;
      C.createBufferSource = function () { const s = make.call(this), start = s.start, stop = s.stop;
        s.start = (...a) => { if (s.loop) { live.add(s); s.addEventListener('ended', () => live.delete(s)); } return start.apply(s, a); };
        s.stop = (...a) => { live.delete(s); return stop.apply(s, a); };
        return s; };
    });
    await page.mouse.click(5, 5);
    const r = await page.evaluate(async () => {
      const sl = (t) => new Promise((q) => setTimeout(q, t));
      game.audio.init(); await sl(4000);
      const tabs = ['home', 'gear', 'trader', 'tasks', 'record', 'settings', 'base'];
      const cycle = async () => {
        game.startRaid('outskirts'); await sl(2500); game.endRaid('mia'); await sl(500);
        document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove());
        game.hideout.mode = 'menu'; game.hideout.show(); for (const t of tabs) game.hideout.setTab(t, true);
        game.hideout.setTab('record', true); await sl(6000);
      };
      const out = [];
      for (let i = 0; i < 4; i++) { await cycle(); out.push({ loops: __loops.size, layers: Object.keys(game.audio._layers || {}).length }); }
      // 1回の押下で鳴る数
      const per = {};
      for (const t of ['tasks', 'record', 'settings', 'base', 'trader']) {
        game.hideout.setTab(t, true);
        let n = 0; const a = game.audio.sfx, h = game.hideout.sfx;
        game.audio.sfx = function (k, o) { n++; return a.call(this, k, o); };
        const b = document.querySelector(`[data-body] button:not([disabled]):not([data-reset]):not([data-save-import]):not([data-save-export]):not([data-fullscreen])`);
        b?.click(); await sl(150); game.audio.sfx = a; per[t] = n;
        document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove());
      }
      return { out, per, ctx: game.audio.ctx?.state };
    });
    console.log('  sound:', JSON.stringify(r));
    const L = r.out.map((o) => o.loops);
    ok('sound: 繰り返しの音が増え続けない', L[3] <= L[1] + 2, JSON.stringify(L));
    ok('sound: 1回の押下で音が重ならない', Object.values(r.per).every((n) => n <= 2), JSON.stringify(r.per));
    await ctx.close();
  },

  // インベントリをでたらめに操作しても、物が増えたり消えたりしない
  async fuzz() {
    const { ctx, page } = await open();
    await raid(page);
    await page.evaluate(async () => {
      const M = await import('/src/inventory.js'), { roundsOf } = await import('/src/mag-mix.js');
      const P = game.profile;
      game.bots.clear();
      const add = (g, id, n) => g.autoAdd(M.newItem(id, n ? { count: n } : undefined));
      const bp = M.newItem('bp_frame'); P.equip.backpack = bp;
      for (const [id, n] of [['a_9fmj', 40], ['a_9fmj', 25], ['a_9ap', 30], ['m_band'], ['m_kit'], ['l_bolts'], ['l_ssd'], ['w_px9'], ['md_reddot'], ['rig_chest'], ['bp_sling'], ['hm_ball'], ['ar_police']]) add(bp.grid, id, n);
      const pile = game.ground.drop(M.newItem('a_9fmj', { count: 17 }));
      window.__pile = pile;
      window.__count = () => {
        const c = {}, put = (id, n) => { c[id] = (c[id] || 0) + n; };
        const walk = (it) => { if (!it) return; if (ITEMSstack(it.id)) put(it.id, it.count); else put(it.id, 1); for (const q of roundsOf(it)) put(q.id, q.n); Object.values(it.mods || {}).forEach(walk); it.grid?.items.forEach(walk); };
        Object.values(P.equip).forEach(walk); for (const g of [P.pockets, P.secure, P.keys]) g.items.forEach(walk);
        for (const p of game.ground.piles) p.grid.items.forEach(walk);
        return c;
      };
      const { ITEMS } = await import('/src/items.js'); window.ITEMSstack = (id) => !!ITEMS[id]?.stack;
    });
    const before = await page.evaluate(() => __count());
    await page.evaluate(() => { game.input.locked = false; game.openLoot(__pile); });
    let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const pick = () => page.evaluate((k) => { const L = [...document.querySelectorAll('#inv-root .gz-item')].filter((e) => e.offsetParent); if (!L.length) return null; const r = L[k % L.length].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, rnd(997));
    const anywhere = () => [40 + rnd(1200), 60 + rnd(620)];
    const layout = () => page.evaluate(() => { const P = game.profile, s = (g) => g.items.map((i) => `${i.uid}@${i.x},${i.y},${i.rot}`).join(); return [s(P.pockets), s(P.secure), Object.values(P.equip).map((i) => i && `${i.uid}:${i.grid ? s(i.grid) : i.loaded}`).join(), game.ground.piles.map((p) => s(p.grid)).join()].join('|'); });
    let bad = null, moved = 0, prev = await layout();
    for (let i = 0; i < 400 && !bad; i++) {
      if (!(await page.evaluate(() => game.inv.isOpen))) await page.evaluate(() => { document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove()); game.openLoot(__pile); });
      const p = await pick(); if (!p) continue;
      const what = rnd(10);
      await page.mouse.move(...p);
      if (what < 4) { const q = rnd(2) ? await pick() : anywhere(); await page.mouse.down(); await page.mouse.move(...(q || p), { steps: 3 }); if (rnd(4) === 0) await page.keyboard.press('KeyR'); if (rnd(6) === 0) await page.keyboard.press(['Tab', 'Escape', 'KeyF'][rnd(3)]); await page.mouse.up(); }
      else if (what === 4) await page.mouse.dblclick(...p);
      else if (what === 5) { await page.mouse.click(...p, { button: 'right' }); const n = await page.evaluate(() => document.querySelectorAll('.gz-menu [data-mi]').length); if (n) { if (rnd(3) === 0) await page.keyboard.press(['KeyF', 'KeyG'][rnd(2)]); await page.evaluate((k) => { const b = [...document.querySelectorAll('.gz-menu [data-mi]:not([disabled])')].filter((e) => !/USE|GUNSMITH|MODDING/.test(e.textContent)); b[k % (b.length || 1)]?.click(); }, rnd(997)); } }
      else if (what === 6) await page.keyboard.press('KeyF');
      else if (what === 7) await page.keyboard.press('KeyG');
      else if (what === 8) { await page.keyboard.down('Shift'); await page.mouse.click(...p); await page.keyboard.up('Shift'); }
      else { await page.keyboard.down('Control'); await page.mouse.click(...p); await page.keyboard.up('Control'); }
      await page.waitForTimeout(20);
      const now = await page.evaluate(() => __count());
      const diff = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((k) => (before[k] || 0) !== (now[k] || 0)).map((k) => `${k} ${before[k] || 0}->${now[k] || 0}`);
      const cur = await layout(); if (cur !== prev) { moved++; prev = cur; }
      if (diff.length) bad = `操作${i} (種類${what}): ${diff.join(', ')}`;
    }
    ok('fuzz: 物の数が変わらない（400操作）', !bad, bad || '');
    ok('fuzz: 実際に物が動いた', moved >= 40, `${moved}回`);
    ok('fuzz: 例外なし', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  },
};

for (const [name, fn] of Object.entries(T)) {
  if (only.length && !only.includes(name)) continue;
  try { await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error('5分で打ち切り')), 300000).unref())]); } catch (e) { failed++; console.log(`NG ${name} 例外: ${e.message.split('\n').slice(0, 3).join(' ')}`); }
}
console.log(failed ? `失敗 ${failed} 件` : '全部通った');
await B.close();
process.exit(failed ? 1 : 0);
