// The walnut shell with the mouse in it: how it waits at the top, how both ride down, and how glad the mouse is at the bottom.
import * as THREE from 'three';
import { ASKS, HIDES, PEEPS, TIPS, type Dare } from '../rules/dare.ts';
import type { Pad } from '../rules/ground.ts';
import { HOP, onGarland, shellAt, type Ride, type Riding } from '../rules/ride.ts';
import type { Box } from '../rules/robin.ts';
import type { Star } from '../rules/star.ts';
import { boxOf, company, createBubble } from './bubble.ts';
import { calm } from './calm.ts';
import type { Lamps } from './lamps.ts';
import { createShell, type Mood } from './mouse.ts';
import { createPress } from './press.ts';
import { air } from './shade.ts';
import { clamp, lerp, smoothstep, vec } from './shapes.ts';
import { dust } from './spark.ts';
import type { Seat } from './star.ts';
import { onPicture } from './view.ts';

export type Ridden = {
  riding: Riding | null;
  foot: boolean; // the shell still stands at the bottom, after a ride
  dare: Dare | null; // how afraid the mouse is. Nothing once it has been down: then it cannot wait to go again
  asks: boolean; pad: boolean; // show how to lean, and that for a controller
};
export type Sledge = {
  root: THREE.Group;
  mounds: Pad[]; // the snow that the shell stands on at both ends
  roll: number; // how far it is tilted to its right
  seat: Seat | null; // how the star sits in it
  asks(camera: THREE.PerspectiveCamera): Box | null; // where the mouse is on the picture with its bubble, from when it shows its fear until it is aboard
  show(now: Ridden, star: Star, eye: THREE.Vector3, dt: number): void;
};

const LEAN = 0.34, BANK = 0.5; // how far it tilts when the star leans, and in a bend
const SEES = 13; // metres from which the mouse sees the star come
const REST: Mood = { fear: 0, joy: 0, smile: 0, shake: 0, out: 0, comes: 0, reach: 0, duck: 0, tip: 0, nod: 0, look: 0, flap: 0, turn: 0, hop: 0 };
const turned = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

export function createSledge(ride: Ride, lamps: Lamps): Sledge {
  const root = new THREE.Group(), shell = createShell(), bubble = createBubble(company), press = createPress('lean'), gold = dust(), fast = vec(), lamp = vec(), over = vec(), p = vec(), along = vec(), above = vec(); // above: where its bubble stands
  const mood = { ...REST };
  const ends = [0, ride.seconds].map((t) => onGarland(ride, t));
  let shows = false, rested = 0; // rested: seconds since the end of the last ride
  root.add(shell.root, bubble.mesh, press.mesh, gold.points);

  const sledge: Sledge = {
    root,
    mounds: ends.map(({ p: at }, i) => ({ id: `shell ${i}`, at: vec(at.x, at.y - 0.06, at.z), r: 2.1 })),
    roll: 0,
    seat: null,
    asks(camera) {
      if (!shows) return null;
      const box = boxOf(camera, above, p);
      return onPicture(camera, above).deep > 1 && box.right > -camera.aspect && box.left < camera.aspect ? box : null;
    },
    show({ riding, foot, dare, asks, pad }, star, eye, dt) {
      const time = air.uTime.value, t = riding ? riding.t : foot ? ride.seconds : 0, now = onGarland(ride, t), at = riding ? shellAt(ride, riding) : now.p;
      const slides = riding !== null && riding.t > 0 && riding.t < ride.seconds, away = Math.hypot(star.p.x - at.x, star.p.y - at.y, star.p.z - at.z);
      const a = onGarland(ride, t - 0.3).along, b = onGarland(ride, t + 0.3).along, bend = slides ? clamp((a.z * b.x - a.x * b.z) * -1, -0.6, 0.6) : 0;
      sledge.roll = lerp(sledge.roll, slides ? riding.lean * LEAN + bend * BANK : 0, 1 - Math.exp(-7 * dt));
      const down = riding ? 0.16 * riding.lean ** 2 : 0; // it leans over the side of the rope
      p.set(at.x, at.y - down + (slides ? 0.03 * Math.sin(time * 17) * smoothstep(now.speed, 4, 16) : 0), at.z);
      along.set(now.along.x, now.along.y, now.along.z);
      // It sits down when it has jumped in, and gets up to jump out.
      sledge.seat = riding ? { pitch: -Math.asin(now.along.y) * smoothstep(t, -0.2, 0.3), roll: sledge.roll, low: smoothstep(t, -0.15, 0.25) * smoothstep(-t, -ride.seconds, -ride.seconds + 0.3) } : null;
      rested = riding ? 0 : rested + dt;
      feel(riding, foot, dare, now.speed, along, star, away, time, dt);
      gold.show(over.copy(p).addScaledVector(along, -1.1), fast.copy(along).multiplyScalar(now.speed), slides ? smoothstep(now.speed, 9, 22) : 0, dt);
      lamps.now(over.copy(p).setY(p.y + 1), lamp);
      shell.show(p, along, sledge.roll, mood, lamp, time);
      shows = !riding && dare !== null && dare.t > 0 && away > 1.5;
      bubble.show(above.copy(p).setY(p.y + 2.05), eye, [false], shows && dare!.t > ASKS, time, dt);
      press.show(over.set(star.p.x, star.p.y + 2.1, star.p.z), eye, asks, pad, time, dt);
    },
  };
  return sledge;

  function feel(riding: Riding | null, foot: boolean, dare: Dare | null, speed: number, way: THREE.Vector3, star: Star, away: number, time: number, dt: number): void {
    const towards = turned(0, Math.atan2(star.p.x - p.x, star.p.z - p.z) - Math.atan2(way.x, way.z), 1), near = smoothstep(-away, -SEES, -SEES * 0.45);
    const sway = calm.matches ? 0 : time;
    let want: Partial<Mood>, quick = 6;
    if (riding) {
      // Its first ride begins with its paws at its mouth. By the first drop they are in the air.
      const brave = dare ? smoothstep(riding.t, 3, 6.5) : 1, fast = smoothstep(speed, 15.5, 20) * brave * smoothstep(-riding.t, -ride.seconds - HOP, -ride.seconds + 3);
      want = { fear: 0.8 * (1 - brave), shake: 0.6 * (1 - brave), smile: 2 * brave - 1, joy: fast, nod: -0.12 - 0.1 * fast, look: 0.25 * Math.sin(time * 0.9) * brave, flap: smoothstep(speed, 6, 21), hop: 0.05 * fast * Math.abs(Math.sin(time * 6)) };
      quick = 9;
    } else if (foot) {
      const wild = 0.35 + 0.65 * smoothstep(-rested, -7, -3);
      want = { smile: 1, joy: wild, nod: -0.15, turn: towards, hop: 0.24 * wild * Math.abs(Math.sin(rested * 7)) };
    } else if (!dare) {
      // It cannot wait to go again: out on the front end, and round to the star every other moment.
      const calls = near * smoothstep(Math.sin(time * 1.3), -0.2, 0.2);
      want = { smile: 1, out: 1 - calls, reach: 1 - calls, joy: calls, nod: -0.1, tip: 0.08 * (1 - calls), turn: calls * towards, hop: 0.13 * Math.abs(Math.sin(time * 6)) };
    } else if (dare.t < TIPS) want = { out: 1, reach: 1, smile: 0, nod: -0.55, look: 0.12 * Math.sin(sway * 4), tip: 0.07 + 0.05 * Math.sin(sway * 6), hop: 0.1 * Math.abs(Math.sin(sway * 6)) };
    else if (dare.t < HIDES) [want, quick] = [{ out: 0.7, fear: 0.5, joy: 0.5, smile: -1, nod: 0.5, flap: 0.6, tip: 0.27 }, 13]; // it dips, and there is nothing below
    else if (dare.t < PEEPS) [want, quick] = [{ duck: 1, fear: 1, shake: 1, smile: -1, nod: 0.2, tip: -0.06, turn: towards }, 13];
    else if (dare.t < ASKS) want = { duck: 0.5, fear: 1, shake: 0.6, smile: -1, nod: -0.1, turn: towards };
    else {
      // Now and then it looks round at the long way down.
      const looks = Math.sin((dare.t - ASKS) * 1.5) < -0.6 ? 1 : 0;
      want = { fear: 0.45 + 0.4 * looks, shake: 0.25 + 0.4 * looks, smile: -1, comes: 1 - 0.6 * looks, reach: 1 - looks, nod: -0.2 + 0.3 * looks, look: looks * (0.3 * Math.sin(sway * 13) - clamp(towards, -1.2, 1.2)), turn: towards };
    }
    if (calm.matches) [want, quick] = [{ ...want, shake: 0, hop: 0 }, 3];
    const next = { ...REST, ...want }, from = mood.turn, part = 1 - Math.exp(-quick * dt);
    for (const key of Object.keys(REST) as (keyof Mood)[]) mood[key] = lerp(mood[key], next[key], part);
    mood.turn = turned(from, next.turn, part);
    mood.hop = next.hop;
  }
}
