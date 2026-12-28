// The tree itself: the trunk and all the boughs nobody walks on, with their snow, needles and dark bulbs.
import * as THREE from 'three';
import type { Vec, Ground } from '../rules/ground.ts';
import type { Bulb } from './bulbs.ts';
import type { Lamps } from './lamps.ts';
import type { Needles, Twig } from './needles.ts';
import { solid } from './shade.ts';
import { branch, dice, gridIndex, join, noise3, paint, shape, UP, vec, type Dice, type Step } from './shapes.ts';

export const trunkRadius = (y: number) => 8.7 - y * 0.042;
export const COLOURS = ['#ffb43c', '#ff5a3c', '#ffcf6a', '#38c7a0', '#ff8a3c', '#6aa8ff', '#ff6f8a'];

// A place seen from the trunk: which way (in degrees), how far, how high.
export const round = (degrees: number, far: number, y: number) =>
  vec(Math.cos((degrees * Math.PI) / 180) * far, y, Math.sin((degrees * Math.PI) / 180) * far);

export type Bough = { degrees: number; y: number; thick: number; long: number; steps: Step[] };
export type Tree = { bulbs: Bulb[]; build(lamps: Lamps, needles: Needles): THREE.Group; boughs: Bough[] };

export const PARTS = 26; // steps along a bough
// Boughs that frame the view from the main way. The others are found by chance.
const FRAMING: [number, number, number, number, number, number][] = [
  [2, 13.5, 74, 0.0, 0.25, 1.4], [26, 19, 66, -0.02, -0.2, 1.3], [-24, 11, 62, 0.02, -0.25, 1.2], [44, 9.5, 60, 0.03, 0.2, 1.1],
  [196, 33, 62, 0.02, 0.2, 1.3], [222, 31, 70, 0.03, -0.2, 1.2], [172, 32, 60, 0.04, 0.3, 1.1],
];

export function createTree(ground: Ground, garland: Vec[], whenLit: (p: THREE.Vector3, near: number) => number): Tree { // garland: it is kept free as well. near: how far it is to the nearest way
  const { roll } = dice(20261224);
  const walked: Vec[] = [...ground.ways.flatMap((way) => way.points.filter((_, i) => i % 3 === 0)), ...ground.pads.map((pad) => pad.at)];
  const clear = (p: Vec) => { // asked for every twig and every bulb, so without a list for each
    let least = Infinity;
    for (const q of walked) least = Math.min(least, (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2);
    return Math.sqrt(least);
  };
  // Above the way there has to be room for the view, and for the needles that hang down.
  const passed = garland.filter((_, i) => i % 3 === 0), kept = [...walked, ...passed], beside = (p: Vec) => passed.some((q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < 14 ** 2);
  const inTheWay = (p: Vec) => kept.some((q) => (p.x - q.x) ** 2 + ((p.y - q.y) * (p.y > q.y ? 0.62 : 1)) ** 2 + (p.z - q.z) ** 2 < 5.4 ** 2);
  const boughs = findBoughs();
  const bulbs: Bulb[] = boughs.flatMap((bough) => {
    let colour = Math.floor(roll(0, 7));
    return bough.steps.filter((_, i) => i > 2 && i % 2 === 1).map(({ p, side }, i) => {
      const at = p.clone().addScaledVector(side, (i % 2 ? 1 : -1) * bough.thick * 1.15).add(vec(0, roll(-1.4, -0.7), 0));
      return { p: at, colour: COLOURS[colour++ % 7]!, when: whenLit(at, clear(at)), size: roll(1.05, 1.5) };
    });
  });

  return {
    bulbs,
    boughs,
    build(lamps, needles) {
      const root = new THREE.Group();
      const size = (bough: Bough, i: number) => bough.thick * (1 - (i / PARTS) * 0.8);
      const wood = boughs.map((bough) => paint(branch(bough.steps, (i) => [size(bough, i), size(bough, i) * 0.85], 9, 0.55), '#fff'));
      root.add(new THREE.Mesh(lamps.bake(join([trunk(), ...wood])), solid('bark')));
      root.add(new THREE.Mesh(lamps.bake(join(boughs.map((bough) => snowOn(bough, (i) => size(bough, i))))), solid('snow', { bothSides: true })));
      for (const bough of boughs) for (const group of twigsOn(bough, roll)) {
        const nearest = Math.min(...group.map(({ p }) => clear(p)));
        const mesh = needles.plant(group, nearest < 11 ? 'close' : nearest < 24 || group.some(({ p }) => beside(p)) ? 'near' : 'far');
        if (mesh) root.add(mesh);
      }
      return root;
    },
  };

  function findBoughs(): Bough[] {
    const found: Bough[] = [];
    for (let tries = 0; tries < 9000 && found.length < 84; tries++) {
      const [degrees, y, long, lift, bend, thick] = FRAMING[tries] ?? [roll(0, 360), roll(-44, 78), roll(34, 82), roll(-0.1, 0.22), roll(-0.5, 0.5), roll(0.8, 1.6)];
      const points = Array.from({ length: PARTS + 1 }, (_, i) => {
        const k = i / PARTS;
        return round(degrees + bend * 34 * k * k, trunkRadius(y) - 1.2 + k * long, y + lift * long * k - 7 * k * k);
      });
      if (points.some(inTheWay)) continue;
      if (found.some((b) => Math.abs(b.y - y) < 5.5 && Math.abs(((b.degrees - degrees + 540) % 360) - 180) < 32)) continue;
      const steps = points.map((p, i) => {
        const along = points[Math.min(PARTS, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize();
        return { p, along, side: along.clone().cross(UP).normalize() };
      });
      found.push({ degrees, y, thick, long, steps });
    }
    return found;
  }

  function trunk(): THREE.BufferGeometry {
    const ROUND = 150, ROWS = 180, position: number[] = [], uv: number[] = [];
    for (let i = 0; i <= ROWS; i++) {
      const y = -70 + (i / ROWS) * 175;
      for (let j = 0; j <= ROUND; j++) {
        const turn = (j / ROUND) * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
        const ridge = 1 - Math.abs(2 * noise3(c * 7 + 20, y * 0.13, s * 7 + 20) - 1), fine = noise3(c * 17 + 50, y * 0.45, s * 17 + 50);
        const r = trunkRadius(y) - 0.55 + ridge * 0.75 + fine * 0.28;
        position.push(c * r, y, s * r);
        uv.push((j / ROUND) * 50, y);
      }
    }
    return paint(shape(position, uv, gridIndex(ROWS + 1, ROUND)), '#fff');
  }
}

/** The snow that lies along a bough. */
export function snowOn(bough: Bough, size: (i: number) => number): THREE.BufferGeometry {
  const ACROSS = 4, position: number[] = [];
  bough.steps.forEach(({ p, side }, i) => {
    const wide = size(i) * (0.75 + 0.35 * noise3(i * 0.7, bough.y, 0));
    for (let j = 0; j <= ACROSS; j++) {
      const u = 1 - (j / ACROSS) * 2;
      position.push(p.x + side.x * u * wide, p.y + size(i) * 0.7 + 0.18 - 0.42 * u ** 4, p.z + side.z * u * wide);
    }
  });
  return paint(shape(position, new Array((position.length / 3) * 2).fill(0), gridIndex(bough.steps.length, ACROSS)), '#fff');
}

/** Its needles, in groups from the trunk outwards. */
export function twigsOn({ steps, thick, long }: Bough, roll: Dice['roll']): Twig[][] {
  const groups: Twig[][] = Array.from({ length: Math.ceil(long / 16) }, () => []), gap = PARTS / (long / 1.55);
  const put = (k: number, twig: Twig) => groups[Math.min(groups.length - 1, Math.floor((k / PARTS) * groups.length))]!.push(twig);
  for (let k = 1.4; k < PARTS; k += gap) {
    const { p: from, along, side } = steps[Math.floor(k)]!, to = steps[Math.min(PARTS, Math.floor(k) + 1)]!;
    const p = from.clone().lerp(to.p, k % 1), left = 1 - k / PARTS;
    for (const m of [-1, 1]) {
      put(k, {
        p: p.clone().addScaledVector(side, m * thick * left * 0.8),
        way: side.clone().multiplyScalar(m).addScaledVector(along, roll(0.45, 1)).add(vec(0, roll(-0.45, 0.2), 0)),
        size: roll(4.2, 6.6) * (0.55 + 0.45 * Math.sin(Math.min(1, left * 1.6) * 1.57)), frost: roll(0, 0.6),
      });
    }
    if (roll() < 0.6) put(k, { p: p.clone().add(vec(0, -thick * left * 0.5, 0)), way: along.clone().multiplyScalar(0.7).add(vec(roll(-0.5, 0.5), -0.75, roll(-0.5, 0.5))), size: roll(3.2, 5.2), frost: 0 });
  }
  const end = steps[PARTS]!;
  for (let i = 0; i < 5; i++) put(PARTS, { p: end.p, way: end.along.clone().add(vec(roll(-0.5, 0.5), roll(-0.5, 0.2), roll(-0.5, 0.5))), size: roll(3.5, 5), frost: 0.3 });
  return groups;
}
