// What the star walks on: snowy boughs, the ledge and the stair of biscuits, the round clearings.
import * as THREE from 'three';
import { rise, snow, type Ground, type Pad, type Vec, type Way } from '../rules/ground.ts';
import { solid } from './shade.ts';
import type { Lamps } from './lamps.ts';
import type { Twig } from './needles.ts';
import { branch, clamp, dice, gridIndex, join, paint, shape, stepsAlong, UP, vec, type Step } from './shapes.ts';

const LIP = 0.28; // the snow reaches a little further than the star may walk
const DEEP = 0.95; // and hangs down over the edge
const BISCUIT = ['#c98545', '#c07a3a', '#d08f50', '#b9733c'];

export type Ways = { build(lamps: Lamps): THREE.Group; twigs(): Twig[][] };

export function createWays(ground: Ground): Ways {
  const chance = dice(4), { roll, pick } = chance;
  const boughs = ground.ways.filter((way) => way.kind === 'bough'), ledges = ground.ways.filter((way) => way.kind === 'ledge');
  const stairs = ground.ways.filter((way) => way.kind === 'stair');

  return {
    build(lamps) {
      const root = new THREE.Group();
      const add = (parts: THREE.BufferGeometry[], material: THREE.Material) => root.add(new THREE.Mesh(lamps.bake(join(parts)), material));
      add([...boughs.map(snowOnBough), ...ground.pads.map(snowOnPad)], solid('snow', { bothSides: true }));
      add([...boughs.map(underBough), ...ground.pads.map(underPad)], solid('bark'));
      const slabs = [...ledges.flatMap(paving), ...stairs.flatMap(stairSteps)];
      add(slabs, solid('biscuit'));
      add([...ledges.map(mortar), ...ledges.flatMap(drips), ...stairs.flatMap(sugar)], solid('icing', { bothSides: true }));
      return root;
    },
    twigs: () => [...boughs.flatMap((way) => twigsAlong(way)), ...ground.pads.map(twigsRound)],
  };

  // The points of a bough, carried on past both ends, because the star may stand in the round end too.
  function longer(way: Way): { steps: Step[]; past: number[]; half: number[] } {
    const steps = stepsAlong(way.points), EXTRA = 5, all: Step[] = [], past: number[] = [], half: number[] = [];
    const reach = (i: number) => way.half[i]! + LIP;
    const end = (i: number, k: number) => {
      const s = steps[i]!, off = (Math.sign(k) * Math.sin((Math.abs(k) / EXTRA) * Math.PI * 0.5)) * reach(i);
      all.push({ ...s, p: s.p.clone().addScaledVector(vec(s.along.x, 0, s.along.z).normalize(), off) });
      past.push(Math.abs(off));
      half.push(way.half[i]!);
    };
    for (let k = -EXTRA; k < 0; k++) end(0, k);
    steps.forEach((s, i) => { all.push(s); past.push(0); half.push(way.half[i]!); });
    for (let k = 1; k <= EXTRA; k++) end(steps.length - 1, k);
    return { steps: all, past, half };
  }

  function snowOnBough(way: Way): THREE.BufferGeometry {
    const ACROSS = 16, { steps, past, half } = longer(way), position: number[] = [], uv: number[] = [];
    steps.forEach(({ p, side }, i) => {
      const reach = half[i]! + LIP + 0.22 * (snow(p.x * 1.7 + 40, p.z * 1.7) / 0.15), wide = Math.sqrt(Math.max(reach ** 2 - past[i]! ** 2, 0.0004));
      for (let j = 0; j <= ACROSS; j++) {
        const u = 1 - (j / ACROSS) * 2, last = Math.abs(u) === 1, d = Math.sign(u) * Math.min(1, Math.abs(u) * 1.12) ** 0.85 * wide;
        const x = p.x + side.x * d, z = p.z + side.z * d;
        position.push(x, p.y + rise('bough', Math.hypot(d, past[i]!) / half[i]!) + snow(x, z) - (last ? DEEP : 0), z);
        uv.push(d, i * 0.5);
      }
    });
    return paint(shape(position, uv, gridIndex(steps.length, ACROSS)), '#fff');
  }

  // Thicker towards the trunk, thin where it ends.
  function underBough(way: Way): THREE.BufferGeometry {
    const { steps, past, half } = longer(way);
    const thick = steps.map(({ p }) => clamp(2.6 - Math.hypot(p.x, p.z) * 0.02, 0.9, 2.3) * (way.main === undefined ? 0.7 : 1));
    const round = (i: number) => Math.sqrt(Math.max(1 - (past[i]! / (half[i]! + LIP)) ** 2, 0.001));
    const low = steps.map((s, i) => ({ ...s, p: s.p.clone().addScaledVector(UP, -0.75 - thick[i]! * 0.2 * round(i)) }));
    return paint(branch(low, (i) => [(half[i]! - 0.12) * round(i), thick[i]! * round(i)], 20, 0.14, 0.2), '#fff');
  }

  function snowOnPad(pad: Pad): THREE.BufferGeometry {
    const RINGS = Math.ceil(pad.r / 0.55), ROUND = 56, position: number[] = [], uv: number[] = [];
    for (let i = 0; i <= RINGS + 1; i++) {
      for (let j = 0; j <= ROUND; j++) {
        const turn = (-j / ROUND) * Math.PI * 2, wavy = LIP + 0.35 * (snow(Math.cos(turn) * 6 + 90, Math.sin(turn) * 6) / 0.15);
        const far = Math.min(i / RINGS, 1) * (pad.r + (i >= RINGS - 1 ? wavy * (i / RINGS) : 0));
        const x = pad.at.x + Math.cos(turn) * far, z = pad.at.z + Math.sin(turn) * far, over = Math.max(far / pad.r - 0.9, 0);
        position.push(x, pad.at.y + rise('pad', far / pad.r) + 0.4 * snow(x, z) - over * 3 - (i > RINGS ? DEEP : 0), z);
        uv.push(x, z);
      }
    }
    return paint(shape(position, uv, gridIndex(RINGS + 2, ROUND)), '#fff');
  }

  // A clearing lies where a bough spreads into a bowl of wood.
  function underPad(pad: Pad): THREE.BufferGeometry {
    const bowl = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    return paint(bowl.scale(pad.r * 0.99, pad.r * 0.42, pad.r * 0.99).translate(pad.at.x, pad.at.y - 0.75, pad.at.z), '#fff');
  }

  /* ----- biscuits ----- */

  // A biscuit with a wavy edge, lying flat. uv runs from -1 to 1 across it.
  function biscuit(wide: number, long: number, thick: number): THREE.BufferGeometry {
    const outline: THREE.Vector2[] = [], TEETH = 5, r = 0.055;
    const edge = (from: THREE.Vector2, to: THREE.Vector2) => {
      const n = Math.max(3, Math.round((from.distanceTo(to) / 0.7) * TEETH * 0.5)), out = new THREE.Vector2(to.y - from.y, from.x - to.x).normalize();
      for (let i = 0; i < n; i++) for (const k of [0, 0.5]) outline.push(from.clone().lerp(to, (i + k) / n).addScaledVector(out, k ? r : -r * 0.4));
    };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x! * wide) / 2, (y! * long) / 2));
    corners.forEach((c, i) => edge(c, corners[(i + 1) % 4]!));
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: thick - 0.06, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 1 });
    const at = g.attributes.position!, uv = g.attributes.uv!;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / (wide / 2), at.getY(i) / (long / 2));
    // Lying down, with its top at 0.
    return g.rotateX(-Math.PI / 2).translate(0, -thick + 0.03, 0);
  }

  function lay(g: THREE.BufferGeometry, p: THREE.Vector3, along: THREE.Vector3): THREE.BufferGeometry {
    const turn = new THREE.Euler(roll(-0.02, 0.02), Math.atan2(along.x, along.z) + roll(-0.03, 0.03), roll(-0.02, 0.02));
    return paint(g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(turn), vec(1, 1, 1))), pick(BISCUIT));
  }

  function* every(way: Way, gap: number): Generator<Step & { half: number }> {
    const steps = stepsAlong(way.points);
    for (let i = 0, run = 0, next = 0; i < steps.length; i++) {
      if (i) run += steps[i]!.p.distanceTo(steps[i - 1]!.p);
      if (run < next) continue;
      next += gap;
      yield { ...steps[i]!, half: way.half[i]! };
    }
  }

  function stairSteps(way: Way): THREE.BufferGeometry[] {
    const fine: Way = { ...way, points: finer(way.points), half: finer(way.points).map(() => way.half[0]!) };
    return [...every(fine, 0.66)].map(({ p, along, half }) => lay(biscuit(half * 2 + 0.2, 0.7, 0.2), p.clone().addScaledVector(UP, 0.1), along));
  }

  function paving(way: Way): THREE.BufferGeometry[] {
    const ROWS = 3, slabs: THREE.BufferGeometry[] = [], fine = { ...way, points: finer(way.points), half: finer(way.points).map(() => way.half[0]!) };
    for (let row = 0; row < ROWS; row++) {
      for (const { p, along, side, half } of every(fine, 1.45)) {
        const wide = (half * 2 + 0.3) / ROWS, d = (row - (ROWS - 1) / 2) * wide, far = Math.hypot(p.x, p.z);
        // Side points at the trunk, so a row further out has longer biscuits.
        slabs.push(lay(biscuit(wide - 0.12, (1.34 * (far - d)) / far, 0.2), p.clone().addScaledVector(side, d).addScaledVector(UP, 0.1), along));
      }
    }
    return slabs;
  }

  // Icing between the biscuits of the ledge, and its thick white edge.
  function mortar(way: Way): THREE.BufferGeometry {
    const steps = stepsAlong(way.points), position: number[] = [], uv: number[] = [], half = way.half[0]! + 0.12;
    const profile: [number, number][] = [[half, -0.35], [half, 0.045], [0, 0.045], [-half, 0.045], [-half - 0.1, 0.02], [-half - 0.14, -0.12], [-half - 0.06, -0.35], [half, -0.36]];
    for (const { p, side } of steps) for (const [d, y] of profile) {
      position.push(p.x + side.x * d, p.y + y, p.z + side.z * d);
      uv.push(d, y);
    }
    return paint(shape(position, uv, gridIndex(steps.length, profile.length - 1)), '#f6ece0');
  }

  // Icing that ran down over the outer edge and set.
  function drips(way: Way): THREE.BufferGeometry[] {
    return [...every({ ...way, points: finer(way.points), half: finer(way.points).map(() => way.half[0]!) }, 0.42)].map(({ p, side, half }) => {
      const long = roll(0.12, 0.62), drop = new THREE.CapsuleGeometry(roll(0.07, 0.12), long, 3, 8);
      return paint(drop.translate(0, -long / 2 - 0.02, 0).translate(p.x - side.x * (half + 0.2), p.y, p.z - side.z * (half + 0.2)), '#f6ece0');
    });
  }

  // Small drifts of icing sugar at the outer end of the steps.
  function sugar(way: Way): THREE.BufferGeometry[] {
    return [...every({ ...way, points: finer(way.points), half: finer(way.points).map(() => way.half[0]!) }, 0.66)].filter(() => chance.chance(0.7)).map(({ p, side, half }) =>
      paint(new THREE.SphereGeometry(0.5, 10, 6).scale(roll(0.7, 1.2), 0.17, roll(0.5, 0.7)).rotateY(roll(0, 3)).translate(p.x - side.x * (half - roll(0, 0.4)), p.y + 0.08, p.z - side.z * (half - roll(0, 0.4))), '#fbf4ea'));
  }

  /* ----- needles along the way ----- */

  function twigsAlong(way: Way): Twig[][] {
    const GROUP = 7, groups: Twig[][] = [], steps = [...every(way, 0.5)], short = way.main === undefined ? 0.8 : 1;
    // On the trunk's side of a point, needles grow outwards, away from the trunk.
    steps.forEach(({ p, along, side, half }, i) => {
      const out = p.x * along.x + p.z * along.z > 0 ? 1 : -1, group = (groups[Math.floor((i * 0.5) / GROUP)] ??= []);
      for (const m of [-1, 1]) {
        const root = p.clone().addScaledVector(side, m * (half + 0.05)).add(vec(0, roll(-0.55, -0.15), 0));
        if (covered(root, way) || Math.hypot(p.x, p.z) < 17) continue;
        const lift = chance.chance(0.3) ? roll(0.2, 0.6) : roll(-0.28, 0.12);
        const direction = side.clone().multiplyScalar(m).addScaledVector(along, out * roll(0.25, 0.85)).add(vec(0, lift, 0));
        group.push({ p: root, way: direction, size: roll(2.3, 4.1) * short, frost: roll(0.1, 0.85) });
        if (chance.chance(0.55)) group.push({ p: root.clone().add(vec(0, -0.7, 0)), way: direction.clone().add(vec(0, -0.7, 0)), size: roll(2.2, 3.8) * short, frost: roll(0, 0.3) });
      }
    });
    const end = steps.at(-1)!;
    if (!covered(end.p, way)) groups.at(-1)!.push(...tuft(end));
    return groups;
  }

  // Needles that spread from the end of a bough.
  function tuft({ p, along, side, half }: Step & { half: number }): Twig[] {
    return Array.from({ length: 22 }, () => {
      const turn = roll(-1.5, 1.5), way = along.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn));
      return { p: p.clone().addScaledVector(way, half * 0.95).add(vec(0, roll(-0.6, -0.1), 0)), way: way.add(vec(0, roll(-0.2, 0.5), 0)), size: roll(2.3, 3.8), frost: roll(0.2, 0.8) };
    });
  }

  function twigsRound(pad: Pad): Twig[] {
    const twigs: Twig[] = [];
    for (let turn = 0; turn < Math.PI * 2; turn += 0.42 / pad.r) {
      const way = vec(Math.cos(turn), 0, Math.sin(turn)), p = vec(pad.at.x, pad.at.y, pad.at.z).addScaledVector(way, pad.r * 0.98).add(vec(0, roll(-0.6, -0.2), 0));
      if (covered(p, null) || Math.hypot(p.x, p.z) < 14.6) continue;
      twigs.push({ p, way: way.clone().add(vec(roll(-0.4, 0.4), roll(-0.25, 0.4), roll(-0.4, 0.4))), size: roll(2.2, 3.8), frost: roll(0.1, 0.8) });
      if (chance.chance(0.6)) twigs.push({ p: p.clone().add(vec(0, -0.8, 0)), way: way.clone().add(vec(0, roll(-0.9, -0.5), 0)), size: roll(2.4, 3.8), frost: roll(0, 0.3) });
    }
    return twigs;
  }

  // Would needles rooted here grow up through somewhere the star walks?
  function covered(p: Vec, own: Way | null): boolean {
    const over = (q: Vec, wide: number) => Math.abs(q.y - p.y) < 2.2 && Math.hypot(q.x - p.x, q.z - p.z) < wide;
    return ground.pads.some((pad) => over(pad.at, pad.r - 0.3)) || ground.ways.some((way) => way !== own && way.points.some((q, i) => over(q, way.half[i]! - 0.1)));
  }
}

function finer(points: Vec[]): Vec[] {
  return points.flatMap((p, i) => {
    const q = points[i + 1];
    return q ? [0, 0.2, 0.4, 0.6, 0.8].map((k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k })) : [p];
  });
}
