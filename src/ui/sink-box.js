// マップ選択の「偵察情報・脱出演出」の欄と、武器の刻印の入力窓。
import { INTEL_FEE, INTEL_MARKS, INTEL_POOL, SHOWS, ENGRAVE_FEE, ENGRAVE_MAX, cleanEngrave } from '../sinks.js';

const yen = (n) => `₵${n.toLocaleString('ja-JP')}`;
let pending = { intel: false, show: '' };
export const resetSinkChoice = () => { pending = { intel: false, show: '' }; };
export const takeSinkChoice = () => { const v = pending; resetSinkChoice(); return v; };
/** いまの選択（消さずに見る。費用の表示用） */
export const sinkChoice = () => ({ ...pending });

export function sinkBoxHTML(game) {
  if (!game?.profile?.econ) return '';
  return `<div class="gz-scav-box" data-sink-box><div class="gz-scav-info"><b>有料の手配<em>OPTIONAL SERVICES</em></b>
    <span>偵察情報: 中身の価値が高い上位${INTEL_POOL}箱から、ランダムに${INTEL_MARKS}か所を地図に表示（鍵の部屋とボスの報酬ケースは対象外。開けた箱の印は消える。出撃ごと。ノーマル${yen(INTEL_FEE.normal)}・機密${yen(INTEL_FEE.kimitsu)}・極秘${yen(INTEL_FEE.gokuhi)}・絶密${yen(INTEL_FEE.zetsumitsu)}、出撃開始時に支払う）。脱出演出は見た目だけで、生還した時に支払う。</span></div>
    <div><button class="gz-btn" data-sink="intel" aria-pressed="false">偵察情報: 頼まない</button> ${SHOWS.map((s) => `<button class="gz-btn" data-sink="${s.id}" aria-pressed="false" ${game.profile.money >= s.fee ? '' : 'disabled'}>${s.name} ${yen(s.fee)}</button>`).join(' ')}</div></div>`;
}
/** 押されたら選択を切り替えて true */
export function sinkClick(target) {
  const b = target.closest('[data-sink]');
  if (!b || b.disabled) return false;
  const id = b.dataset.sink;
  if (id === 'intel') { pending.intel = !pending.intel; b.textContent = `偵察情報: ${pending.intel ? '頼む' : '頼まない'}`; }
  else pending.show = pending.show === id ? '' : id;
  for (const x of b.parentElement.querySelectorAll('[data-sink]')) {
    const on = x.dataset.sink === 'intel' ? pending.intel : pending.show === x.dataset.sink;
    x.setAttribute('aria-pressed', on); x.classList.toggle('gz-btn-primary', on);
  }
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
