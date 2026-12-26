// ============================================================
// GREYZONE — オンライン対戦: the room. 「対戦」 next to 射撃場 (only when a server is set up, src/online/config.js).
// Make a room or enter a code → see who is there → the one who made it chooses map, gear and goal and starts for everybody.
// ============================================================
import { esc, toast } from './inventory-ui.js';
import { onlineReady, me as rankMe, cleanName } from '../online/rank.js';
import { Link, newCode, cleanCode } from '../online/link.js';
import { Duel, ARENAS, GOALS, RULES } from '../online/duel.js';
import { KITS } from '../kits.js';
import { ITEMS } from '../items.js';

const NAME = 'greyzone_duel_name';
let link = null, rules = RULES(), kit = 1, el = null, busy = false, last = null, playing = false;
const GUN = (k) => `${ITEMS[k.equip.primary.id].name.replace(/[「（(].*/, '').trim() || k.name}<em>${k.name}</em>`;
const nameNow = () => { try { return localStorage.getItem(NAME) || rankMe()?.name || ''; } catch (e) { return ''; } };
const okRules = (r) => ({ map: ARENAS[r?.map] ? r.map : 'outskirts', gear: r?.gear === 'own' ? 'own' : 'kit', goal: GOALS.includes(r?.goal) ? r.goal : 10 });

export function mountDuelButton(hideout) {
  const at = hideout.root.querySelector('.gz-range-btn'); if (!onlineReady() || !at || hideout.root.querySelector('[data-duel]')) return;
  const b = document.createElement('button'); b.className = 'gz-range-btn'; b.dataset.duel = '1'; b.title = '友だちとオンラインで撃ち合う。装備は減らない'; b.innerHTML = '<b>対戦</b><em>VERSUS</em>'; const two = document.createElement('div'); two.className = 'gz-hd-two'; at.before(two); two.append(b, at);
  b.addEventListener('click', (e) => { e.stopPropagation(); if (hideout.busy || hideout.mode !== 'menu') return; hideout.sfx?.('uiClick'); openRoom(hideout); }, { signal: hideout.ac?.signal });
}

/** Link callbacks while the room is on the screen (the duel puts its own there during the game). */
function listen(hideout) {
  link.on.peers = () => { if (link.isHost) link.send({ k: 'cfg', r: rules, on: playing }); draw(hideout); };
  link.on.msg = (f, m) => { if (f !== link.host) return; if (m.k === 'cfg') { rules = okRules(m.r); const was = playing; playing = !!m.on; draw(hideout); if (playing && !was) toast('対戦が始まっている。「参加」で途中から入れる', 'info'); } else if (m.k === 'go') { rules = okRules(m.r); go(hideout); } };
  link.on.lost = (t) => { toast(t, 'bad'); quit(); draw(hideout); };
}
function quit() { link?.close(); link = null; playing = false; last = null; }
async function go(hideout) {
  if (busy || !link || hideout.game.duel) return; busy = true; playing = true; if (link.isHost) link.send({ k: 'cfg', r: rules, on: true }); shut(false); const D = new Duel(hideout.game, link, rules, kit);
  D.onLeave = (r) => { playing = false; last = r; if (link && !link.closed) { listen(hideout); if (!r) quit(); else if (link.isHost) link.send({ k: 'cfg', r: rules, on: false }); } if (r) openRoom(hideout); };
  hideout.busy = true; let ok = false; try { ok = await D.start(); } catch (e) { console.error('[duel]', e); toast('対戦を始められなかった', 'bad'); if (hideout.game.duel === D) D.leave(); } finally { busy = false; hideout.busy = false; } if (!ok) playing = false;
}

function shut(leave = true) { el?._off?.(); el?.remove(); el = null; if (leave) quit(); }
export function openRoom(hideout) {
  shut(false); el = document.createElement('div'); el.className = 'gz-modal-wrap gz-du-wrap'; el.innerHTML = '<div class="gz-modal gz-du"></div>'; document.body.appendChild(el);
  const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.gz-modal-wrap:not(.gz-du-wrap)')) { e.preventDefault(); e.stopImmediatePropagation(); shut(); } else if (el?.contains(e.target)) e.stopImmediatePropagation(); }; window.addEventListener('keydown', key, true); el._off = () => window.removeEventListener('keydown', key, true);
  const name = () => { const n = cleanName(el.querySelector('[name=n]').value); if (!n) { toast('名前は2〜12文字。記号は - _ ・ だけ使える', 'bad'); return null; } try { localStorage.setItem(NAME, n); } catch (e) { /* */ } return n; };
  const enter = (code, made) => { const n = name(); if (!n) return; quit(); link = new Link(code, { name: n }); link.made = made; listen(hideout); draw(hideout); };
  el.addEventListener('submit', (e) => { e.preventDefault(); const c = cleanCode(e.target.c.value); if (c) enter(c, false); else toast('部屋番号は6文字', 'bad'); });
  el.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-du]'); if (!t || t.disabled) return; hideout.sfx?.('uiClick'); const k = t.dataset.du, v = t.dataset.v;
    if (k === 'x') shut(); else if (k === 'new') enter(newCode(), true); else if (k === 'out') { quit(); draw(hideout); }
    else if (k === 'copy') { try { await navigator.clipboard.writeText(link.code); toast('部屋番号をコピーした', 'good'); } catch (err) { toast(`部屋番号は ${link.code}`, 'info'); } }
    else if (k === 'kit') { kit = +v; draw(hideout); } else if (k === 'go') { if (link.isHost) link.send({ k: 'go', r: rules }); go(hideout); }
    else if (link?.isHost) { if (k === 'goal') rules.goal = +v; else rules[k] = v; rules = okRules(rules); link.send({ k: 'cfg', r: rules, on: playing }); draw(hideout); }
  });
  draw(hideout);
}
function draw() {
  const box = el?.querySelector('.gz-du'); if (!box) return; const head = '<div class="gz-modal-title">オンライン対戦<em>VERSUS</em><button class="gz-du-x" data-du="x" title="閉じる">✕</button></div>', typed = box.querySelector('[name=n]')?.value;
  if (!link) { box.innerHTML = `${head}<div class="gz-du-b"><label class="gz-du-f">表示名<input name="n" maxlength="12" autocomplete="off" spellcheck="false" placeholder="2〜12文字" value="${esc(typed ?? nameNow())}"></label>
      <div class="gz-du-two"><section><h4>部屋を作る</h4><p>部屋番号が出るので、友だちに伝える。</p><button class="gz-btn gz-btn-primary" data-du="new">部屋を作る</button></section><form><h4>部屋に入る</h4><input name="c" maxlength="8" autocomplete="off" spellcheck="false" placeholder="部屋番号 6文字" aria-label="部屋番号"><button class="gz-btn">入る</button></form></div>
      <small>2〜4人。倒れても4秒で復帰し、装備・弾・お金は減らない。つなぐために、相手の端末へIPアドレスが伝わる。知っている人とだけ遊ぶこと。</small></div>`; return; }
  const L = link.list(), H = link.isHost, seg = (k, opts, now, en) => `<div class="gz-du-seg">${opts.map(([v, jp]) => `<button data-du="${k}" data-v="${v}" class="${String(v) === String(now) ? 'on' : ''}" ${en ? '' : 'disabled'}>${jp}</button>`).join('')}</div>`;
  box.innerHTML = `${head}<div class="gz-du-b">${last ? `<div class="gz-du-res"><b>${last.w === link.id ? '勝利' : last.w ? '敗北' : '引き分け'}</b>${last.score.map((s) => `<span class="${s.me ? 'me' : ''}">${esc(s.name)} <i>${s.k}</i> 倒 / ${s.d} 死</span>`).join('')}</div>` : ''}
    <div class="gz-du-code"><span>部屋番号</span><b>${link.code}</b><button class="gz-btn" data-du="copy">コピー</button></div>
    <div class="gz-du-l">${L.map((p, i) => `<div><b>${esc(String(p.me?.name || '？').slice(0, 12))}</b>${i ? '' : '<em>部屋主</em>'}<i>${p.self ? 'あなた' : p.ok ? `接続済み${p.ping ? ` ${p.ping}ms` : ''}` : 'つないでいる…'}</i></div>`).join('')}${L.length < 2 ? '<p>相手を待っている。</p>' : ''}</div>
    <div class="gz-du-f">場所${seg('map', Object.entries(ARENAS).map(([k, a]) => [k, a.name]), rules.map, H)}</div><div class="gz-du-f">装備${seg('gear', [['kit', '用意された装備'], ['own', '自分の装備']], rules.gear, H)}</div>
    ${rules.gear === 'kit' ? `<div class="gz-du-f">自分が使う装備${seg('kit', KITS.map((k, i) => [i, GUN(k)]), kit, true)}<small>防具と弾の強さは全員同じ。包帯・応急キット・手榴弾・発煙弾が1回ごとに付く。</small></div>` : ''}<div class="gz-du-f">勝ちまでの撃破数${seg('goal', GOALS.map((n) => [n, `${n}回`]), rules.goal, H)}</div>
    <div class="gz-du-e"><button class="gz-btn" data-du="out">部屋を出る</button>${H ? `<button class="gz-btn gz-btn-primary" data-du="go" ${L.length < 2 ? 'disabled' : ''}>対戦を始める</button>` : playing ? '<button class="gz-btn gz-btn-primary" data-du="go">途中から参加</button>' : '<span>部屋主が始めるのを待っている</span>'}</div></div>`;
}
