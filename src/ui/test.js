// Manual / automated test harness for the GREYZONE UI layer.
import { Profile, generateLoot, newItem } from '../inventory.js';
import { Hideout } from './hideout.js';
import { InventoryUI } from './inventory-ui.js';

const sfxLog = [];
const audio = { sfx: (n) => sfxLog.push(n) };
let profile = Profile.starter();
const game = {
  get profile() { return profile; },
  audio,
  settings: { sens: 1, vol: 0.8, quality: 'medium' },
  saves: 0,
  startRaid() { window.__started = (window.__started || 0) + 1; openRaid(); },
  saveProfile() { this.saves++; },
  resetProfile() { profile = Profile.starter(); },
  applySettings(s) { window.__settings = { ...s }; },
};

const health = {
  parts: {
    head: { hp: 35, max: 35 }, thorax: { hp: 61, max: 85 }, stomach: { hp: 30, max: 70 },
    armL: { hp: 0, max: 60 }, armR: { hp: 60, max: 60 }, legL: { hp: 48, max: 65 }, legR: { hp: 12, max: 65 },
  },
  bleeding: true, painkiller: 42, energy: 74,
};

const hideout = new Hideout(document.getElementById('menu-root'), game);
const inv = new InventoryUI(document.getElementById('inv-root'), {
  audio,
  getHealth: () => health,
  onChange: () => { window.__changes = (window.__changes || 0) + 1; },
  onUse: (item, grid) => {
    window.__used = item.id;
    if (item.uses > 1) item.uses -= 1; else grid?.remove(item);
    return true;
  },
});

let lootGrid = null;
function openRaid(withLoot = true) {
  hideout.hide();
  lootGrid = generateLoot('weaponbox', Math.random, 2);
  if (window.__seedExtra) lootGrid.autoAdd(newItem('a_9ap', { count: 20 }));
  inv.open({ profile, mode: 'raid', loot: withLoot ? { title: '武器ケース', grid: lootGrid, revealed: new Set() } : null });
}

let last = performance.now();
function frame(t) {
  const dt = (t - last) / 1000; last = t;
  inv.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); if (inv.isOpen) inv.close(); else openRaid(); }
});

document.getElementById('b-raid').onclick = () => openRaid(true);
document.getElementById('b-raid-empty').onclick = () => openRaid(false);
document.getElementById('b-hideout').onclick = () => { inv.close(); hideout.show(); };
document.getElementById('b-result').onclick = () => {
  inv.close();
  hideout.showResult({
    status: 'survived', time: 734, kills: 3, extractName: '北ゲート', killedBy: null, carriedValue: 284500, xp: 1850,
    foundItems: [newItem('l_gpu'), newItem('w_kr556', { loaded: 12 }), newItem('l_watch'), newItem('a_556ap', { count: 40 }), newItem('m_kit'), newItem('l_radio'), newItem('cash', { count: 24000 })],
  });
};

window.__t = { game, hideout, inv, get profile() { return profile; }, sfxLog, openRaid, get lootGrid() { return lootGrid; } };
hideout.show();
