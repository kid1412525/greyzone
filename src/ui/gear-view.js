// GREYZONE — 装備の3D表示(右クリック「3Dで見る」)。ドラッグで回す・ホイールで拡大・Esc か × で閉じる。開いた時だけ読み込む。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { studio, BOXES, LAMPS } from './studio.js';
import { GEAR_FILES } from '../chars/gear/files.js';
import { ITEMS } from '../items.js';
import './gear-view.css';

const BASE = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/gear/';
let open = null;

export function openGearView(id, info = '') {
  open?.(); if (!GEAR_FILES[id]) return;
  const el = document.createElement('div'); el.className = 'gz-gv'; el.innerHTML = '<div class="gz-gv-stage"><canvas></canvas><p>読み込み中…</p><small>ドラッグで回す ・ ホイールで拡大 ・ ダブルクリックで元の向き</small></div><div class="gz-gv-side gz-tt gz-show"></div><button type="button" aria-label="閉じる">×</button>';
  const side = el.querySelector('.gz-gv-side'), stage = el.querySelector('.gz-gv-stage'), cv = el.querySelector('canvas'), note = el.querySelector('p'); side.innerHTML = info || ITEMS[id]?.name || ''; document.body.append(el);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.3;
  const scene = new THREE.Scene(); studio(R, scene, { boxes: BOXES, lamps: LAMPS });
  const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 20), turn = new THREE.Group(); scene.add(turn);
  let yaw, pitch, zoom, radius = 0.4, dead = false, drag = null, spin = true;
  const home = () => { yaw = -0.6; pitch = 0.18; zoom = 1; spin = true; }; home();
  const draw = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); turn.rotation.set(0, yaw, 0); const d = radius / Math.sin(cam.fov * Math.PI / 360) * zoom / Math.min(1, cam.aspect); cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, 0, 0); R.render(scene, cam); };
  let last = 0; const tick = (t) => { if (dead) return; if (spin && !drag) yaw += Math.min(0.05, (t - last) / 1000) * 0.4; last = t; draw(); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}${id}.glb?v=${GEAR_FILES[id][0]}`).then((g) => {
    if (dead) return free(g.scene);
    const box = new THREE.Box3().setFromObject(g.scene), c = box.getCenter(new THREE.Vector3()); radius = box.getSize(new THREE.Vector3()).length() / 2; g.scene.position.sub(c); turn.add(g.scene); note.remove();
  }).catch(() => { note.textContent = '読み込めなかった'; });
  const free = (o) => o.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); for (const t of [m.material.map, m.material.normalMap, m.material.roughnessMap]) t?.dispose(); m.material.dispose(); });
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; spin = false; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (!drag) return; yaw += (e.clientX - drag.x) * 0.01; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag.y) * 0.008)); drag = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', () => { drag = null; }); stage.addEventListener('pointercancel', () => { drag = null; });
  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.45, Math.min(1.8, zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });
  stage.addEventListener('dblclick', home);
  // the screens below must not hear the keys and the buttons of this window
  const key = (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); close(); } };
  for (const n of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'wheel']) el.addEventListener(n, (e) => e.stopPropagation());
  addEventListener('keydown', key, true);
  const close = () => { dead = true; open = null; removeEventListener('keydown', key, true); free(scene); scene.environment?.dispose(); R.dispose(); R.forceContextLoss(); el.remove(); };
  el.querySelector('button').addEventListener('click', close); open = close;
}
