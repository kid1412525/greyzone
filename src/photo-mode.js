// フォトモード: pauses the raid completely (main.js loop returns early while active), free camera limited to a small
// radius around the player, filters via one extra ShaderPass, PNG capture right after composer.render().
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import './ui/photo-mode.css';

const MAX_R = 12;          // metres from the entry position (no scouting)
const FILTERS = [['none', 'なし'], ['mono', 'モノクロ'], ['sepia', 'セピア'], ['film', 'フィルム調'], ['cool', '寒色'], ['warm', '暖色']];

const PhotoShader = {
  uniforms: { tDiffuse: { value: null }, uMode: { value: 0 }, uExpo: { value: 1 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uMode, uExpo, uTime; varying vec2 vUv;
    float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExpo;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      if (uMode > 0.5 && uMode < 1.5) c = vec3(l);
      else if (uMode < 2.5 && uMode > 1.5) c = vec3(l) * vec3(1.12, 0.92, 0.68) + 0.015;
      else if (uMode < 3.5 && uMode > 2.5) {
        c = mix(vec3(l), c, 0.8) * vec3(1.04, 1.0, 0.93);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 1.5;
        c += (h12(vUv * vec2(1731.0, 977.0) + fract(uTime) * 91.0) - 0.5) * 0.09;
      }
      else if (uMode < 4.5 && uMode > 3.5) c = mix(vec3(l), c, 0.9) * vec3(0.86, 0.98, 1.16);
      else if (uMode > 4.5) c = c * vec3(1.14, 1.0, 0.82);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const pad = (n) => String(n).padStart(2, '0');

export class PhotoMode {
  constructor(game) {
    this.g = game; this.active = false;
    this.keys = new Set();
    this.center = new THREE.Vector3();
    this.saved = null; this.pass = null; this.ui = null;
    this.s = { fov: 70, roll: 0, expo: 0, filter: 0, dof: 0, vm: false, panel: true };
    this.yaw = 0; this.pitch = 0; this.drag = false;
    window.addEventListener('keydown', (e) => this.onKey(e), true);
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), true);
    window.addEventListener('blur', () => { this.keys.clear(); this.drag = false; });
    window.addEventListener('mousedown', (e) => { if (this.active && e.button === 0 && !e.target.closest?.('#gz-photo-ui')) this.drag = true; });
    window.addEventListener('mouseup', () => { this.drag = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.active || !this.drag) return;
      const k = 0.0022 * (this.s.fov / 70);
      this.yaw -= e.movementX * k; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - e.movementY * k));
    });
  }

  canEnter() {
    const g = this.g, P = g.player;
    return g.state === 'raid' && !!P && !P.dead && !g.inv?.isOpen && !g.extracting && !g.map?.open && !this.active;
  }

  enter() {
    if (!this.canEnter()) return false;
    const g = this.g, cam = g.camera;
    this.saved = {
      pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov,
      vmVisible: g.vm.root.visible, viewPass: g.post.view.enabled,
      dofEn: g.post.dof.enabled, dofParams: { ...g.post.dof.params },
    };
    this.ensurePass();
    this.center.copy(cam.position);
    _e.setFromQuaternion(cam.quaternion, 'YXZ'); this.yaw = _e.y; this.pitch = _e.x;
    Object.assign(this.s, { fov: Math.round(cam.fov), roll: 0, expo: 0, filter: 0, dof: 0, vm: !!g.vm.root.visible, panel: true });
    this.buildUI(); this.syncUI();
    document.getElementById('pause')?.classList.remove('show');
    g.showResumeHint?.(false);
    g.input.exitLock(); g.input.keys.clear(); g.input.clearMouseButtons();
    this.keys.clear();
    this.active = true;
    for (const b of g.bots?.bots || []) if (b.v && b.pos.distanceTo(cam.position) < 30) b.v.level(0);   // the free camera may go right up to people: full models (src/chars); back to normal with the next game frame
    document.body.classList.add('gz-photo-mode');
    this.ui.classList.add('show');
    this.apply();
    return true;
  }

  exit() {
    if (!this.active) return;
    const g = this.g, S = this.saved, cam = g.camera;
    this.active = false; this.drag = false; this.keys.clear();
    document.body.classList.remove('gz-photo-mode');
    this.ui.classList.remove('show');
    cam.position.copy(S.pos); cam.quaternion.copy(S.quat); cam.fov = S.fov; cam.updateProjectionMatrix();
    g.vm.root.visible = S.vmVisible; g.post.view.enabled = S.viewPass;
    g.post.dof.enabled = S.dofEn; Object.assign(g.post.dof.params, S.dofParams);
    this.pass.enabled = false;
    g.input.keys.clear(); g.input.just.clear();
    // the pointer lock was released on entry: show the pause menu (click to resume) like after a lock loss
    if (g.state === 'raid' && !g.forceControls) document.getElementById('pause')?.classList.add('show');
  }

  ensurePass() {
    if (this.pass) return;
    const comp = this.g.composer, idx = comp.passes.indexOf(this.g.post.fxaa);
    this.pass = new ShaderPass(PhotoShader);
    this.pass.enabled = false;
    comp.insertPass(this.pass, idx < 0 ? comp.passes.length : idx);
  }

  apply() {
    const g = this.g, s = this.s, cam = g.camera;
    cam.fov = s.fov; cam.updateProjectionMatrix();
    const u = this.pass.uniforms;
    u.uMode.value = s.filter; u.uExpo.value = Math.pow(2, s.expo);
    this.pass.enabled = s.filter !== 0 || s.expo !== 0;
    g.post.view.enabled = s.vm && this.saved.vmVisible;
    g.vm.root.visible = s.vm && this.saved.vmVisible;
  }

  onKey(e) {
    const g = this.g;
    if (e.code === 'F9' && !e.repeat) {
      e.preventDefault();
      if (this.active) this.exit(); else if (this.canEnter()) this.enter();
      return;
    }
    if (!this.active) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName) && e.code !== 'Escape') { if (e.code === 'Enter' || e.code === 'Space') e.target.blur?.(); else return; }
    if (['Space', 'ControlLeft', 'Tab', 'AltLeft'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.exit(); return; }
    if (e.repeat) { this.keys.add(e.code); return; }
    this.keys.add(e.code);
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); this.capture(); }
    else if (e.code === 'KeyH') { this.s.panel = !this.s.panel; this.ui.classList.toggle('hide-panel', !this.s.panel); }
    else if (e.code === 'KeyR') { this.s.roll = 0; this.syncUI(); }
  }

  /** Called from the main loop instead of the whole game update. */
  frame(rawDt) {
    const g = this.g;
    if (g.state !== 'raid') { this.exit(); g.input.endFrame(); return; }
    const dt = Math.min(rawDt, 0.05), K = this.keys, cam = g.camera, s = this.s;
    // roll
    if (K.has('KeyZ')) s.roll = Math.max(-45, s.roll - 40 * dt);
    if (K.has('KeyC') && !K.has('ControlLeft')) s.roll = Math.min(45, s.roll + 40 * dt);
    if (K.has('KeyZ') || K.has('KeyC')) this.syncUI(true);
    // move
    const sp = (K.has('ShiftLeft') || K.has('ShiftRight') ? 7 : 2.6) * dt;
    const f = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), r = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0);
    const u = (K.has('KeyE') || K.has('Space') ? 1 : 0) - (K.has('KeyQ') || K.has('ControlLeft') ? 1 : 0);
    if (f || r || u) {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch), sn = Math.sin(this.pitch);
      _d.set(-sy * cp * f + cy * r, sn * f + u, -cy * cp * f - sy * r).multiplyScalar(sp);
      this.tryMove(cam.position, _d);
    }
    _e.set(this.pitch, this.yaw, THREE.MathUtils.degToRad(this.s.roll), 'YXZ');
    cam.quaternion.setFromEuler(_e);
    // depth of field: auto focus on whatever is at the centre
    const D = g.post.dof;
    if (s.dof > 0) {
      cam.getWorldDirection(_v);
      const h = g.phys.raycast(cam.position.x, cam.position.y, cam.position.z, _v.x, _v.y, _v.z, 80);
      const dist = h ? h.t : 40;
      D.params.focus += (dist - D.params.focus) * Math.min(1, dt * 8);
      D.params.range = Math.max(0.8, D.params.focus * 0.3); D.params.nearK = 0.5; D.params.periph = 0; D.params.blur = s.dof;
      D.enabled = true;
    } else D.enabled = false;
    g.grade.uniforms.uTime.value = g.time % 100;
    this.pass.uniforms.uTime.value = (performance.now() / 1000) % 100;
    g.composer.render();
    g.input.endFrame();
  }

  /** Move by d (metres) keeping inside the sphere around the entry point and out of walls / floor. */
  tryMove(p, d) {
    const len = d.length(); if (len < 1e-6) return;
    const dx = d.x / len, dy = d.y / len, dz = d.z / len;
    const h = this.g.phys.raycast(p.x, p.y, p.z, dx, dy, dz, len + 0.3);
    if (h) return;   // blocked by a wall / floor / terrain: stay
    _v.copy(p).add(d);
    const off = _o.copy(_v).sub(this.center), l = off.length();
    if (l > MAX_R) off.multiplyScalar(MAX_R / l);
    _v.copy(this.center).add(off);
    // final floor check straight below the new spot (in case the path ray grazed it)
    const dn = this.g.phys.raycast(_v.x, _v.y + 0.5, _v.z, 0, -1, 0, 0.8);
    if (dn && dn.t < 0.7) _v.y = Math.max(_v.y, _v.y + 0.5 - dn.t + 0.3);
    p.copy(_v);
  }

  capture() {
    const g = this.g, canvas = g.renderer.domElement;
    // render right now (no preserveDrawingBuffer) and read the canvas in the same task → never black
    g.composer.render();
    canvas.toBlob((blob) => {
      if (!blob) { this.toast('保存に失敗しました', true); return; }
      const d = new Date();
      const name = `greyzone_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      this.lastShot = { name, size: blob.size, blob };
      this.toast(`保存しました: ${name}`);
    }, 'image/png');
    this.flash(); this.shutter();
  }

  flash() {
    const f = this.ui.querySelector('.ph-flash');
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }

  shutter() {
    const a = this.g.audio, c = a?.ctx;
    if (!c) return;
    try {
      const t = c.currentTime, out = a.ui || a.master;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.18), c.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) { const x = i / c.sampleRate; ch[i] = (Math.random() * 2 - 1) * (Math.exp(-x * 90) + (x > 0.07 ? Math.exp(-(x - 0.07) * 80) * 0.7 : 0)); }
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.8;
      const gn = c.createGain(); gn.gain.value = 0.5;
      src.connect(bp); bp.connect(gn); gn.connect(out); src.start(t);
    } catch (e) { /* audio is optional */ }
  }

  toast(msg, bad = false) {
    const t = this.ui.querySelector('.ph-toast');
    t.textContent = msg; t.classList.toggle('bad', bad); t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2600);
  }

  buildUI() {
    if (this.ui) return;
    const el = document.createElement('div');
    el.id = 'gz-photo-ui';
    el.innerHTML = `
      <div class="ph-flash"></div><div class="ph-toast"></div>
      <div class="ph-panel">
        <div class="ph-title">フォトモード<em>PHOTO MODE</em></div>
        <label class="ph-row"><span>視野角 FOV <b data-v="fov"></b></span><input type="range" data-k="fov" min="20" max="110" step="1"></label>
        <label class="ph-row"><span>ロール <b data-v="roll"></b></span><input type="range" data-k="roll" min="-45" max="45" step="1"></label>
        <label class="ph-row"><span>露出 <b data-v="expo"></b></span><input type="range" data-k="expo" min="-2" max="2" step="0.1"></label>
        <label class="ph-row"><span>被写界深度 <b data-v="dof"></b></span><input type="range" data-k="dof" min="0" max="8" step="0.5"></label>
        <div class="ph-row"><span>フィルター</span><div class="ph-filters">${FILTERS.map(([, n], i) => `<button data-f="${i}">${n}</button>`).join('')}</div></div>
        <label class="ph-check"><input type="checkbox" data-k="vm"> 武器を表示</label>
        <div class="ph-btns"><button class="ph-shot">撮影 <em>ENTER</em></button><button class="ph-exit">終了 <em>ESC</em></button></div>
        <div class="ph-keys"><kbd>WASD</kbd>移動 <kbd>Q</kbd>/<kbd>E</kbd>上下 <kbd>Shift</kbd>加速 <kbd>ドラッグ</kbd>視点 <kbd>Z</kbd>/<kbd>C</kbd>傾き <kbd>R</kbd>傾きリセット <kbd>H</kbd>パネル表示切替</div>
      </div>`;
    document.body.appendChild(el);
    this.ui = el;
    el.addEventListener('input', (e) => {
      const k = e.target.dataset?.k; if (!k) return;
      this.s[k] = e.target.type === 'checkbox' ? e.target.checked : parseFloat(e.target.value);
      this.apply(); this.syncUI(true);
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.f != null) { this.s.filter = +b.dataset.f; this.apply(); this.syncUI(); }
      else if (b.classList.contains('ph-shot')) this.capture();
      else if (b.classList.contains('ph-exit')) this.exit();
      b.blur();
    });
  }

  syncUI(keepInputs = false) {
    if (!this.ui) return;
    const s = this.s;
    for (const k of ['fov', 'roll', 'expo', 'dof']) {
      const i = this.ui.querySelector(`input[data-k="${k}"]`);
      if (!keepInputs || document.activeElement !== i) i.value = s[k];
      this.ui.querySelector(`[data-v="${k}"]`).textContent = k === 'expo' ? (s.expo > 0 ? '+' : '') + (+s.expo).toFixed(1) : k === 'roll' ? Math.round(s.roll) + '°' : String(+s.dof === 0 && k === 'dof' ? 'オフ' : Math.round(s[k] * 10) / 10);
    }
    this.ui.querySelector('input[data-k="vm"]').checked = s.vm;
    this.ui.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', +b.dataset.f === s.filter));
  }
}
