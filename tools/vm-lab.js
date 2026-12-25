// Test bench for the first-person view model (dev server only: /tools/vm-lab.html). The arms, guns and blades run exactly as in
// a raid — same ViewModel, camera, lights and environment — without loading the game around them.
//   lab.give(id, mods)   lab.step(state, frames)   lab.swing(k, {combo, heavy})   lab.reload(k, empty)   lab.inspect(k)
//   lab.sheet([[label, setup, camera?], …], cols, W, H) → PNG data URL
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ViewModel } from '/src/weapons.js';
import { loadHDRI } from '/src/postfx.js';
import { ITEMS } from '/src/items.js';
import { getArmRig, preloadWeaponModels } from '/src/weapon-models.js';
import { armMaterials } from '/src/arm-rig.js';
import * as MM from '/src/melee-motion.js';
import * as GH from '/src/gun-hands.js';
import * as FIT from '/tools/grip-fit-page.js';
import { GRIPS } from '/src/arm-grips.js';
import { modFits } from '/src/mods.js';

const canvas = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.setPixelRatio(1);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.01, 10);
const env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env; scene.environmentIntensity = 0.55; scene.background = new THREE.Color('#59605f');
const game = { renderer: R, scene: { environment: env, environmentRotation: new THREE.Euler() }, viewScene: scene };
const vm = new ViewModel(scene);
const base = { dt: 1 / 60, t: 0, ads: 0, sprint: 0, move: 0, mdx: 0, mdy: 0, inertia: { k: 1, back: 8 }, reload: -1, reloadPhase: undefined, reloadEmpty: false, med: false, magEmpty: false, swing: -1, heavy: false, combo: 0, pump: -1, switching: 0, lean: 0, grounded: true, inspect: -1, stance: { crawl: 0, dip: 0, prone: 0 } };
let T = 0;
const lab = {
  THREE, ITEMS, vm, cam, scene, R, MM, GH, FIT, GRIPS, base, modFits,
  loaders: { gltf: () => import('three/addons/loaders/GLTFLoader.js'), fbx: () => import('three/addons/loaders/FBXLoader.js') },      // to look at models before they are built in
  step(o = {}, n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { T += dt; vm.update({ ...base, t: T, dt, ...o }); } },
  give(id, mods = {}, over = {}, settle = 90) {
    const d = ITEMS[id], it = { id, uid: 'lab', loaded: d.mag || 0, mods: {}, ...over };
    for (const [k, m] of Object.entries(mods)) it.mods[k] = { id: m, uid: 'm' + k, mods: {} };
    vm.setWeapon(it, d); lab.step({}, settle); return it;
  },
  reload(k, empty = false, extra = {}, dur = 2.6) { lab.step({ reload: 0.001, reloadEmpty: empty, ...extra }); const n = Math.max(1, Math.round(k * dur * 60)); for (let i = 1; i <= n; i++) lab.step({ reload: k * i / n, reloadEmpty: empty, ...extra }); },
  swing(k, o = {}, dur = 0.5) { const n = Math.max(1, Math.round(k * dur * 60)); for (let i = 0; i <= n; i++) lab.step({ swing: Math.min(0.999, k * i / n), ...o }); },
  inspect(k, dur = 3) { const n = Math.max(1, Math.round(k * dur * 60)); for (let i = 0; i <= n; i++) lab.step({ inspect: k * i / n }); },
  async sheet(frames, cols = 4, W = 480, H = 270) {
    const rows = Math.ceil(frames.length / cols), cv = document.createElement('canvas'); cv.width = W * cols; cv.height = H * rows;
    const c2 = cv.getContext('2d'); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    for (let i = 0; i < frames.length; i++) {
      const [label, fn, camFn] = frames[i]; await fn?.();
      let c = cam; if (camFn) { c = cam.clone(); camFn(c); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
      R.render(scene, c);
      const x = (i % cols) * W, y = Math.floor(i / cols) * H; c2.drawImage(R.domElement, 0, 0, W, H, x, y, W, H);
      if (label) { c2.fillStyle = 'rgba(0,0,0,.6)'; c2.fillRect(x, y, Math.min(W, String(label).length * 7.2 + 8), 15); c2.fillStyle = '#ffe066'; c2.font = '12px sans-serif'; c2.fillText(label, x + 4, y + 12); }
      c2.strokeStyle = '#222'; c2.strokeRect(x, y, W, H);
    }
    return cv.toDataURL('image/png');
  },
};
window.lab = lab;
armMaterials();
Promise.all([preloadWeaponModels(), loadHDRI(game)]).then(async () => {
  for (const m of Object.values(armMaterials())) for (const k of ['map', 'normalMap', 'aoMap']) for (let i = 0; i < 100 && !m[k].image?.width; i++) await new Promise((r) => setTimeout(r, 50));
  lab.ready = !!getArmRig();
});
