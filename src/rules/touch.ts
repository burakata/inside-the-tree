// What the star touches for the fun of it: baubles that swing and ring, branches that drop their snow. None of it stops the
// star, gives anything or is kept. Every frame goes through all of them, so what is far off is left early.
import { BODY, type Vec } from './ground.ts';
import { WALK } from './star.ts';

export type Branch = { from: Vec; to: Vec; snow?: true };           // its root and its tip. snow: it carries some
export type Bauble = { hook: Vec; long: number; r: number };          // where it hangs, how far below that its middle is, how big it is
export type Body = { p: Vec; v: Vec };                                // p: its foot. It reaches from 0.2 to 1.7 above that, BODY to each side
export type Swing = { x: number; z: number; vx: number; vz: number; near: boolean; since: number }; // how far the middle of a bauble is from where it hangs at rest, and its speed. since: seconds since it last rang
export type Load = { snow: number; near: boolean; rest: number };     // snow: 1 all of it, 0 none. rest: seconds since it was last shaken
export type Touched = { i: number; hard: number };                    // hard: from 0 to 1
export type Shaken = Touched & { fell: number };                      // fell: how much of its snow came off, 0 if there was none

const FOOT = 0.2, HEAD = 1.7; // how far above its foot a body begins and ends
const LONGEST = 0.05; // seconds in one step, as for the star

const GRAVITY = 9.8, DAMP = 1.3; // a swing keeps e^-DAMP of its width each second
const OUT = 0.9; // of the cord: no further out than this
const STILL = 0.006, SLOW = 0.03; // nearer and slower than this is at rest
const APART = 0.1, AGAIN = 0.25, SOFTEST = 0.15, FAINT = 0.12, KNOCK = 2; // for a ring. KNOCK: so much faster than the bauble, whoever touches it already strikes it again
const DRAUGHT = 0.6, QUICK = 2.5, WIND = 0.1; // how near and how fast a body passes to stir the air, and what part of its speed that gives

const BRUSH = BODY + 0.25, LEFT = 0.15;
const LAND = 2.4, LAND_HIGH = 2.5;
const ALL = 0.5, CRUMB = 0.05, AWAY = 12, BACK = 9;

const clamp = (t: number, low: number, high: number) => (t < low ? low : t > high ? high : t);
const height = (long: number, x: number, z: number) => Math.sqrt(Math.max(long * long - x * x - z * z, 0));

export function newSwing(): Swing {
  return { x: 0, z: 0, vx: 0, vz: 0, near: false, since: AGAIN };
}

export function newLoad(branch: Branch): Load {
  return { snow: branch.snow ? 1 : 0, near: false, rest: 0 };
}

export function middleOf({ hook, long }: Bauble, { x, z }: Swing): Vec {
  return { x: hook.x + x, y: hook.y - height(long, x, z), z: hook.z + z };
}

function swingOn(long: number, s: Swing, dt: number): void {
  const pull = (GRAVITY / long) * dt, keep = Math.exp(-2 * DAMP * dt);
  s.vx = (s.vx - s.x * pull) * keep;
  s.vz = (s.vz - s.z * pull) * keep;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  const far = Math.hypot(s.x, s.z), most = OUT * long;
  if (far > most) { // the cord holds: stop there, and lose what goes further out
    const ux = s.x / far, uz = s.z / far, on = Math.max(s.vx * ux + s.vz * uz, 0);
    s.x = ux * most;
    s.z = uz * most;
    s.vx -= ux * on;
    s.vz -= uz * on;
  } else if (far < STILL && Math.hypot(s.vx, s.vz) < SLOW) {
    s.x = s.z = s.vx = s.vz = 0;
  }
}

// At least `speed` in the direction (ux, uz), keeping what it has across it.
function hasten(s: Swing, ux: number, uz: number, speed: number): void {
  const more = speed - (s.vx * ux + s.vz * uz);
  if (more <= 0) return;
  s.vx += ux * more;
  s.vz += uz * more;
}

function ring(s: Swing, speed: number): number {
  if (speed < SOFTEST || s.since < AGAIN) return 0;
  s.since = 0;
  return clamp(speed / WALK, FAINT, 1);
}

// Moves the bauble level and away from the body, along (ux, uz), until they no longer overlap or its cord is out.
function shove({ hook, long, r }: Bauble, s: Swing, { p }: Body, ux: number, uz: number, flat: number): void {
  const wx = p.x - hook.x, wz = p.z - hook.z, along = wx * ux + wz * uz, most = OUT * long;
  const clear = (off: number) => {
    const y = hook.y - height(long, wx + ux * off, wz + uz * off);
    return Math.hypot(off, y - clamp(y, p.y + FOOT, p.y + HEAD)) >= BODY + r;
  };
  let low = flat, high = Math.max(flat, Math.sqrt(Math.max(along * along - wx * wx - wz * wz + most * most, 0)) - along);
  for (let n = 0; n < 24; n++) { // if even the far end does not clear it, this stays there
    const half = (low + high) / 2;
    if (clear(half)) high = half;
    else low = half;
  }
  s.x = wx + ux * high;
  s.z = wz + uz * high;
}

// What the body does to one bauble in one step. Gives how hard it rings, or 0.
function meet(bauble: Bauble, s: Swing, body: Body): number {
  const { hook, long, r } = bauble, { p, v } = body, touch = BODY + r, reach = touch + DRAUGHT;
  const wide = reach + OUT * long;
  if (Math.abs(p.x - hook.x) > wide || Math.abs(p.z - hook.z) > wide
    || p.y + FOOT - reach > hook.y || p.y + HEAD + reach < hook.y - long) {
    s.near = false;
    return 0;
  }
  const dx = hook.x + s.x - p.x, dz = hook.z + s.z - p.z, root = height(long, s.x, s.z);
  const y = hook.y - root, dy = y - clamp(y, p.y + FOOT, p.y + HEAD);
  const flat = Math.hypot(dx, dz), far = Math.hypot(flat, dy);
  if (far >= touch) {
    if (far >= touch + APART) s.near = false;
    const speed = Math.hypot(v.x, v.z);
    if (!s.near && far < reach && speed > QUICK) {
      // Set and not added up, so that it is the same however long a step is; and never against a swing that is stronger.
      const wind = WIND * speed * (1 - (far - touch) / DRAUGHT);
      if (Math.hypot(s.vx, s.vz) < wind) hasten(s, v.x / speed, v.z / speed, wind);
    }
    return 0;
  }
  // Away from the body; right over its axis, the way it goes, or along x if it stands.
  const speed = Math.hypot(v.x, v.z);
  const ux = flat > 1e-6 ? dx / flat : speed > 0 ? v.x / speed : 1;
  const uz = flat > 1e-6 ? dz / flat : speed > 0 ? v.z / speed : 0;
  const rising = (s.x * s.vx + s.z * s.vz) / root; // root is never 0: the cord is never level
  const closing = far > 1e-6
    ? ((v.x - s.vx) * dx + (v.y - rising) * dy + (v.z - s.vz) * dz) / far
    : (v.x - s.vx) * ux + (v.z - s.vz) * uz;
  const hard = !s.near || closing > KNOCK ? ring(s, closing) : 0;
  s.near = true;
  shove(bauble, s, body, ux, uz, flat);
  hasten(s, ux, uz, v.x * ux + v.z * uz);
  return hard;
}

export function stepSwings(baubles: Bauble[], swings: Swing[], body: Body | null, dt: number): Touched[] {
  dt = Math.min(dt, LONGEST);
  const rung: Touched[] = [];
  for (let i = 0; i < baubles.length; i++) {
    const bauble = baubles[i]!, s = swings[i]!;
    s.since += dt;
    if (s.x || s.z || s.vx || s.vz) swingOn(bauble.long, s, dt);
    if (!body) {
      s.near = false;
      continue;
    }
    const hard = meet(bauble, s, body);
    if (hard) rung.push({ i, hard });
  }
  return rung;
}

export function push(swing: Swing, vx: number, vz: number): number {
  const speed = Math.hypot(vx, vz);
  if (speed === 0) return 0;
  hasten(swing, vx / speed, vz / speed, speed);
  return ring(swing, speed);
}

// How far the upright axis of a body at p is from the branch at t of its way from root to tip.
function farAt({ from, to }: Branch, p: Vec, t: number): number {
  const x = from.x + (to.x - from.x) * t - p.x, z = from.z + (to.z - from.z) * t - p.z;
  const y = from.y + (to.y - from.y) * t;
  return Math.hypot(x, y - clamp(y, p.y + FOOT, p.y + HEAD), z);
}

// The place on the branch nearest to the point at height y over p, as a part of its length. `up` 0 looks from above only.
function nearest({ from, to }: Branch, p: Vec, y: number, up: 0 | 1): number {
  const dx = to.x - from.x, dy = (to.y - from.y) * up, dz = to.z - from.z, len2 = dx * dx + dy * dy + dz * dz;
  return len2 > 0 ? clamp(((p.x - from.x) * dx + (y - from.y) * dy + (p.z - from.z) * dz) / len2, 0, 1) : 0;
}

// The shortest way between the two lines is at one of these three places.
function between(branch: Branch, p: Vec): number {
  return Math.min(
    farAt(branch, p, nearest(branch, p, 0, 0)),
    farAt(branch, p, nearest(branch, p, p.y + FOOT, 1)),
    farAt(branch, p, nearest(branch, p, p.y + HEAD, 1)),
  );
}

export function shake(load: Load, hard: number): number {
  load.rest = 0;
  const had = load.snow;
  let left = hard >= ALL ? 0 : had - Math.min(had, ALL);
  if (left < CRUMB) left = 0;
  load.snow = left;
  return had < CRUMB ? 0 : had - left;
}

// How hard the body shakes one branch in this step, or 0.
function brush(branch: Branch, load: Load, { p, v }: Body, landed: boolean): number {
  const { from, to } = branch, side = landed ? LAND : BRUSH + LEFT;
  // No touch and no landing reaches further in height than this.
  const under = LAND_HIGH, over = HEAD + BRUSH + LEFT;
  if ((from.x < p.x - side && to.x < p.x - side) || (from.x > p.x + side && to.x > p.x + side)
    || (from.z < p.z - side && to.z < p.z - side) || (from.z > p.z + side && to.z > p.z + side)
    || (from.y < p.y - under && to.y < p.y - under) || (from.y > p.y + over && to.y > p.y + over)) {
    load.near = false;
    return 0;
  }
  let hard = 0;
  const far = between(branch, p);
  if (far < BRUSH) {
    if (!load.near) hard = clamp(Math.hypot(v.x, v.y, v.z) / WALK, 0.2, 1);
    load.near = true;
  } else if (far >= BRUSH + LEFT) load.near = false;
  if (landed) {
    const t = nearest(branch, p, 0, 0);
    const flat = Math.hypot(from.x + (to.x - from.x) * t - p.x, from.z + (to.z - from.z) * t - p.z);
    if (flat <= LAND && Math.abs(from.y + (to.y - from.y) * t - p.y) <= LAND_HIGH) {
      hard = Math.max(hard, 1 - (0.5 * Math.max(flat - BRUSH, 0)) / (LAND - BRUSH));
    }
  }
  return hard;
}

export function stepLoads(branches: Branch[], loads: Load[], body: Body | null, landed: boolean, dt: number): Shaken[] {
  dt = Math.min(dt, LONGEST);
  const shaken: Shaken[] = [];
  for (let i = 0; i < branches.length; i++) {
    const branch = branches[i]!, load = loads[i]!;
    load.rest += dt;
    let hard = 0;
    if (body) hard = brush(branch, load, body, landed);
    else load.near = false;
    if (hard) shaken.push({ i, hard, fell: shake(load, hard) });
    else if (branch.snow && !load.near && load.rest > AWAY) load.snow = Math.min(1, load.snow + dt / BACK);
  }
  return shaken;
}
