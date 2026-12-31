// ============================================================
// GREYZONE — acoustic scene (音の環境): where is the listener, what is under the feet, what is in the way.
//
// Four times a second a handful of rays from the listener (13 of them, box physics → microseconds) decide:
//   env      'field' 'snow' 'urban' 'room' 'corridor' 'hall' 'metal', below ground 'tunnel' 'gallery' 'vault'  → reverb + tail of the gunshots (audio.js)
//   indoor   0 … 1, smoothed: mixes the outdoor / indoor ambience
//   open     0 … 1: how much of the horizon is open (doors, windows, broken walls let the outside in)
// surfaceAt(game, pos) names the floor material for footsteps, falling cases and grenades. New maps work without any
// entry here (box materials + roof test); a map can also set  world.surfaceKind = (x, y, z) => 'snow' | …,
// world.soundEnv = { out: 'field' | 'snow' | 'urban', amb: 'name of an ambience set' }  and
// world.soundPlaces = [[x0, z0, x1, z1, y0, y1, env], …]  (heights of the head; same list as PLACES below).
// ============================================================
import { terrainH, WATER_Y, inWater } from './terrain.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const S45 = Math.SQRT1_2;
const DIRS = [[1, 0], [S45, S45], [0, 1], [-S45, S45], [-1, 0], [-S45, -S45], [0, -1], [S45, -S45]];
const UPS = [[0.64, 0.77, 0], [-0.64, 0.77, 0], [0, 0.77, 0.64], [0, 0.77, -0.64]];

/** Outdoor character and ambience set per map. */
export const MAP_SOUND = {
  outskirts: { out: 'field', amb: 'outskirts' },
  facility: { out: 'snow', amb: 'facility' },
  metro: { out: 'urban', amb: 'metro' },
  harbor: { out: 'field', amb: 'harbor' },
  space: { out: 'snow', amb: 'space' },
  dam: { out: 'field', amb: 'dam' },
  launch: { out: 'field', amb: 'launch' },
};

/**
 * Places below ground (or inside a dam) with a sound of their own: [x0, z0, x1, z1, y0, y1, env], y = height of the head. They count where there is a roof above; the rays
 * measure everything else. vault: a hall as high as a house, ten seconds of walking long (station, stair well of the dam, reactor hall). gallery: arms out, both walls touched.
 */
export const PLACES = {
  metro: [[-40, -10, 40, 10, -7, -0.4, 'vault'], [-24, -26, 24, -10, -7, -0.4, 'hall'], [-88, -4, -40, 4, -7, -0.4, 'tunnel'], [40, -4, 88, 4, -7, -0.4, 'tunnel']],
  dam: [
    [-29.4, 31.6, 29.4, 34.4, 3.6, 7.4, 'gallery'], [-29.4, 31.6, 29.4, 34.4, 19.6, 23.4, 'gallery'], [-21.4, 9, -18.6, 32, 3.4, 7.4, 'gallery'], [18.6, 9, 21.4, 32, 3.4, 7.4, 'gallery'],
    [-37, 29.6, -29, 36.4, 3.4, 42, 'vault'], [29, 29.6, 37, 36.4, 3.4, 42, 'vault'], [-7.4, 25.6, 3.4, 31.6, 3.6, 7.4, 'room'], [24, -78, 56, -52, -5, -0.6, 'vault'],
  ],
  launch: [[-104, -46, -60, 2, 0, 40, 'vault'], [28, -52, 46, -34, -0.5, 4.4, 'hall'], [62, -52, 80, -34, -0.5, 4.4, 'hall'], [28, -32, 46, -20, -0.5, 4.4, 'room'], [10, -46, 28, -42, -0.5, 4.4, 'gallery'], [80, -46, 98, -42, -0.5, 4.4, 'gallery']],
  space: [[-18.3, 37.7, 18.3, 66.3, -7, 14, 'vault'], [-46.2, 40.8, -18, 61.2, -7, -1, 'hall'], [18, 48.8, 54.2, 56.2, -7, -1, 'tunnel']],
};

/** Standing water a finger deep: puddles as [x, z, half width, half depth], or whole floors, by map and height of the floor. */
const WET = {
  metro: [
    [-5.12, -4.85, [[-12, -6.5, 1.5, 1.05], [18, -8, 1.1, 0.8], [-33, 6, 1.6, 1.1], [3, 8, 1.2, 0.85], [32, 6.2, 1.4, 1], [-26, -8.4, 0.9, 0.65], [5, -20.5, 1.4, 1.1], [-9, -13.8, 1.1, 0.9], [17, -12.5, 1.3, 1], [30, -23.6, 1.3, 0.7], [75, -6.5, 1.4, 0.8]]],
    [-5.7, -5.2, [[-18, -2.2, 1.8, 0.8], [10, 2.4, 1.5, 0.7], [26, -1.6, 2.2, 1], [-34, -1.8, 1.4, 0.65], [-45, 1.5, 2, 1], [-72, -1.5, 2.4, 1.2], [-80, 2.4, 1.6, 0.8], [-54, -2.4, 1.2, 0.6], [50, -2, 2, 1], [64, 2.2, 1.6, 0.8], [76, -1.6, 2.2, 1.1]]],
  ],
  dam: [[3.7, 4.35, [[0, 33, 29.4, 1.2, 1], [-20, 22, 1.3, 9.5, 1], [20, 22, 1.3, 9.5, 1]]]],       // the lower gallery and its two ways out are never dry
};

// ---------------------------------------------------------------- floor materials
const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
const inAny = (L, x, z) => { for (const r of L) if (inR(r, x, z)) return true; return false; };
const BOX = { metal: 'metal', wood: 'wood', dirt: 'dirt', glass: 'concrete', flesh: 'dirt', snow: 'snow', concrete: 'concrete' };

// 旧第七物流区画: roads, gravel yards, trodden paths, grass elsewhere (map.js / maps/outskirts.js)
const O_ROAD = [[-5, -165, 5, 165], [-165, 56, 165, 64], [-165, -48, -5, -40], [5, -64, 165, -56]];
const O_GRAVEL = [[-140, -16, -68, 58], [-168, 103, -22, 123], [98, -34, 122, -10], [0, 90, 40, 138], [92, 16, 130, 52], [88, 92, 122, 126], [-88, 86, -50, 106]];
const O_YARD = [[-36, -26, 46, 36], [-136, -136, -88, -88], [8, -56, 44, -34], [76, -100, 108, -62], [-88, -38, -48, -20], [110, 125, 148, 152]];
// 北方研究施設: ploughed roads; the research building (tiles upstairs, bare concrete in the basement)
const F_ROAD = [[-4, -16, 4, 110], [-104, 40, 104, 48]];
const F_LAB = [-36, -52, 36, -16];

const GROUND = {
  outskirts(x, y, z, roof) {
    if (roof) return 'concrete';
    if (inWater(x, y, z)) return 'water';
    if (inAny(O_ROAD, x, z)) return 'concrete';
    if (inAny(O_GRAVEL, x, z)) return 'gravel';
    if (inAny(O_YARD, x, z)) return 'dirt';
    return 'grass';
  },
  facility(x, y, z, roof) {
    if (y < -1) return 'concrete';
    if (roof) return inR(F_LAB, x, z) ? 'tile' : 'concrete';
    return inAny(F_ROAD, x, z) ? 'concrete' : 'snow';
  },
  metro(x, y, z, roof) {
    if (y < -5.2) return 'gravel';                              // ballast of the track bed
    if (y < -1.2) return x > -67 && x < -55 && z < 4 ? 'gravel' : 'tile';   // crater ramp / platforms, ticket hall
    return roof ? 'tile' : 'concrete';
  },
  harbor(x, y, z, roof) {
    if (x > -25 && x < -15 && z > -127 && z < -99 && y < -0.6) return 'water';   // flooded underpass
    if (x > -6 && x < 68 && z > 10 && z < 24) return 'metal';                     // the ship
    if (y < -0.45) return y < -2.32 ? 'water' : 'mud';                             // tidal flat
    if (!roof && ((z > 10 && x < -89 && z > 56 && z < 72))) return 'gravel';       // west beach
    return 'concrete';
  },
};

const _near = [];
const FEET = new Set(['concrete', 'metal', 'wood', 'dirt', 'grass', 'gravel', 'snow', 'mud', 'water', 'wet', 'tile']);      // floors that have footsteps
const KIND = { asphalt: 'concrete', regolith: 'dirt', sand: 'dirt' };      // names a map uses for its looks
/** Floor material under a point at foot height: concrete metal wood dirt grass gravel snow mud water tile. */
export function surfaceAt(g, p) {
  const w = g.world, phys = g.phys;
  if (!w || !phys) return 'concrete';
  const own = w.surfaceKind;
  if (own) { const k = own.call(w, p.x, p.y, p.z); if (k) return FEET.has(k) ? k : KIND[k] || 'concrete'; }
  for (const [y0, y1, L] of WET[w.mapId] || []) if (p.y > y0 && p.y < y1) for (const [x, z, a, b, flat] of L) { const u = (p.x - x) / a, v = (p.z - z) / b; if (flat ? Math.abs(u) < 1 && Math.abs(v) < 1 : u * u + v * v < 1) return 'wet'; }
  let top = null;
  for (const b of phys.near(p.x, p.z, 0.2, _near)) if (Math.abs(b.y1 - p.y) < 0.12 && (!top || b.mat === 'metal')) top = b;
  if (top) return BOX[top.mat] || 'concrete';
  const hit = phys.raycast(p.x, p.y + 1, p.z, 0, 1, 0, 26), roof = !!(hit && hit.box && !hit.box.terrain);
  const f = GROUND[w.mapId];
  return f ? f(p.x, p.y, p.z, roof) : roof ? 'concrete' : 'dirt';
}

// ---------------------------------------------------------------- listener surroundings
export class SoundScene {
  constructor() {
    this.g = null;
    this.reset();
  }

  reset() {
    this.env = 'field'; this.next = ''; this.indoor = 0; this.want = 0; this.open = 1; this.level = 0; this.size = 20; this.t = -1; this.under = false;
  }

  /** The running game (raid / range) or null (menu, hideout). */
  bind(game) { this.g = game || null; this.reset(); }

  get active() { return !!(this.g && this.g.world && this.g.phys && (this.g.state === 'raid' || this.g.state === 'dying')); }
  get map() { return this.g?.world?.mapId || ''; }
  get info() { const w = this.g?.world; return w?.soundEnv || MAP_SOUND[w?.mapId] || { out: 'field', amb: 'outskirts' }; }

  /** Call every frame with the listener position and the audio clock; does work at 4 Hz. Returns true when something changed. */
  update(l, now) {
    if (!this.active) return false;
    const dt = this.t < 0 ? 1 : now - this.t;
    if (dt < 0.25) return false;
    this.t = now;
    const P = this.g.phys, x = l.x, z = l.z, y = l.y + 0.25;
    const up = P.raycast(x, y, z, 0, 1, 0, 30);
    const roof = up && up.box && !up.box.terrain ? up.t : Infinity;
    let slant = 0;
    for (const d of UPS) { const h = P.raycast(x, y, z, d[0], d[1], d[2], 16); if (h && h.box && !h.box.terrain) slant++; }
    const D = [];
    let metal = 0, open = 0, near = 0;
    for (const d of DIRS) {
      const h = P.raycast(x, y, z, d[0], 0, d[1], 60), t = h ? h.t : 60;
      D.push(t);
      if (h && h.box.mat === 'metal') metal++;
      if (t > 26) open++;
      if (t < 17) near++;
    }
    const want = roof < 15 ? (slant >= 2 ? 1 : 0.6) : slant >= 4 ? 0.5 : 0;
    this.want = want;
    this.indoor += (want - this.indoor) * clamp(dt * 3.2, 0, 1);
    this.open += (open / 8 - this.open) * clamp(dt * 3, 0, 1);
    this.level = l.y;
    let env = '';
    if (want >= 0.6) for (const q of this.g.world.soundPlaces || PLACES[this.g.world.mapId] || []) if (inR(q, x, z) && l.y > q[4] && l.y < q[5]) { env = q[6]; break; }
    this.under = !!env || (l.y < Math.min(-1, terrainH(x, z) + 2.4) && l.y < -1 && want > 0.5);
    if (env) this.size = env === 'gallery' ? 6 : 24;
    else if (want >= 0.6) {
      const w = [D[0] + D[4], D[1] + D[5], D[2] + D[6], D[3] + D[7]], a = Math.min(...w), b = Math.max(...w), h = Math.min(roof, 14) + 1.8, vol = a * b * h;
      this.size = (a + b) / 2;
      if (this.under && a < 4.4 && b > 14) env = 'gallery';
      else if (this.under && a > 10 && vol > 2600) env = 'vault';
      else if (this.under && (b > 24 || vol > 380)) env = 'tunnel';
      else if (metal >= 5 && vol < 420) env = 'metal';
      else if (a < 4.4 && b > 9 && b > a * 2.6) env = 'corridor';
      else if (vol > 620 || h > 6.4) env = 'hall';
      else env = 'room';
    } else {
      this.size = 40;
      env = near >= 4 ? 'urban' : this.info.out || 'field';
    }
    // two equal readings in a row before the reverb changes (doorways, passing under a pipe)
    if (env === this.env) { this.next = ''; return false; }
    if (env !== this.next) { this.next = env; return false; }
    this.env = env; this.next = '';
    return true;
  }

  /**
   * What is between the listener and a source? 0 = in sight, below 1 = something low, 1 = a wall, 2 = the floor above, 3 = the floor below.
   * The engine turns this into a duller and softer sound with more of the room in it (hearing people through walls is part of the game, hearing them
   * as if there were no wall is not). `ear`: how far above p the head of whoever makes the sound is (feet 1.6 m, a gun 0.2 m).
   */
  blocked(l, p, lift = 0.9, ear = 1.6) {
    if (!this.active) return 0;
    const P = this.g.phys, dx = p.x - l.x, dy = p.y + lift - l.y, dz = p.z - l.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1.2 || d > 140) return 0;
    const h = P.raycast(l.x, l.y, l.z, dx / d, dy / d, dz / d, d - 0.4);
    if (!h) return 0;
    if (h.box.terrain && Math.abs(dy) < 2.6) return d > 40 ? 0.5 : 0;     // a bump of the ground
    // one more ray half a metre higher: low cover does not muffle anything
    const dy2 = dy + 0.7, d2 = Math.sqrt(dx * dx + dy2 * dy2 + dz * dz);
    if (Math.abs(dy) < 2.6 && !P.raycast(l.x, l.y, l.z, dx / d2, dy2 / d2, dz / d2, d2 - 0.4)) return 0.25;
    const up = p.y + ear - l.y;
    return up > 2.6 ? 2 : up < -2.6 ? 3 : 1;
  }

  /** Floor material at a position (footsteps, cases, grenades). */
  surface(p) { try { return this.active ? surfaceAt(this.g, p) : 'concrete'; } catch (e) { return 'concrete'; } }
}

export { WATER_Y };
