// リザルトの「死亡前の装備を買い直す」。中身は装備セットの「前回の装備」と同じ（確認画面つき・ナイフは含めない）。
import { lostKit } from '../restock.js';
import { handleRestock } from './loadout-bar.js';

export function mountRebuy(h, body, result) {
  const p = h.profile, foot = body.querySelector('.gz-res-foot');
  if (!foot || !p || result?.status === 'survived' || !lostKit(p)) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'gz-btn'; b.textContent = '死亡前の装備を買い直す';
  b.addEventListener('click', async () => {
    const done = await handleRestock({ profile: p, sfx: (n) => h.sfx(n), changed: () => { h.onInvChange(); } }, 'last');
    if (done && !lostKit(p)) b.remove();
  });
  foot.prepend(b);
}
