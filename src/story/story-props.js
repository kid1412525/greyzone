// ============================================================
// GREYZONE — ストーリー資料のプロシージャル 3D (紙束・日誌・携帯無線機・写真).
// 近くでわずかに目立つ（弱い発光 + 小さなグロー）。マテリアルは共有 (初回のみ生成)。
// ============================================================
import * as THREE from 'three';
import { canvasTexture, glowTexture } from '../utils.js';

let M = null;
function mats() {
  if (M) return M;
  const lines = (bg, ink) => canvasTexture(128, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    for (let y = 14; y < h - 8; y += 9) c.fillRect(10, y, w - 20 - (Math.random() * 34 | 0), 2);
    c.fillStyle = 'rgba(120,80,40,.16)'; c.fillRect(0, 0, w, 6); c.fillRect(w - 6, 0, 6, h);
    c.strokeStyle = 'rgba(70,50,30,.35)'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
  }, { repeat: 1 });
  const photo = canvasTexture(64, (c, w, h) => {
    c.fillStyle = '#e8e2d0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#4a4a46'; c.fillRect(5, 5, w - 10, h - 18);
    const g = c.createLinearGradient(0, 5, 0, h - 13); g.addColorStop(0, '#7a8288'); g.addColorStop(1, '#2c302e');
    c.fillStyle = g; c.fillRect(5, 5, w - 10, h - 18);
    c.fillStyle = '#16181a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(14 + i * 9, 30, 3.2, 0, 7); c.fill(); c.fillRect(11 + i * 9, 33, 6, 12); }
  }, { repeat: 1 });
  M = {
    paper: new THREE.MeshStandardMaterial({ map: lines('#d9d2b8', '#3a3a38'), roughness: 0.92, emissive: '#3a3020', emissiveIntensity: 0.35 }),
    paperEdge: new THREE.MeshStandardMaterial({ color: '#cfc8ae', roughness: 0.95, emissive: '#3a3020', emissiveIntensity: 0.3 }),
    clip: new THREE.MeshStandardMaterial({ color: '#9aa0a4', roughness: 0.35, metalness: 0.8 }),
    cover: new THREE.MeshStandardMaterial({ color: '#7a5638', roughness: 0.7, emissive: '#4a2a10', emissiveIntensity: 0.55 }),
    band: new THREE.MeshStandardMaterial({ color: '#c0392c', roughness: 0.6, emissive: '#500', emissiveIntensity: 0.4 }),
    radio: new THREE.MeshStandardMaterial({ color: '#5a6248', roughness: 0.5, metalness: 0.35, emissive: '#1c2410', emissiveIntensity: 0.6 }),
    radioDark: new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.55, metalness: 0.5 }),
    led: new THREE.MeshBasicMaterial({ color: '#7cff90' }),
    photo: new THREE.MeshStandardMaterial({ map: photo, roughness: 0.55, emissive: '#2a2a28', emissiveIntensity: 0.35 }),
    photoEdge: new THREE.MeshStandardMaterial({ color: '#e8e2d0', roughness: 0.6 }),
    glow: new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe2a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }),
  };
  return M;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
function box(g, mat, w, h, d, x, y, z, ry = 0) {
  const me = new THREE.Mesh(BOX, mat); me.scale.set(w, h, d); me.position.set(x, y + h / 2, z); me.rotation.y = ry;
  me.castShadow = false; me.receiveShadow = true; g.add(me); return me;
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

/** → { group, yaw, glow, led? } — origin at the bottom of the object (y = surface). */
export function buildDocProp(d) {
  const m = mats(), g = new THREE.Group();
  const r = hash(d.id);
  if (d.kind === 'memo') {   // small stack of loose sheets with a clip
    box(g, m.paperEdge, 0.2, 0.022, 0.15, 0, 0, 0, 0.05);
    box(g, m.paper, 0.21, 0.004, 0.15, 0.004, 0.022, -0.002, 0.18 + r * 0.2);
    box(g, m.paper, 0.2, 0.003, 0.14, -0.01, 0.026, 0.008, -0.12);
    box(g, m.clip, 0.02, 0.012, 0.035, 0.085, 0.022, -0.04, 0.05);
  } else if (d.kind === 'diary') {   // small notebook, red band
    box(g, m.cover, 0.14, 0.03, 0.2, 0, 0, 0, 0.3 + r * 0.4);
    box(g, m.paperEdge, 0.125, 0.022, 0.19, 0.003, 0.004, 0, 0.3 + r * 0.4);
    box(g, m.band, 0.145, 0.032, 0.02, 0, 0, 0.03, 0.3 + r * 0.4);
  } else if (d.kind === 'radio') {   // handheld transceiver
    const b = box(g, m.radio, 0.065, 0.016, 0.15, 0, 0, 0, 0.5 + r * 0.6);    // lying flat
    const grill = box(g, m.radioDark, 0.048, 0.003, 0.045, 0, 0.016, 0.03, 0.5 + r * 0.6);
    const ant = new THREE.Mesh(CYL, m.radioDark); ant.scale.set(0.006, 0.12, 0.006); ant.rotation.x = Math.PI / 2; ant.position.set(0.018, 0.01, -0.12); ant.rotation.z = 0;
    const holder = new THREE.Group(); holder.rotation.y = 0.5 + r * 0.6; holder.add(ant); g.add(holder);
    const knob = new THREE.Mesh(CYL, m.radioDark); knob.scale.set(0.011, 0.012, 0.011); knob.position.set(0.02, 0.019, -0.05); holder.add(knob);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.008), m.led); led.position.set(-0.016, 0.018, -0.04); holder.add(led);
    void b; void grill;
  } else {   // photo
    box(g, m.photoEdge, 0.13, 0.002, 0.1, 0, 0, 0, 0.4 + r * 0.5);
    const p = box(g, m.photo, 0.115, 0.001, 0.085, 0, 0.002, 0, 0.4 + r * 0.5);
    void p;
  }
  const glow = new THREE.Sprite(m.glow.clone());
  glow.scale.set(0.55, 0.55, 1); glow.position.y = 0.09; glow.renderOrder = 5;
  g.add(glow);
  return { group: g, yaw: r * Math.PI * 2, glow, alive: false, base: null };
}

/** fade the faint glow in as the player approaches (and mute it once read) */
export function updateDocProp(pr, P, t, read) {
  const p = pr.group.position;
  const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z, (p.y - P.pos.y - 1) * 0.5);
  const near = Math.max(0, Math.min(1, (7 - d) / 5));
  const pulse = 0.65 + Math.sin(t * 3 + p.x) * 0.35;
  pr.glow.material.opacity = (read ? 0.05 : 0.5) * near * pulse;
}
