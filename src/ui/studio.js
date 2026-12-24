// ============================================================
// GREYZONE — the studio in which guns and parts are pictured on the screens (gunsmith.js, weapon-thumbs.js).
// Black guns are drawn by what they mirror: a dark room, one long soft box overhead, a wide dim one on the side
// of the eye, two narrow ones behind for the edges. The eye stands on the -X side, the muzzle points to its left (-Z).
// ============================================================
import * as THREE from 'three';

/** Soft boxes: place, size (width, height), brightness, colour. */
export const BOXES = {
  top: [[-1.2, 4.2, 0.2], [11, 1.7], 7.5, '#fff8ef'],
  side: [[-5.2, 1.9, -1.6], [8, 2.5], 1.7, '#eef4ff'],
  low: [[-4.4, -2.6, 1.0], [9, 0.8], 0.55, '#ffe9d2'],
  backL: [[3.2, 2.4, -4.6], [1.1, 4.4], 7.0, '#dfeaff'],
  backR: [[3.4, 1.8, 4.8], [0.9, 4.0], 4.5, '#ffe6cc'],
};
export const LAMPS = { key: [[-1.5, 2.1, -0.9], 2.0, '#fff3e4'], rim: [[1.4, 1.1, -0.7], 1.8, '#cfe0ff'], room: 0.016, env: 1 };

export function studio(r, scene, { boxes = BOXES, lamps = LAMPS } = {}) {
  const room = new THREE.Scene(); room.background = new THREE.Color().setScalar(lamps.room);
  for (const [p, [w, h], i, c] of Object.values(boxes)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); if (Math.abs(p[1]) > 3) m.rotateZ(Math.PI / 2); room.add(m); }
  const pm = new THREE.PMREMGenerator(r); scene.environment?.dispose(); scene.environment = pm.fromScene(room, 0.012).texture; scene.environmentIntensity = lamps.env; pm.dispose();
  room.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  for (const l of [...scene.children]) if (l.isLight) scene.remove(l);
  for (const [p, i, c] of [lamps.key, lamps.rim]) { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); scene.add(l); }
  scene.userData.studio = (o) => studio(r, scene, o);
}
