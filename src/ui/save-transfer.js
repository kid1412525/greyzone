// GREYZONE — セーブの書き出し / 読み込み (move progress between PCs / browsers).
// Saves live in localStorage per browser + site, so a file is the bridge between machines.
import { toast } from './inventory-ui.js';

const PREFIX = 'greyzone';
const FORMAT = 'greyzone-save';

function collect() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) data[k] = localStorage.getItem(k);
  }
  return data;
}

export function exportSave(game) {
  // 出撃中は保存し直さない（出撃を始めた時のセーブを書き出す）
  if (game?.state !== 'raid' && game?.state !== 'dying') try { game?.profile?.save?.(); } catch (e) { /* */ }
  const blob = new Blob([JSON.stringify({ format: FORMAT, v: 1, at: new Date().toISOString(), data: collect() })], { type: 'application/json' });
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `greyzone_save_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('セーブを書き出した — このファイルを別のPCで読み込めば続きから遊べる', 'good');
}

export function importSave(game) {
  if (game?.rangeMode) { toast('射撃場・訓練を出てから読み込んでください', 'warn'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files?.[0];
    if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (o?.format !== FORMAT || !o.data || typeof o.data !== 'object') throw new Error('format');
      if (!o.data.greyzone_profile_v1) throw new Error('no profile');
      if (!confirm('このPCの今のセーブを、読み込むファイルの内容で上書きします。よろしいですか？')) return;
      // keep a safety copy of the current profile
      const cur = localStorage.getItem('greyzone_profile_v1');
      if (cur) localStorage.setItem('greyzone_backup_before_import', cur);
      for (const [k, v] of Object.entries(o.data)) if (k.startsWith(PREFIX) && typeof v === 'string') localStorage.setItem(k, v);
      if (game?.profile) game.profile.save = () => true;   // nothing may write the old profile over the imported one before the reload
      toast('セーブを読み込んだ — 再読み込みします', 'good');
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      toast('読み込めなかった — GREYZONE のセーブファイルではないか、壊れている', 'warn');
    }
  };
  inp.click();
}

export const saveTransferHTML = () => `<div class="gz-xs-sec">セーブデータ<em>SAVE DATA</em><span>セーブはブラウザごとに保存される。別のPCで続きを遊ぶときは書き出したファイルを読み込む</span></div>
  <div class="gz-set-row"><label><b>セーブの引っ越し</b><em>TRANSFER</em></label>
    <div style="display:flex;gap:8px"><button class="gz-btn" data-save-export>書き出す<em>EXPORT</em></button><button class="gz-btn" data-save-import>読み込む<em>IMPORT</em></button></div></div>`;

export function bindSaveTransfer(el, game) {
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-save-export]')) exportSave(game);
    else if (e.target.closest('[data-save-import]')) importSave(game);
  });
}
