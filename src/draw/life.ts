// What the gingerbread people do: the child that waits, runs and dances, and those who sweep, bake, wave and come out to look.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import { onErrand, type Errand } from '../rules/errand.ts';
import { beside, type Pad } from '../rules/ground.ts';
import type { Star } from '../rules/star.ts';
import type { Progress } from '../rules/wishes.ts';
import { buttons, createBubble } from './bubble.ts';
import { BAKERS_HAT, BROOM, drawFolk, figure, type Figure } from './folk.ts';
import { calm } from './calm.ts';
import type { Lamps } from './lamps.ts';
import { atWindow } from './roofs.ts';
import { air } from './shade.ts';
import { clamp, dice, lerp, smoothstep, vec } from './shapes.ts';

export type Life = {
  root: THREE.Group;
  mounds: Pad[]; // the snow for those who stand beside a bough
  child: THREE.Vector3; // the chest of the child, where its buttons go
  show(progress: Progress, since: number, star: Star, eye: THREE.Vector3, helped: boolean, dt: number): void; // helped: the key to give with is shown, in the place of the bubble
};

type Doing = 'sweeps' | 'bakes' | 'waves' | 'comes out';
type Resident = { figure: Figure; home: THREE.Vector3; beside: boolean; out: number; does: Doing; when: number; pushed: THREE.Vector3; noticed: number };

type Neighbour = { id: string; figure: Figure; home: THREE.Vector3; out: number; roof: THREE.Vector3; warm: number }; // roof: the cushion in front of the window. warm: from 0 to 1

const CHILD = 0.86, ROOM = 1.25, SEES = 8; // its size, how much room people make for the star, and from how far they see it
const FAR = 66; // from further away than this they are hardly to be made out, and are not drawn. The child is, because it is looked for
const SCARVES = ['#c23b32', '#f4eee0', '#3a6ea5', '#6f9a4a', '#e0a03a'];
const turned = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

export function createLife(place: Place, trip: Errand, lamps: Lamps): Life {
  const { roll, pick } = dice(31), root = new THREE.Group(), people: Resident[] = [], wish = place.wishes[0]!;
  // `left`: how far from the middle of the main way. They look across it.
  const live = (does: Doing, main: number, left: number, more: Partial<Figure> = {}, when = 0) => {
    const { p } = beside(place.ground, main, left), middle = beside(place.ground, main, 0).p, home = vec(p.x, p.y, p.z);
    const out = Math.atan2(middle.x - p.x, middle.z - p.z);
    people.push({ figure: figure(home, { turn: out, size: roll(0.92, 1.05), scarf: pick(SCARVES), ...more }), home, beside: Math.abs(left) > 2.6, out, does, when, pushed: vec(), noticed: 0 });
  };
  const { main, tower } = place.gate;
  live('waves', main - 1.6, tower - 1.05, { size: 0.95 });
  live('sweeps', 141, -1.35, { tool: BROOM });
  live('bakes', 162.4, -1.2, { tool: BAKERS_HAT, size: 1.08 });
  live('waves', 247, -3.1);
  // Behind closed doors until the lights come on.
  [146, 151.4, 155.5, 165.8, 168.6].forEach((at, i) => live('comes out', at, -1.3, { size: roll(0.8, 1.05) }, i * 0.35));

  // Those who live behind the windows of the small square.
  const neighbours = place.roofs.map((roof, i): Neighbour => {
    const { p, turn } = atWindow(roof);
    return { id: roof.id, figure: figure(p, { turn, size: 0.86, scarf: SCARVES[(i * 2) % SCARVES.length]! }), home: p, out: turn, roof: vec(roof.at.x, roof.at.y, roof.at.z), warm: 0 };
  });
  const child = figure(vec(trip.points[0]!.x, trip.points[0]!.y, trip.points[0]!.z), { size: CHILD, buttons: 0, scarf: '#2c8f86' });
  const folk = drawFolk(people.length + neighbours.length + 1), chest = vec(), over = vec(), spare = vec(), aside = vec(); // aside: how far the child has made room
  const bubble = createBubble(buttons(wish.needs.map((id) => place.things.find((thing) => thing.id === id)!).map(({ cover, at, high }) => cover ?? (at === high ? 'high' : 'open'))));
  root.add(folk.mesh, bubble.mesh);

  return {
    root,
    child: chest,
    mounds: [child.p, ...people.filter((it) => it.beside).map((it) => it.home)].map((p, i) => ({ id: `mound ${i}`, at: vec(p.x, p.y - 0.06, p.z), r: 1.15 })),
    show({ found, granted, open }, since, star, eye, helped, dt) {
      const time = air.uTime.value, given = granted.includes(wish.id), has = wish.needs.map((id) => found.includes(id));
      const at = vec(star.p.x, star.p.y, star.p.z);
      showChild(at, since, given, has.every(Boolean), time, dt);
      people.forEach((it, i) => showResident(it, at, since - trip.arrives - it.when, time + i * 1.7, dt));
      neighbours.forEach((it, i) => showNeighbour(it, at, open.includes(it.id), time + i * 0.9, dt));
      const seen = [child, ...people.map((one) => one.figure), ...neighbours.map((one) => one.figure)].filter((it) => it === child || (it.size > 0.05 && it.p.distanceTo(eye) < FAR));
      for (const it of seen) lamps.now(spare.copy(it.p).setY(it.p.y + 1), it.lamp);
      folk.show(seen);
      bubble.show(over.copy(child.p).add(vec(0, 1.75 * CHILD + 0.25, 0)), eye, has, !given && !helped && at.distanceTo(child.p) < 42, time, dt);
    },
  };

  function showChild(star: THREE.Vector3, since: number, given: boolean, ready: boolean, time: number, dt: number): void {
    const { p, face, running } = onErrand(trip, given ? since : 0), near = smoothstep(-star.distanceTo(child.p), -SEES * 1.6, -SEES * 0.6);
    child.p.set(p.x, p.y, p.z);
    chest.set(p.x, p.y + 0.8 * CHILD, p.z); // without its hops, because the view follows it
    child.stride = 0;
    if (!given) {
      // Sad and looking down, until the star comes. Then it waves, and hops when it sees all its buttons.
      const hop = ready ? Math.abs(Math.sin(time * 6)) * near : 0;
      child.p.y += hop * 0.28;
      child.nod = 0.34 * (1 - near) - 0.12 * near;
      child.lean = 0.02 * Math.sin(time * 1.4);
      child.arms = [0.35 + hop * 2, 0.35 + near * (2.1 + 0.35 * Math.sin(time * 7))];
      const look = near > 0.05 ? star : trip.points[1]!;
      child.turn = turned(child.turn, Math.atan2(look.x - child.p.x, look.z - child.p.z), 1 - Math.exp(-5 * dt));
      return;
    }
    child.buttons = since > 0.7 ? 3 : 0;
    child.nod = -0.1;
    child.lean = running ? 0.16 : 0;
    if (running) {
      child.stride = Math.sin(since * 17) * 0.95;
      child.p.y += Math.abs(Math.sin(since * 17)) * 0.16;
      child.arms = [0.7, 0.7];
      child.turn = turned(child.turn, face, 1 - Math.exp(-9 * dt));
      return;
    }
    // Jumping for joy, before it runs and for a while in front of its oven. Afterwards it dances quietly.
    const there = since >= trip.arrives, wild = there ? 0.35 + 0.65 * smoothstep(-(since - trip.arrives), -9, -5) : 1;
    child.p.y += Math.abs(Math.sin(since * 7)) * 0.5 * wild;
    child.arms = [2.2 + 0.5 * Math.sin(since * 7), 2.2 - 0.5 * Math.sin(since * 7)];
    child.lean = 0.05 * Math.sin(since * 3.5);
    const outwards = Math.atan2(child.p.x, child.p.z);
    if (there) makeRoom(child.p, aside, star, dt);
    child.turn = there ? turned(child.turn, outwards + 0.5 * Math.sin(since * 1.75), 1 - Math.exp(-6 * dt)) : turned(child.turn, Math.atan2(star.x - child.p.x, star.z - child.p.z), 1 - Math.exp(-6 * dt));
  }

  // `lit`: seconds since the lights have reached them, less than 0 before.
  function showResident(it: Resident, star: THREE.Vector3, lit: number, time: number, dt: number): void {
    const { figure: f, home, out } = it, away = Math.hypot(star.x - home.x, star.z - home.z), here = Math.abs(star.y - home.y) < 3;
    it.noticed += ((here && away < SEES ? 1 : 0) - it.noticed) * (1 - Math.exp(-4 * dt));
    const looks = it.noticed, happy = lit > 0 ? smoothstep(lit, 0, 0.6) * (0.45 + 0.55 * smoothstep(-lit, -14, -8)) : 0;
    let turn = out;
    f.p.copy(home);
    f.stride = 0;
    f.nod = 0;
    f.lean = 0;
    f.arms = [0.4 + 0.05 * Math.sin(time * 1.3), 0.4];
    if (it.does === 'sweeps') {
      // To and fro along the wall. It stops to look at the star.
      const walk = Math.sin(time * 0.35) * 2.4, busy = 1 - looks;
      f.p.x += Math.cos(out) * walk;
      f.p.z -= Math.sin(out) * walk;
      f.arms = [0.5 + looks * (2 + 0.3 * Math.sin(time * 6)), 0.25 + 0.3 * Math.sin(time * 3.4) * busy];
      f.nod = 0.25 * busy;
      f.lean = 0.12 * busy;
      f.stride = 0.25 * Math.sin(time * 3.4) * busy;
      turn += 0.35 * Math.sin(time * 3.4) * busy;
    } else if (it.does === 'bakes') {
      // Nods off beside a cold oven. When it burns, the hands never rest.
      const awake = lit > 0 ? 1 : looks;
      f.nod = 0.42 * (1 - awake) + 0.05 * Math.sin(time * 1.1);
      f.lean = 0.06 * (1 - awake);
      f.arms = lit > 0 ? [0.9 + 0.5 * Math.sin(time * 5), 0.9 + 0.5 * Math.cos(time * 5)] : [0.3, 0.3 + looks * (1.9 + 0.3 * Math.sin(time * 6))];
    } else {
      f.arms = [0.4, 0.4 + looks * (2 + 0.4 * Math.sin(time * 7))];
      if (it.does === 'comes out') {
        const step = clamp(lit / 0.9, 0, 1);
        f.size = step ? 0.55 + 0.45 * step : 0;
        f.p.x -= Math.sin(out) * (1 - step) * 1.1;
        f.p.z -= Math.cos(out) * (1 - step) * 1.1;
        f.stride = step < 1 ? Math.sin(time * 14) * 0.7 : 0;
      }
    }
    if (happy > 0 && it.does !== 'bakes') {
      f.p.y += Math.abs(Math.sin(time * 5.5)) * 0.32 * happy;
      f.arms = [lerp(f.arms[0], 2.3 + 0.4 * Math.sin(time * 6), happy), lerp(f.arms[1], 2.3 - 0.4 * Math.sin(time * 6), happy)];
    }
    // They look at whoever comes by, and make room, so that nobody has to walk round them.
    makeRoom(f.p, it.pushed, star, dt);
    f.turn = turned(f.turn, looks > 0.4 ? Math.atan2(star.x - f.p.x, star.z - f.p.z) : turn, 1 - Math.exp(-6 * dt));
  }

  // Cold, in the dark: with its arms close to its body, shivering. When the star comes it looks up and points at its chimney. Once that
  // is free it waves, and hops along with whoever bounces in front of its window.
  function showNeighbour(it: Neighbour, star: THREE.Vector3, free: boolean, time: number, dt: number): void {
    const { figure: f, home, out, roof } = it, away = star.distanceTo(roof), near = smoothstep(-away, -SEES * 2, -SEES), here = Math.hypot(star.x - roof.x, star.z - roof.z) < 2.2;
    it.warm += ((free ? 1 : 0) - it.warm) * (1 - Math.exp(-3 * dt));
    const points = near * smoothstep(Math.sin(time * 1.5), -0.1, 0.3), shiver = calm.matches || free ? 0 : 0.014 * Math.sin(time * 47) * (0.4 + 0.6 * Math.abs(Math.sin(time * 1.1)));
    const wave = 2.3 + 0.45 * Math.sin(time * 7), hop = free ? Math.abs(Math.sin(time * 5)) * (here ? 0.16 : 0.07 * near) : 0;
    f.p.copy(home).add(spare.set(Math.cos(out) * shiver, hop, -Math.sin(out) * shiver));
    f.arms = [lerp(0.1, here ? wave : 0.5, it.warm), lerp(0.1 + 2.75 * points, wave, it.warm)];
    f.nod = lerp(lerp(0.32, -0.38 * points, near), -0.08, it.warm);
    f.lean = 0.07 * (1 - it.warm) * (1 - points);
    f.sad = 1 - 2 * it.warm; // and then a wider smile than anybody else's, because it is seen from far away
    const look = Math.atan2(star.x - f.p.x, star.z - f.p.z), aside = clamp(Math.atan2(Math.sin(look - out), Math.cos(look - out)), -0.7, 0.7);
    f.turn = turned(f.turn, out + aside * near, 1 - Math.exp(-5 * dt));
  }

  function makeRoom(p: THREE.Vector3, pushed: THREE.Vector3, star: THREE.Vector3, dt: number): void {
    const x = p.x - star.x, z = p.z - star.z, gap = Math.hypot(x, z) || 1, push = Math.abs(star.y - p.y) < 3 ? Math.max(0, ROOM - gap) : 0;
    p.add(pushed.lerp(spare.set((x / gap) * push, 0, (z / gap) * push), 1 - Math.exp(-14 * dt)));
  }
}
