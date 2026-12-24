// How the star moves over the ground.
import { hold, spotAt, STEP_DOWN, type Ground, type Vec } from './ground.ts';

export type Input = { x: number; z: number; jump: boolean }; // direction in the world, length at most 1
export type Star = {
  p: Vec; v: Vec; air: boolean; face: number; shine: number; stride: number; highest: number;
  jumped: boolean; // the jump key has not been let go since it last made the star jump
};
export type StarEvent = 'step' | 'jump' | 'land' | 'bounce';

export const WALK = 6.4, JUMP = 8.6, GRAVITY = 21, FLOAT = 2.3, SHINE = 3;
const HIGH = 2.5, SLOW = 4; // further than HIGH below its highest point it floats down at SLOW
const LONGEST = 0.05; // seconds in one step, so that nothing jumps after a pause

export function newStar(p: Vec): Star {
  return { p: { ...p }, v: { x: 0, y: 0, z: 0 }, air: false, face: 0, shine: 0, stride: 0, highest: p.y, jumped: false };
}

export function shine(star: Star): void {
  star.shine = SHINE;
}

export function stepStar(star: Star, input: Input, g: Ground, dt: number): StarEvent[] {
  dt = Math.min(dt, LONGEST);
  const events: StarEvent[] = [];
  star.shine = Math.max(0, star.shine - dt);
  if (!input.jump) star.jumped = false;
  else if (!star.air && !star.jumped) {
    star.jumped = true;
    takeOff(star, JUMP);
    events.push('jump');
  }
  walk(star, input, g, dt);
  turn(star, dt);
  if (star.air) fly(star, input.jump, g, dt, events);
  else follow(star, g, dt, events);
  return events;
}

function takeOff(star: Star, speed: number): void {
  star.air = true;
  star.v.y = speed;
  star.highest = star.p.y;
}

// Over the ground: ease towards the wanted speed, and lose what pushes against an edge.
function walk(star: Star, input: Input, g: Ground, dt: number): void {
  const { p, v } = star, ease = 1 - Math.exp(-11 * dt);
  v.x += (input.x * WALK - v.x) * ease;
  v.z += (input.z * WALK - v.z) * ease;
  const to = { x: p.x + v.x * dt, y: p.y, z: p.z + v.z * dt };
  const got = hold(g, p, to, star.air);
  const bx = to.x - got.x, bz = to.z - got.z, blocked = Math.hypot(bx, bz);
  if (blocked > 0) {
    const push = (v.x * bx + v.z * bz) / blocked;
    if (push > 0) {
      v.x -= (bx / blocked) * push;
      v.z -= (bz / blocked) * push;
    }
  }
  p.x = got.x;
  p.z = got.z;
}

function turn(star: Star, dt: number): void {
  if (Math.hypot(star.v.x, star.v.z) <= 0.6) return;
  const off = Math.atan2(star.v.x, star.v.z) - star.face;
  const next = star.face + Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-12 * dt));
  star.face = Math.atan2(Math.sin(next), Math.cos(next));
}

function fly(star: Star, floating: boolean, g: Ground, dt: number, events: StarEvent[]): void {
  const { p, v } = star, before = p.y;
  const deep = Math.max(0, star.highest - p.y - HIGH);
  const limit = floating ? FLOAT : Math.max(SLOW, JUMP - 4 * deep);
  v.y = Math.max(v.y - GRAVITY * dt, -limit);
  p.y += v.y * dt;
  const spot = spotAt(g, p);
  if (!spot) { // so high that the only ground is out of reach: no higher than this
    p.y = before;
    v.y = 0;
    return;
  }
  star.highest = Math.max(star.highest, p.y);
  if (v.y > 0 || p.y > spot.y) return;
  p.y = spot.y;
  if (spot.bounce) {
    takeOff(star, spot.bounce);
    events.push('bounce');
  } else {
    star.air = false;
    v.y = 0;
    events.push('land');
  }
}

// On foot the height is the ground's, and a step comes down for every pi of stride.
function follow(star: Star, g: Ground, dt: number, events: StarEvent[]): void {
  const spot = spotAt(g, star.p);
  if (!spot) return;
  if (star.p.y - spot.y > STEP_DOWN) return takeOff(star, 0); // put down above the ground: it floats down
  star.p.y = spot.y;
  const before = star.stride;
  star.stride += Math.hypot(star.v.x, star.v.z) * dt * 1.75;
  if (Math.floor(star.stride / Math.PI) > Math.floor(before / Math.PI)) events.push('step');
}
