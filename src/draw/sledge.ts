// The walnut shell with the mouse in it: how it waits at the top, how both ride down, and how glad the mouse is at the bottom.
import * as THREE from 'three';
import type { Pad } from '../rules/ground.ts';
import { HOP, onGarland, shellAt, type Ride, type Riding } from '../rules/ride.ts';
import type { Star } from '../rules/star.ts';
import { company, createBubble } from './bubble.ts';
import type { Lamps } from './lamps.ts';
import { createShell, type Mood } from './mouse.ts';
import { createPress } from './press.ts';
import { air } from './shade.ts';
import { clamp, lerp, smoothstep, vec } from './shapes.ts';
import { dust } from './spark.ts';
import type { Seat } from './star.ts';

export type Ridden = {
  riding: Riding | null;
  foot: boolean; // the shell still stands at the bottom, after a ride
  done: boolean; // the mouse has been down once and is not afraid any more
  asks: boolean; pad: boolean; // show how to lean, and that for a controller
};
export type Sledge = {
  root: THREE.Group;
  mounds: Pad[]; // the snow that the shell stands on at both ends
  roll: number; // how far it is tilted to its right
  seat: Seat | null; // how the star sits in it
  show(now: Ridden, star: Star, eye: THREE.Vector3, dt: number): void;
};

const LEAN = 0.34, BANK = 0.5; // how far it tilts when the star leans, and in a bend
const SEES = 13; // metres from which the mouse sees the star come
const turned = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

export function createSledge(ride: Ride, lamps: Lamps): Sledge {
  const root = new THREE.Group(), shell = createShell(), bubble = createBubble(company), press = createPress('lean'), gold = dust(), fast = vec(), lamp = vec(), over = vec(), p = vec(), along = vec();
  const mood: Mood = { fear: 1, joy: 0, nod: 0, look: 0, flap: 0, turn: 0, hop: 0 };
  const ends = [0, ride.seconds].map((t) => onGarland(ride, t));
  let rested = 0; // seconds since the end of the last ride
  root.add(shell.root, bubble.mesh, press.mesh, gold.points);

  const sledge: Sledge = {
    root,
    mounds: ends.map(({ p: at }, i) => ({ id: `shell ${i}`, at: vec(at.x, at.y - 0.06, at.z), r: 2.1 })),
    roll: 0,
    seat: null,
    show({ riding, foot, done, asks, pad }, star, eye, dt) {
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
      feel(riding, foot, done, now.speed, along, star, away, time, dt);
      gold.show(over.copy(p).addScaledVector(along, -1.1), fast.copy(along).multiplyScalar(now.speed), slides ? smoothstep(now.speed, 9, 22) : 0, dt);
      lamps.now(over.copy(p).setY(p.y + 1), lamp);
      shell.show(p, along, sledge.roll, mood, lamp, time);
      bubble.show(over.copy(p).add(vec(0, 2.05, 0)), eye, [false], !riding && !foot && !done && away < 42 && away > 1.5, time, dt);
      press.show(over.set(star.p.x, star.p.y + 2.1, star.p.z), eye, asks, pad, time, dt);
    },
  };
  return sledge;

  function feel(riding: Riding | null, foot: boolean, done: boolean, speed: number, way: THREE.Vector3, star: Star, away: number, time: number, dt: number): void {
    const towards = turned(0, Math.atan2(star.p.x - p.x, star.p.z - p.z) - Math.atan2(way.x, way.z), 1), near = smoothstep(-away, -SEES, -SEES * 0.45);
    let want: Mood;
    if (riding) {
      // Its first ride begins with its paws at its mouth. By the first drop they are in the air.
      const brave = done ? 1 : smoothstep(riding.t, 3, 6.5), fast = smoothstep(speed, 15.5, 20) * brave * smoothstep(-riding.t, -ride.seconds - HOP, -ride.seconds + 3);
      want = { fear: 0.8 * (1 - brave), joy: fast, nod: -0.12 - 0.1 * fast, look: 0.25 * Math.sin(time * 0.9) * brave, flap: smoothstep(speed, 6, 21), turn: 0, hop: 0.05 * fast * Math.abs(Math.sin(time * 6)) };
    } else if (foot) {
      const wild = 0.35 + 0.65 * smoothstep(-rested, -7, -3);
      want = { fear: 0, joy: wild, nod: -0.15, look: 0, flap: 0, turn: towards, hop: 0.24 * wild * Math.abs(Math.sin(rested * 7)) };
    } else if (done) {
      want = { fear: 0, joy: near * (0.5 + 0.5 * Math.sin(time * 0.8)), nod: -0.05, look: 0, flap: 0, turn: near * towards, hop: near * 0.14 * Math.abs(Math.sin(time * 5)) };
    } else {
      // It has turned its back to the garland, and looks up at whoever comes. Now and then it looks round at the long way down.
      const looks = Math.sin(time * 0.8) > 0.75 ? 1 : 0;
      want = { fear: 1 - 0.5 * near * (1 - looks), joy: 0, nod: lerp(lerp(0.22, -0.2, near), 0.1, looks), look: looks * 1.35, flap: 0, turn: away < 30 ? towards : Math.PI, hop: 0 };
    }
    const part = 1 - Math.exp(-6 * dt);
    for (const key of ['fear', 'joy', 'nod', 'look', 'flap'] as const) mood[key] = lerp(mood[key], want[key], part);
    mood.turn = turned(mood.turn, want.turn, part);
    mood.hop = want.hop;
  }
}
