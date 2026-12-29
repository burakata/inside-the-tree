// What is nice to touch beside the way: fir branches that lean in over it, with cushions of snow that slide off, and the small baubles.
// What is touched, and how hard, is decided in rules/touch.ts.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import { spotAt, type Vec } from '../rules/ground.ts';
import type { Star } from '../rules/star.ts';
import type { Load, Shaken, Swing, Touched } from '../rules/touch.ts';
import type { Baubles } from './baubles.ts';
import { calm } from './calm.ts';
import type { Lamps } from './lamps.ts';
import type { Needles, Twig } from './needles.ts';
import { FREE, solid } from './shade.ts';
import { dice, lerp, noise3, paint, smoothstep, UP, vec } from './shapes.ts';
import { powder } from './spark.ts';
import { DROOP, type Sway } from './sway.ts';

export type Now = { star: Star | null; swings: Swing[]; loads: Load[]; rung: Touched[]; shaken: Shaken[] }; // star: null while it is on its ride
export type Touch = {
  root: THREE.Group;
  build(): void; // when all lamps are in their places, and before the needles are gathered
  show(now: Now, dt: number): void;
};

const FAN: [part: number, turn: number, size: number][] = [[0.12, 0.8, 0.74], [0.17, -0.8, 0.76], [0.34, 0.7, 0.62], [0.4, -0.7, 0.6], [0.58, 0.6, 0.44], [0.64, -0.6, 0.42]]; // the twigs that leave the main one: where, how far to the side, and how long
// Where on a twig lumps of snow lie, how big, and how far to its side. Most where other twigs leave it and towards the tip, and green between them: in one row they
// melted into a white column.
type Lies = [part: number, r: number, aside: number];
const ON_MAIN: Lies[] = [[0.24, 0.1, 0.12], [0.37, 0.17, -0.17], [0.47, 0.1, 0.05], [0.58, 0.18, 0.18], [0.68, 0.12, -0.08], [0.78, 0.19, -0.13], [0.87, 0.14, 0.12], [0.96, 0.15, -0.02]];
const ON_SIDE: Lies[] = [[0.36, 0.15, 0.08], [0.6, 0.19, -0.07], [0.84, 0.14, 0.05]];
const CLUMP = 0.23; // what falls holds together in lumps at least this big
const HEAVY = 0.5; // how far down all its snow bends the tip of a branch
const FALLS = 7.5, GONE = 7; // metres a second faster in each second, and how far below its branch what falls off the way is out of sight
const AFTER = 0.05, AT_ONCE = 0.012, LIES = 2.6; // seconds between one cushion that slides off and the next, at a soft touch and at a hard one, and how long it can be seen on the ground
const CARRIED = [0.6, 0.95] as const, NEAR = 3.5; // what part of the star's speed what falls takes along, and how near the star has to be for that. The eye follows the star, and would leave behind what falls straight down
const FALLING = 0.9; // seconds, about, until it is down
const EDGE = 0.35; // how much of the snow comes and goes at a time

type Cushion = {
  branch: number; rod: number; part: number; r: number; aside: number; order: number; // order: from 0, the innermost, which goes last and comes back first, to 1
  size: number; turn: number;
  fall: { p: THREE.Vector3; v: THREE.Vector3; wait: number; floor: number | null; flies: number; lies: number } | null; // flies, lies: for how many seconds
};

export function createTouch({ branches, ground }: Place, baubles: Baubles, needles: Needles, sway: Sway, lamps: Lamps): Touch {
  const root = new THREE.Group(), { roll } = dice(31), rods: number[][] = [], cushions: Cushion[] = [], fine = powder();
  const hooks = branches.flatMap(({ bauble }, i) => (bauble ? [i] : [])), p = vec(), q = vec(), unit = vec(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), euler = new THREE.Euler(), place = new THREE.Matrix4();
  let snow: THREE.InstancedMesh | null = null;

  return {
    root,
    build() {
      for (const branch of branches) {
        const twigs = fan(branch), first = sway.count(), own = twigs.map((_, i) => first + i);
        root.add(needles.plant(twigs, 'close', 'leaning')!);
        rods.push(own);
        own.slice(1).forEach((rod, i) => sway.grows(rod, own[0]!, FAN[i]![0]));
        if (!branch.snow) continue;
        const lies = (rod: number, list: Lies[], size: number) => list.map(([part, r, aside]) => ({ rod, part, r: r * size * roll(0.85, 1.15), aside: aside * size }));
        const on = [...lies(own[0]!, ON_MAIN, 1), ...own.slice(1).flatMap((rod, i) => lies(rod, ON_SIDE.slice(i < 4 ? 0 : 1), 1 - 0.05 * i))].sort((a, b) => a.part - b.part);
        on.forEach((it, k) => cushions.push({ ...it, branch: rods.length - 1, order: k / (on.length - 1), size: 1, turn: (k % 2) * Math.PI + roll(-0.6, 0.6), fall: null }));
        sway.hangs(own[0]!, HEAVY);
      }
      snow = new THREE.InstancedMesh(cushion(), solid('snow', { fades: 'leaning' }), cushions.length);
      const lights = cushions.map(({ rod, part }) => lamps.at(sway.at(rod, part, p), UP));
      for (const [name, list, size] of [['aAlways', lights.flatMap(({ always }) => always), 3], ['aLater', lights.flatMap(({ later }) => later), 3], ['aWhen', lights.map(({ when }) => when), 1]] as const) {
        snow.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
      }
      snow.frustumCulled = false;
      snow.renderOrder = FREE;
      cushions.forEach(lay);
      root.add(snow, fine.points);
    },
    show({ star, swings, loads, rung, shaken }, dt) {
      const step = Math.min(dt, 0.05);
      for (const { i, hard } of rung) if (i < hooks.length) sway.knock(rods[hooks[i]!]![0]!, swings[i]!.vx * 0.25, -hard, swings[i]!.vz * 0.25);
      for (const { i, hard, fell } of shaken) shake(i, hard, fell, loads[i]!.snow, star);
      sway.show(star, dt);
      cushions.forEach((it, k) => {
        const load = loads[it.branch]!;
        if (it.fall) drop(it, it.fall, step);
        else if (load.snow < 1 || sway.moves(it.rod)) it.size = sizeAt(it, load.snow);
        else return;
        lay(it, k);
      });
      loads.forEach((load, i) => { if (branches[i]!.snow) sway.hangs(rods[i]![0]!, HEAVY * load.snow); });
      fine.show(step);
      swings.forEach((swing, i) => {
        const rod = i < hooks.length ? rods[hooks[i]!]![0]! : null;
        if (swing.x || swing.z || swing.vx || swing.vz || (rod !== null && sway.moves(rod))) baubles.hang(i, swing, rod === null ? baubles.small[i]!.hook : sway.at(rod, 1, p));
      });
    },
  };

  // The branch springs up, and cushion after cushion slides off, beginning at its tip.
  function shake(i: number, hard: number, fell: number, left: number, star: Now['star']): void {
    for (const rod of rods[i]!) sway.knock(rod, roll(-0.6, 0.6) * hard, (fell ? 1.6 : -1.4) * hard, roll(-0.6, 0.6) * hard);
    if (!fell) return;
    const loose = cushions.filter((it) => it.branch === i && !it.fall && it.size > 0.2 && sizeAt(it, left) < 0.5).reverse();
    const { from, to } = branches[i]!, long = Math.hypot(from.x - to.x, from.z - to.z), by = star && Math.hypot(star.p.x - to.x, star.p.z - to.z) < NEAR ? star.v : { x: 0, z: 0 };
    loose.forEach((it, k) => {
      const carried = calm.matches ? 0 : roll(...CARRIED), aside = roll(-0.6, 1) * hard; // aside: towards the root of the branch, or over the way
      it.fall = { p: vec(), v: vec(by.x * carried + ((from.x - to.x) / long) * aside, roll(0.2, 2.4) * hard, by.z * carried + ((from.z - to.z) / long) * aside), wait: k * lerp(AFTER, AT_ONCE, hard), floor: null, flies: 0, lies: 0 };
    });
  }

  function drop(it: Cushion, fall: NonNullable<Cushion['fall']>, dt: number): void {
    const { v } = fall;
    if (fall.wait > 0) {
      fall.wait -= dt;
      return;
    }
    if (fall.floor === null) {
      seat(it, fall.p);
      fall.floor = spotAt(ground, p.copy(fall.p).addScaledVector(v, FALLING).setY(fall.p.y))?.y ?? fall.p.y - GONE;
      puff(fall.p, 6, 0.8, v);
    }
    fall.flies += dt;
    if (fall.lies) {
      fall.lies += dt;
      it.size = 1 - smoothstep(fall.lies, 0.4, LIES);
      if (fall.lies > LIES) [it.fall, it.size] = [null, 0];
      return;
    }
    v.y -= FALLS * dt;
    fall.p.addScaledVector(v, dt);
    if (fall.p.y > fall.floor) return;
    fall.p.y = fall.floor;
    fall.lies = dt;
    puff(fall.p, 6, 1.3, v);
  }

  function puff(from: Vec, many: number, wide: number, by: Vec): void {
    if (calm.matches) many = Math.ceil(many / 3);
    for (let i = 0; i < many; i++) fine.throws({ x: from.x + roll(-0.2, 0.2), y: from.y + roll(0, 0.15), z: from.z + roll(-0.2, 0.2) }, { x: by.x * 0.7 + roll(-wide, wide), y: roll(0.1, 1.2) * wide, z: by.z * 0.7 + roll(-wide, wide) });
  }

  // Where a lump lies on its twig, half sunk into the needles. Leaves the direction of the twig there in q.
  function seat({ rod, part, aside }: Cushion, into: THREE.Vector3): THREE.Vector3 {
    sway.at(rod, part, into);
    sway.at(rod, Math.max(part - 0.1, 0), q).sub(into).negate();
    const level = Math.hypot(q.x, q.z) || 1;
    into.x += (q.z / level) * aside;
    into.z -= (q.x / level) * aside;
    return into;
  }

  function lay(it: Cushion, k: number): void {
    const { fall } = it, size = Math.max(it.size, 0.001), flat = fall?.lies ? smoothstep(fall.lies, 0, 0.12) : 0;
    const r = lerp(it.r, Math.max(it.r, CLUMP), fall ? smoothstep(fall.flies, 0, 0.1) : 0);
    seat(it, p);
    if (fall && fall.floor !== null) p.copy(fall.p);
    // First turned about itself, so that no two look alike, and then laid upon its twig: wide across it, because whoever comes looks along it.
    turn.setFromEuler(euler.set(fall ? 0 : -Math.atan2(q.y, Math.hypot(q.x, q.z)) * 0.9, Math.atan2(q.x, q.z), 0, 'YXZ')).multiply(spin.setFromAxisAngle(UP, it.turn));
    snow!.setMatrixAt(k, place.compose(p, turn, unit.set(r * 1.35, r * (fall ? 0.7 : 0.52) * (1 - 0.4 * flat), r * (1 + 0.3 * flat)).multiplyScalar(size)));
    snow!.instanceMatrix.needsUpdate = true;
  }
}

const sizeAt = ({ order }: Cushion, snow: number) => smoothstep(snow * (1 + EDGE) - order, 0, EDGE);

// A long twig from the root to the tip, and shorter ones that leave it on both sides, like the hand of a fir.
function fan({ from, to, snow, bauble }: Place['branches'][number]): Twig[] {
  const way = vec(to.x - from.x, to.y + (snow ? HEAVY : 0) - from.y, to.z - from.z), size = way.length() / Math.hypot(1, DROOP), level = Math.hypot(way.x, way.z);
  const lift = Math.atan2(way.y, level) + Math.atan(DROOP), up = vec((-way.x / level) * Math.sin(lift), Math.cos(lift), (-way.z / level) * Math.sin(lift)); // so steep that it bends over right to `to`, or above it if snow will weigh it down
  way.set((way.x / level) * Math.cos(lift), Math.sin(lift), (way.z / level) * Math.cos(lift));
  const side = vec().crossVectors(UP, way).normalize(), root = vec(from.x, from.y, from.z);
  const frost = snow ? 0.45 : 0.15;
  return [{ p: root, way, size, frost, lean: 0 }, ...FAN.slice(0, bauble ? 4 : FAN.length).map(([part, turned, long]): Twig => ({
    p: root.clone().addScaledVector(way, size * part).addScaledVector(up, -DROOP * size * part * part),
    way: way.clone().addScaledVector(up, -2 * DROOP * part).multiplyScalar(Math.cos(turned)).addScaledVector(side, Math.sin(turned)),
    size: size * long, frost, lean: 0,
  }))];
}

// A soft lump, flatter below.
function cushion(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 12, 8), at = g.attributes.position!, corner = vec();
  for (let i = 0; i < at.count; i++) {
    corner.fromBufferAttribute(at, i);
    corner.multiplyScalar(0.78 + 0.5 * noise3(corner.x * 1.7 + 3, corner.y * 1.7, corner.z * 1.7 + 8));
    at.setXYZ(i, corner.x, corner.y * (corner.y < 0 ? 0.45 : 1), corner.z);
  }
  g.computeVertexNormals();
  return paint(g, '#fff');
}
