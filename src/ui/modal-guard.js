// 窓を開いた直後の外側クリックは無視する（「出撃する」の二度押しで、次の確認窓が閉じて取り消されないように）。
// 窓は全部 .gz-modal-wrap を body に足すので、ここ1か所で見る。中のボタンには触れない。
export const OUTSIDE_GRACE_MS = 400;
const born = new WeakMap();
new MutationObserver((list) => {
  for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('gz-modal-wrap')) born.set(n, performance.now());
}).observe(document.body, { childList: true });
window.addEventListener('click', (e) => {
  if (performance.now() - (born.get(e.target) ?? -Infinity) < OUTSIDE_GRACE_MS) e.stopImmediatePropagation();
}, true);
