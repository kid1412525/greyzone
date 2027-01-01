// マップ選択の「偵察情報・脱出演出」の欄と、武器の刻印の入力窓。
import { INTEL_FEE, INTEL_KINDS, HUNT_FEE, huntTargets, huntOf, SHOWS, ENGRAVE_FEE, ENGRAVE_MAX, cleanEngrave } from '../sinks.js';
import { mapMeta } from '../maps/index.js';

const yen = (n) => `₵${n.toLocaleString('ja-JP')}`;
let pending = { intel: false, show: '', hunt: '' };
export const resetSinkChoice = () => { pending = { intel: false, show: '', hunt: '' }; };
export const takeSinkChoice = () => { const v = pending; resetSinkChoice(); return v; };
/** いまの選択（消さずに見る。費用の表示用） */
export const sinkChoice = () => ({ ...pending });

const huntLabel = () => { const d = pending.hunt && pending.huntMap ? huntOf(pending.hunt, pending.huntMap) : null; return d ? `指名討伐: ${d.title}（${mapMeta(pending.huntMap).name}）` : '指名討伐: 指名しない'; };
const fees = (t) => `ノーマル${yen(t.normal)}・機密${yen(t.kimitsu)}・極秘${yen(t.gokuhi)}・絶密${yen(t.zetsumitsu)}`;

export function sinkBoxHTML(game) {
  if (!game?.profile?.econ) return '';
  return `<div class="gz-scav-box" data-sink-box><div class="gz-scav-info"><b>有料の手配<em>OPTIONAL SERVICES</em></b>
    <span>偵察情報（1出撃に1種類）: ${INTEL_KINDS.map((k) => `<br>・${k.name} … ${k.desc}`).join('')}<br>料金 ${fees(INTEL_FEE)}<br><br>指名討伐: このマップのボス1体を必ず出現させる。<br>料金 ${fees(HUNT_FEE)}<br><br>偵察と指名討伐は出撃開始時、脱出演出（見た目だけ）は生還した時に支払う。</span></div>
    <div>${INTEL_KINDS.map((k) => `<button class="gz-btn" data-sink="intel:${k.id}" aria-pressed="false">偵察: ${k.name}</button>`).join(' ')} <button class="gz-btn" data-sink="hunt" aria-pressed="false">指名討伐: 指名しない</button> ${SHOWS.map((s) => `<button class="gz-btn" data-sink="${s.id}" aria-pressed="false" ${game.profile.money >= s.fee ? '' : 'disabled'}>${s.name} ${yen(s.fee)}</button>`).join(' ')}</div></div>`;
}
function paint(box) {
  for (const x of box.querySelectorAll('[data-sink]')) {
    const id = x.dataset.sink, on = id === 'hunt' ? !!pending.hunt : id.startsWith('intel:') ? pending.intel === id.slice(6) : pending.show === id;
    if (id === 'hunt') x.textContent = huntLabel();
    x.setAttribute('aria-pressed', on); x.classList.toggle('gz-btn-primary', on);
  }
}
/** 指名するボスを選ぶ窓。取消は null、指名しないは ''。 */
function askHunt(mapId) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.style.zIndex = 5000;
    wrap.innerHTML = `<div class="gz-modal" role="dialog" aria-label="指名討伐" style="max-width:460px">
      <div class="gz-modal-title">指名討伐<em>CONTRACT HUNT</em></div>
      <div class="gz-modal-msg">${mapMeta(mapId).name}で必ず出現させるボスを選ぶ。料金は難度ごと（${fees(HUNT_FEE)}）で、出撃開始時に支払う。死んでも戻らない。</div>
      <div style="display:flex;flex-direction:column;gap:6px;margin:10px 0">${huntTargets(mapId).map((d) => `<button class="gz-btn" data-h="${d.id}">${d.title}${d.area ? `（${d.area}）` : ''}</button>`).join('')}</div>
      <div class="gz-modal-btns"><button class="gz-btn" data-a="cancel">戻る</button><button class="gz-btn" data-h="">指名しない</button></div></div>`;
    const done = (v) => { window.removeEventListener('keydown', key, true); wrap.remove(); resolve(v); };
    const key = (e) => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); done(null); } };
    window.addEventListener('keydown', key, true);
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-h]'); if (b) done(b.dataset.h); else if (e.target.closest('[data-a]') || e.target === wrap) done(null); });
    document.body.appendChild(wrap);
    wrap.querySelector('button')?.focus();
  });
}
/** 押されたら選択を切り替えて true。指名討伐は mapId のボスを選ぶ窓を開き、選び終えたら onChange を呼ぶ。 */
export function sinkClick(target, mapId, onChange) {
  const b = target.closest('[data-sink]');
  if (!b || b.disabled) return false;
  const id = b.dataset.sink, box = b.parentElement;
  if (id === 'hunt') askHunt(mapId).then((v) => { if (v === null) return; pending.hunt = v; pending.huntMap = v ? mapId : ''; paint(box); onChange?.(); });
  else if (id.startsWith('intel:')) { const k = id.slice(6); pending.intel = pending.intel === k ? false : k; }
  else pending.show = pending.show === id ? '' : id;
  paint(box);
  return true;
}

/** 刻印する文字を聞く。取消は null。 */
export function askEngrave(name, current = '') {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.style.zIndex = 5000;
    wrap.innerHTML = `<div class="gz-modal" role="dialog" aria-label="武器の刻印" style="max-width:420px">
      <div class="gz-modal-title">武器の刻印<em>ENGRAVING</em></div>
      <p data-n></p><input data-i maxlength="${ENGRAVE_MAX}" style="width:100%;box-sizing:border-box;padding:8px;background:#0e100f;color:#e6e2d6;border:1px solid #555;font-size:15px" placeholder="${ENGRAVE_MAX}文字まで">
      <p style="font-size:11px;opacity:.7">料金 ${yen(ENGRAVE_FEE)}（彫り直しも同じ）。見た目の名前だけで、性能と売値は変わらない。</p>
      <div class="gz-modal-btns"><button class="gz-btn" data-a="cancel">取消</button><button class="gz-btn gz-btn-primary" data-a="ok">刻印する</button></div></div>`;
    wrap.querySelector('[data-n]').textContent = name;
    const input = wrap.querySelector('[data-i]'); input.value = current;
    const done = (v) => { window.removeEventListener('keydown', key, true); wrap.remove(); resolve(v); };
    const key = (e) => { e.stopPropagation(); if (e.key === 'Escape') done(null); else if (e.key === 'Enter' && !e.isComposing) done(cleanEngrave(input.value) || null); };
    window.addEventListener('keydown', key, true);
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'ok') done(cleanEngrave(input.value) || null); else if (a === 'cancel' || e.target === wrap) done(null); });
    document.body.appendChild(wrap);
    input.focus();
  });
}
