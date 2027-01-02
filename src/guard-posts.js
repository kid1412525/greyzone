// ============================================================
// GREYZONE — guard posts: bots that hold a position on floors the nav grid can't reach.
// The nav grid (physics.js NavGrid) is a single ground-level layer, so on 北方研究施設 the
// regular patrol AI only walks 1F / the yard. Posts put sentries in B1, on 2F and on the roof:
// they stand (or pace a short, pre-checked straight line), scan their sector, turn towards
// noises and fight from where they stand — they never path-find off their floor.
// Rides on the `bot.ctl` hook of bots.js (same as the boss squads in src/bosses.js).
// ============================================================
import { Bot } from './bots.js';
import { rand } from './utils.js';

const B1 = -4.2, F2 = 4.2, RF = 8.4;
const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;   // bot yaw: atan2(dx, dz) → S faces +z

// { x, y, z, yaw, to?: {x, z} patrol leg (straight, obstacle-free), kind, p: spawn chance, arc: scan half-angle }
export const POSTS = {
  facility: [
    // B1 — parking, generator room (power switch), freight bay, storage
    { x: -22, y: B1, z: -36, yaw: S, to: { x: -6, z: -36 }, kind: 'drifter', p: 0.75 },
    { x: 7, y: B1, z: -40.5, yaw: S, kind: 'guard', p: 0.55, arc: 0.6 },
    { x: 24, y: B1, z: -46, yaw: S, kind: 'drifter', p: 0.55 },
    { x: 9, y: B1, z: -25, yaw: W, to: { x: 9, z: -20 }, kind: 'drifter', p: 0.5 },
    // 2F — corridor, open-plan office, comms room, infirmary, director's office
    { x: -24, y: F2, z: -34, yaw: E, to: { x: 24, z: -34 }, kind: 'drifter', p: 0.75 },
    { x: -24, y: F2, z: -24, yaw: N, kind: 'drifter', p: 0.6 },
    { x: 26, y: F2, z: -24, yaw: N, kind: 'drifter', p: 0.55 },
    { x: 21, y: F2, z: -42, yaw: S, kind: 'drifter', p: 0.45 },
    { x: 3, y: F2, z: -34.6, yaw: E, kind: 'guard', p: 0.4, arc: 0.5 },     // outside the director's office (its door is locked)
    // roof — helipad sentry + corner lookout
    { x: -14, y: RF, z: -31, yaw: S, to: { x: 14, z: -31 }, kind: 'guard', p: 0.6 },
    { x: -31, y: RF, z: -49, yaw: E, kind: 'drifter', p: 0.45, arc: 1.1 },
  ],
};

const CALM = new Set(['patrol', 'idle']);

class PostCtl {
  constructor(post) {
    this.post = post;
    this.leg = 1;                 // 1: heading to `to`, 0: heading home
    this.wait = rand(2, 6);
    this.phase = rand(0, 6.28);
    this.face = { x: 0, z: 0 };
  }

  /** Look over the sector. */
  scan(b, dt) {
    const P = this.post; this.phase += dt * 0.35;
    const a = P.yaw + Math.sin(this.phase) * (P.arc ?? 0.8);
    this.face.x = b.pos.x + Math.sin(a) * 6; this.face.z = b.pos.z + Math.cos(a) * 6;
    return this.face;
  }

  update(b, dt) {
    const P = this.post;
    b.moveDir = null;             // never follow the ground-level nav path
    b.wantCrouch = b.wantCrouch && (b.state === 'combat' || b.state === 'cover');
    if (CALM.has(b.state)) {
      if (b.lookAt) return undefined;          // something suspicious: base AI turns towards it
      if (P.to) {
        const tx = this.leg ? P.to.x : P.x, tz = this.leg ? P.to.z : P.z;
        const dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.5) {
          this.goT = (this.goT || 0) + dt;      // a wall on his beat: he turns round there instead of walking against it all raid
          if (this.goT > 1.5) { const gone = Math.hypot(b.pos.x - (this.gx ?? 1e9), b.pos.z - (this.gz ?? 1e9)); this.goT = 0; this.gx = b.pos.x; this.gz = b.pos.z; if (gone < 0.3) { this.leg ^= 1; this.wait = rand(3, 8); this.hold = this.wait; } }
          if (this.hold > 0) { this.hold -= dt; return this.scan(b, dt); }
          b.moveDir = { x: dx / d, z: dz / d, speed: 1.3 };
          this.face.x = tx; this.face.z = tz;
          return this.face;
        }
        this.wait -= dt;
        if (this.wait <= 0) { this.wait = rand(3, 8); this.leg ^= 1; }
      }
      return this.scan(b, dt);
    }
    if ((b.state === 'alert' || b.state === 'search') && b.lastSeen) {
      // heard something: turn and watch that way instead of walking off
      this.face.x = b.lastSeen.x; this.face.z = b.lastSeen.z;
      return this.face;
    }
    return undefined;              // combat / cover: base AI aims & shoots, just without moving
  }
}

/** Spawn the posts of the current map (call after Bots.populate). Returns the spawned bots. */
export function spawnGuardPosts(game) {
  const list = POSTS[game.world?.mapId];
  const mgr = game.bots, out = [];
  if (!list || !mgr) return out;
  for (const P of list) {
    if (Math.random() > (P.p ?? 0.7)) continue;
    const b = new Bot(mgr, P.kind || 'drifter', P.x, P.z, { x: P.x, z: P.z, camp: true });
    b.pos.y = P.y + 0.05; b.vel.set(0, 0, 0);
    b.yaw = P.yaw + rand(-0.4, 0.4);
    b.m.root.position.copy(b.pos);
    b.ctl = new PostCtl(P);
    b.post = P;
    mgr.bots.push(b);
    out.push(b);
  }
  return out;
}
