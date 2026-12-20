// Raid conditions picker (time of day / weather) shown next to the DEPLOY button.
// The choice is stored in game.raidOpts = { time, weather } ('random' allowed) and read by
// startRaid → game.weather.begin(). Persisted in localStorage.
import { TIMES, WEATHERS, DEFAULT_OPTS, conditionIcon } from '../weather.js';

const KEY = 'greyzone_raidopts';
const RANDOM = { label: 'ランダム', en: 'RANDOM' };

export function loadRaidOpts() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && (TIMES[o.time] || o.time === 'random') && (WEATHERS[o.weather] || o.weather === 'random')) return { time: o.time, weather: o.weather };
  } catch (e) { /* */ }
  return { ...DEFAULT_OPTS };
}
function saveRaidOpts(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* */ } }

const GROUPS = {
  time: { title: '時間帯', en: 'TIME', list: TIMES },
  weather: { title: '天候', en: 'WEATHER', list: WEATHERS },
};
const entry = (g, k) => (k === 'random' ? RANDOM : GROUPS[g].list[k]);

/** HTML for the compact picker button (also usable inside another deploy dialog). */
export function raidConditionsHTML(opts) {
  const t = entry('time', opts.time), w = entry('weather', opts.weather);
  return `<div class="gz-rc" data-rc><button class="gz-rc-chip" data-rc-open title="時間帯・天候を選択">
      <span class="gz-rc-k">時間帯・天候<em>CONDITIONS</em></span>
      <span class="gz-rc-v"><i>${conditionIcon(opts.time)}</i>${t.label}<span class="gz-rc-sep">/</span><i>${conditionIcon(opts.weather)}</i>${w.label}<b>▾</b></span>
    </button></div>`;
}

const groupHTML = (g, cur) => `<div class="gz-rc-grp"><div class="gz-rc-pop-h">${GROUPS[g].title}<em>${GROUPS[g].en}</em></div>` +
  ['random', ...Object.keys(GROUPS[g].list)].map((k) => {
    const en = entry(g, k);
    return `<button data-rc-g="${g}" data-rc-v="${k}" class="${cur === k ? 'sel' : ''}"><i>${conditionIcon(k)}</i><b>${en.label}</b><em>${en.en}</em>${k === DEFAULT_OPTS[g] ? '<small>標準</small>' : ''}</button>`;
  }).join('') + '</div>';

/** Wire the picker inside `host`. signal: AbortSignal to drop listeners on re-render. */
export function bindRaidConditions(host, game, { signal, sfx, onChange } = {}) {
  const box = host.querySelector('[data-rc]');
  if (!box) return;
  let pop = null;
  const close = () => { pop?.remove(); pop = null; box.querySelector('.gz-rc-chip')?.classList.remove('open'); };
  const rerender = () => {
    const tmp = document.createElement('div');
    tmp.innerHTML = raidConditionsHTML(game.raidOpts);
    box.innerHTML = tmp.firstElementChild.innerHTML;
  };
  const fill = () => {
    pop.innerHTML = `<div class="gz-rc-cols">${groupHTML('time', game.raidOpts.time)}${groupHTML('weather', game.raidOpts.weather)}</div>
      <div class="gz-rc-pop-f">夜は暗く、ライトや発砲炎で敵に見つかりやすい（暗視装置が有効）。雨は足音をかき消し、濃霧は互いの視界を大きく狭める。</div>`;
  };
  box.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-rc-open]');
    if (!chip) return;
    e.stopPropagation();
    if (pop) { close(); return; }
    sfx?.('uiClick');
    chip.classList.add('open');
    pop = document.createElement('div');
    pop.className = 'gz-rc-pop';
    fill();
    const r = chip.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 388, r.right - 380))}px`;
    pop.style.top = `${r.bottom + 6}px`;
    pop.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const b = ev.target.closest('[data-rc-v]');
      if (!b) return;
      game.raidOpts = { ...game.raidOpts, [b.dataset.rcG]: b.dataset.rcV };
      saveRaidOpts(game.raidOpts);
      sfx?.('uiClick');
      fill();
      rerender();
      onChange?.(game.raidOpts);
      box.querySelector('.gz-rc-chip')?.classList.add('open');
    });
    document.body.appendChild(pop);
    // flip above the chip when it would run off the bottom (e.g. inside the map-select dialog footer)
    if (r.bottom + 6 + pop.offsetHeight > window.innerHeight - 8) pop.style.top = `${Math.max(8, r.top - 6 - pop.offsetHeight)}px`;
  }, { signal });
  document.addEventListener('click', close, { signal });
  window.addEventListener('resize', close, { signal });
  signal?.addEventListener('abort', close);
}

/**
 * Initialise game.raidOpts for the hideout. The picker itself now lives in the map-select
 * dialog (opened by DEPLOY) — the header was too crowded at 1280px. Pass { header: true }
 * to also mount the chip right before the DEPLOY button.
 */
export function mountRaidConditions(hideout, { header = false } = {}) {
  const game = hideout.game;
  if (!game) return;
  if (!game.raidOpts) game.raidOpts = loadRaidOpts();
  if (!header) return;
  const deploy = hideout.root.querySelector('[data-deploy]');
  if (!deploy || hideout.root.querySelector('[data-rc]')) return;
  deploy.insertAdjacentHTML('beforebegin', raidConditionsHTML(game.raidOpts));
  bindRaidConditions(deploy.parentElement, game, { signal: hideout.ac?.signal, sfx: (n) => hideout.sfx?.(n) });
}
