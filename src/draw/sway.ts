// Twigs that are touched. Each is a rod, stiff at its root: whoever walks through bends it aside, and behind them it swings back,
// a little too far, and comes to rest. How far the tip of each is bent stands in a small picture that the needles' shader reads.
import * as THREE from 'three';
import { BODY, type Vec } from '../rules/ground.ts';
import { smoothstep, vec } from './shapes.ts';

export const DROOP = 0.26; // a twig one long bends down by this towards its end
export const ROW = 64; // twigs in one row of the picture
const ROWS = 64, FLOATS = 4;
const REACH = 0.32, DRAUGHT = 2.2; // metres from the star within which needles are pushed, and stirred by the air as it goes by
const LOW = 0.2, HIGH = 1.7; // how far above its foot the star reaches down and up
const AT = [0.2, 0.4, 0.6, 0.8, 1]; // where along a twig it is felt for
const MOST = 0.42; // how far a tip is bent, as a part of its length
const LONGEST = 0.05; // seconds in one step
const MOVES = 1, BENT = 2; // what a twig does that does not simply lie as it grew: BENT, it is still, but something heavy hangs on it

type Rod = { p: THREE.Vector3; way: THREE.Vector3; up: THREE.Vector3; size: number; bend: THREE.Vector3; v: THREE.Vector3; rest: number; on: number; down: number; riders: { rod: number; k: number }[] }; // on: the twig it grows out of, or -1. down: how far its root has sunk with that one
export type Sway = {
  picture: THREE.DataTexture;
  count(): number;
  add(p: THREE.Vector3, way: THREE.Vector3, up: THREE.Vector3, size: number): number;
  at(rod: number, part: number, into: THREE.Vector3): THREE.Vector3; // where it is now, `part` from its root to its tip
  grows(rod: number, on: number, part: number): void; // out of another one, `part` along it: it goes down and up with that
  hangs(rod: number, down: number): void; // something heavy bends its tip down by so many metres, from now on
  knock(rod: number, x: number, y: number, z: number): void; // metres a second at its tip
  bent(first: number, count: number): boolean; // whether any of these lies otherwise than it grew
  moves(rod: number): boolean; // whether it did so just now
  show(star: { p: Vec; v: Vec } | null, dt: number): void; // null: it is not walking
};

/** `calm`: whether somebody has told their computer that things should move less. Then twigs bend, but do not swing. */
export function createSway(calm = { matches: false }): Sway {
  const rods: Rod[] = [], bends = new Float32Array(ROW * ROWS * FLOATS), awake = new Uint8Array(ROW * ROWS), picture = new THREE.DataTexture(bends, ROW, ROWS, THREE.RGBAFormat, THREE.FloatType);
  const q = vec(), off = vec();
  picture.needsUpdate = true;
  const at: Sway['at'] = (i, part, into) => {
    const { p, way, up, size, bend, down } = rods[i]!;
    into.copy(p).addScaledVector(way, size * part).addScaledVector(up, -DROOP * size * part * part).addScaledVector(bend, part * part);
    into.y += down;
    return into;
  };
  // Into the picture: how far the tip is bent, and how far the root has sunk.
  function write(i: number): void {
    const { bend, riders } = rods[i]!;
    bend.toArray(bends, i * FLOATS);
    for (const { rod, k } of riders) bends[rod * FLOATS + 3] = rods[rod]!.down = bend.y * k;
    picture.needsUpdate = true;
  }

  // Out of the star's way at once, and along with it.
  function brush(i: number, rod: Rod, star: { p: Vec; v: Vec }, dt: number): boolean {
    const { bend, v, size, way } = rod, speed = Math.hypot(star.v.x, star.v.z);
    let near = Infinity, part = 1;
    for (const t of AT) {
      at(i, t, q);
      const far = Math.hypot(q.x - star.p.x, q.y - Math.min(Math.max(q.y, star.p.y + LOW), star.p.y + HIGH), q.z - star.p.z) + (1 - t) * 0.2; // the tip rather than the root
      if (far < near) [near, part] = [far, t];
    }
    if (near > BODY + DRAUGHT) return false;
    at(i, part, q);
    off.set(q.x - star.p.x, 0, q.z - star.p.z);
    if (off.length() < 0.01) off.set(star.v.x, 0, star.v.z);
    // Only across the twig. Along it no bending gets it out of the way, and it would be pushed again with every step.
    const along1 = (off.x * way.x + off.z * way.z) / (way.x ** 2 + way.z ** 2 || 1), k = part * part;
    off.x -= way.x * along1;
    off.z -= way.z * along1;
    off.normalize();
    const stirs = speed * smoothstep(-near, -BODY - DRAUGHT, -BODY) * (calm.matches ? 0.4 : 1.5) * dt;
    v.x += (star.v.x / (speed || 1) + off.x * 0.6) * stirs;
    v.z += (star.v.z / (speed || 1) + off.z * 0.6) * stirs;
    if (near < BODY + REACH) {
      const more = Math.min((BODY + REACH - near) / Math.max(k, 0.3), size * MOST);
      bend.addScaledVector(off, more);
      const along = v.dot(off), wants = Math.max(0, star.v.x * off.x + star.v.z * off.z);
      if (along < wants) v.addScaledVector(off, wants - along);
      bend.clampLength(0, size * MOST);
    }
    return speed > 0.3 || near < BODY + REACH;
  }

  return {
    picture,
    count: () => rods.length,
    at,
    add(p, way, up, size) {
      if (rods.length === awake.length) throw new Error('more twigs than the picture has room for');
      return rods.push({ p: p.clone(), way: way.clone(), up: up.clone(), size, bend: vec(), v: vec(), rest: 0, on: -1, down: 0, riders: [] }) - 1;
    },
    grows(i, on, part) {
      rods[i]!.on = on;
      rods[on]!.riders.push({ rod: i, k: part * part });
    },
    hangs(i, down) {
      const rod = rods[i]!;
      if (Math.abs(rod.rest + down) < 0.001) return;
      rod.rest = -down;
      if (awake[i] === MOVES) return;
      rod.bend.y = rod.rest; // as slowly as snow gathers there is nothing to swing
      awake[i] = down ? BENT : 0;
      write(i);
    },
    knock(i, x, y, z) {
      const k = calm.matches ? 0.35 : 1;
      rods[i]!.v.add(q.set(x * k, y * k, z * k));
      awake[i] = MOVES;
    },
    bent(first, count) {
      for (let i = first; i < first + count; i++) if (awake[i]) return true;
      return false;
    },
    moves: (i) => awake[i] === MOVES || (rods[i]!.on >= 0 && awake[rods[i]!.on] === MOVES),
    show(star, dt) {
      dt = Math.min(dt, LONGEST);
      for (let i = 0; i < rods.length; i++) {
        const rod = rods[i]!, { p, size, bend, v } = rod, far = size + BODY + DRAUGHT;
        const close = star !== null && Math.abs(p.x - star.p.x) < far && Math.abs(p.z - star.p.z) < far && Math.abs(p.y - star.p.y) < far + HIGH && brush(i, rod, star, dt);
        if (!close && awake[i] !== MOVES) continue;
        // A longer twig swings more slowly. No two swing together.
        const pull = (calm.matches ? 60 : 210 + 70 * Math.sin(i * 2.4)) / size, slows = calm.matches ? 9 : 2.9;
        v.x += (-pull * bend.x - slows * v.x) * dt;
        v.y += (pull * (rod.rest - bend.y) - slows * v.y) * dt;
        v.z += (-pull * bend.z - slows * v.z) * dt;
        bend.addScaledVector(v, dt);
        awake[i] = close || v.lengthSq() + bend.x ** 2 + bend.z ** 2 + (bend.y - rod.rest) ** 2 > 1e-4 ? MOVES : rod.rest ? BENT : 0;
        if (awake[i] !== MOVES) {
          v.setScalar(0);
          bend.set(0, rod.rest, 0);
        }
        write(i);
      }
    },
  };
}
