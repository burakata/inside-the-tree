// What is nice to touch: baubles ring and swing, branches drop their snow. It gives nothing, is not kept, and nothing leads to it.
import * as THREE from 'three';
import { calm } from './draw/calm.ts';
import { onPicture, type View } from './draw/view.ts';
import type { World } from './draw/world.ts';
import type { Place } from './places/place.ts';
import { hidden, type Vec } from './rules/ground.ts';
import { LIGHTS, touches, type Robin } from './rules/robin.ts';
import { WALK, type Star, type StarEvent } from './rules/star.ts';
import { middleOf, newLoad, newSwing, push, shake, stepLoads, stepSwings, type Shaken, type Touched } from './rules/touch.ts';
import type { Sound } from './sound/notes.ts';

type Game = { place: Place; star: Star; view: View; world: World; sound: Sound };
export type Toucher = {
  /** `rides`: down the garland, where the star touches nothing. `robin`: the second player's. */
  step(now: { events: StarEvent[]; rides: boolean; robin: Robin | null }, dt: number): void;
};

const TIP = 0.5; // half as wide as a branch is for the robin
const FLIES = 0.3; // how fast the robin has to be flown to set anything off, in half heights of the picture a second

export function createTouch({ place: { branches, ground }, star, view, world, sound }: Game): Toucher {
  const { baubles } = world, swings = baubles.map(newSwing), loads = branches.map(newLoad);
  const seats = [...baubles.map(({ r }, i) => ({ at: () => middleOf(baubles[i]!, swings[i]!), r })), ...branches.map(({ from, to }) => { const at = mix(from, to, 0.75); return { at: () => at, r: TIP }; })]; // where the robin meets each
  let under = new Set<number>(); // what the robin is flying through: the baubles by their numbers, and after them the branches

  return {
    step({ events, rides, robin }, dt) {
      const body = rides ? null : star, landed = events.includes('land') || events.includes('bounce');
      const rung = stepSwings(baubles, swings, body, dt), shaken = stepLoads(branches, loads, body, landed, dt);
      if (robin && !rides) fly(robin, rung, shaken);
      if (calm.matches) for (const swing of swings) if (!swing.near) for (const k of ['vx', 'vz'] as const) swing[k] *= Math.exp(-4 * Math.min(dt, 0.05)); // straight back to rest: with less it would swing to and fro, with more it would creep
      for (const { i, hard } of rung) sound.chimes(baubles[i]!.r, hard);
      if (shaken.length) sound.rustles(Math.max(...shaken.map(({ hard }) => hard)), Math.max(...shaken.map(({ fell }) => fell)));
      world.touched({ star: body, swings, loads, rung, shaken }, dt);
    },
  };

  // The robin lives on the picture, so there it flies into what the star would have to walk to.
  function fly(robin: Robin, rung: Touched[], shaken: Shaken[]): void {
    const { camera } = view, half = Math.tan((camera.fov * Math.PI) / 360), speed = Math.hypot(robin.vx * camera.aspect, robin.vy), before = under;
    under = new Set();
    if (speed < FLIES) return;
    const seen = seats.flatMap(({ at: where, r }, i) => {
      const at = where(), far = Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z);
      if (far > LIGHTS) return [];
      const { x, y, deep } = onPicture(camera, at);
      return deep > 1 && Math.abs(x) < 1 && Math.abs(y) < 1 && !hidden(ground.solids ?? [], camera.position, at) ? [{ i, x, y, r: r / (deep * half), far, deep }] : [];
    });
    under = new Set(touches(robin, seen, camera.aspect).on);
    for (const { i, deep } of seen) {
      if (!under.has(i) || before.has(i)) continue;
      const across = robin.vx * camera.aspect * deep * half, away = Math.abs(robin.vy) * deep * half; // to the right, and away from the eye if it flies up or down
      const { x, z } = new THREE.Vector3(across, 0, -away).applyQuaternion(camera.quaternion);
      const branch = i - baubles.length;
      if (branch >= 0) {
        const hard = Math.min(1, Math.max(0.2, Math.hypot(across, away) / WALK));
        shaken.push({ i: branch, hard, fell: shake(loads[branch]!, hard) });
      } else {
        const hard = push(swings[i]!, x, z);
        if (hard) rung.push({ i, hard });
      }
    }
  }
}

const mix = (a: Vec, b: Vec, part: number): Vec => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part });
