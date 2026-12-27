// What says "Cookie Bough" from the first step on: a gingerbread gate, biscuits pressed into the snow, and iced cookies beside the way.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import { beside, spotsAt, type Ground, type Vec } from '../rules/ground.ts';
import { arch, archLine, baked, BISCUIT, biscuit, box, DOUGH, extrude, ICING, oven, piping, scallops, standing, stepAside, type Free, type Parts } from './baking.ts';
import type { Halo } from './bulbs.ts';
import { ALWAYS, type Lamps } from './lamps.ts';
import { solid } from './shade.ts';
import { dice, join, paint, UP, vec } from './shapes.ts';

const GUMS = ['#d8342b', '#3f9b62', '#f1b53a', '#e77fa0', '#6f8fd0'], GLOW = '#ffc074', WALL = '#a9622c';
const SPRING = 2.35, BAND = 0.72; // where the arch of the gate begins, and how thick it is
const STRIDE = 1.75; // metres between two biscuits in the snow
const PIECE = 30; // metres of the way that are drawn as one, so that what is out of view is not drawn

type Cookies = {
  halos: Halo[];
  build(): THREE.Group;
  hide(eye: Vec, star: Vec): void; // fades a cookie or a tower of the gate that hides the star
};

export function createCookies(place: Place, lamps: Lamps): Cookies {
  const { roll, pick } = dice(31), OPEN = place.gate.tower - 0.55, free: Free[] = [];
  const side = (main: number, left: number) => {
    const { p, out } = beside(place.ground, main, left);
    return { p: vec(p.x, p.y, p.z), out: vec(out.x, 0, out.z) };
  };
  const boughs = place.ground.ways.filter((way) => way.kind === 'bough' && way.main !== undefined);
  const pieces = place.ground.ways.filter((way) => way.main !== undefined).map((way) => way.main!).sort((a, b) => a - b);
  const reach = (from: number) => pieces.find((main) => main > from) ?? place.mainLength;

  const { p: foot, out } = side(place.gate.main, 0), facing = Math.atan2(-out.z, out.x); // its x points to the left of the way
  const stand = new THREE.Matrix4().compose(foot.setY(top(place.ground, foot)), new THREE.Quaternion().setFromAxisAngle(UP, facing), vec(1, 1, 1));
  const glows = [-1, 1].flatMap((m) => [-1, 1].map((n) => vec(m * place.gate.tower, 1.7, n * 1.25).applyMatrix4(stand)));
  for (const p of glows) lamps.add(p, '#ffd9ae', 1.5, ALWAYS);

  return {
    halos: glows.map((p) => ({ p, colour: GLOW, size: 2.6, when: ALWAYS, power: 0.2 })),
    build() {
      const root = new THREE.Group(), materials = oven(), flat = solid('biscuit');
      root.add(baked([moved(gate(), stand)], materials, lamps));
      for (const m of [-1, 1]) {
        const at = new THREE.Matrix4().makeTranslation(m * place.gate.tower, 0, 0).premultiply(stand);
        free.push(standing(moved(tower(), at), vec().setFromMatrixPosition(at), 0.85, lamps));
      }
      place.cookies.forEach((at, i) => free.push(standing(cookie(at, i), at, 0.45, lamps)));
      for (const { group } of free) root.add(group);
      for (const way of boughs) {
        for (let from = way.main!; from < reach(way.main!); from += PIECE) {
          const to = Math.min(from + PIECE, reach(way.main!) - 0.6), laid = trail(Math.max(from, 3.4), to);
          if (laid.length) root.add(new THREE.Mesh(lamps.bake(join(laid)), flat));
        }
      }
      return root;
    },
    hide: (eye, star) => stepAside(free, eye, star),
  };

  // Biscuits one stride apart, a little to the left and to the right in turn, with crumbs round them.
  function trail(from: number, to: number): THREE.BufferGeometry[] {
    const laid: THREE.BufferGeometry[] = [];
    for (let n = Math.ceil(from / STRIDE); n * STRIDE < to; n++) {
      const { p, out: left } = side(n * STRIDE, (n % 2 ? 0.5 : -0.5) + roll(-0.15, 0.15)), next = side(n * STRIDE + 0.5, 0).p, before = side(n * STRIDE - 0.5, 0).p;
      const along = next.sub(before).normalize(), up = vec().crossVectors(along, left).normalize();
      const lie = new THREE.Matrix4().makeBasis(left.clone(), up.y < 0 ? up.negate() : up, along).setPosition(p.x, top(place.ground, p) + 0.09, p.z);
      const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll(-0.05, 0.05), roll(-0.35, 0.35), roll(-0.05, 0.05)));
      laid.push(paint(biscuit(roll(1.15, 1.4), roll(0.95, 1.2), 0.2).applyMatrix4(turned).applyMatrix4(lie), pick(BISCUIT)));
      for (let i = 0; i < 4; i++) {
        const q = p.clone().add(vec(roll(-1.3, 1.3), 0, roll(-1.3, 1.3))), size = roll(0.035, 0.1);
        q.y = top(place.ground, q) + size * 0.4;
        laid.push(paint(new THREE.IcosahedronGeometry(size, 0).scale(1.3, 0.8, 1).rotateY(roll(0, 6)).translate(q.x, q.y, q.z), pick(DOUGH)));
      }
    }
    return laid;
  }

  // Stuck in the snow, turned a little towards whoever comes along the way.
  function cookie(at: Vec, n: number): Parts {
    const steps = boughs.flatMap(({ points }) => points.map((p, i) => ({ p, q: points[i + 1] ?? p }))), way = steps.reduce((a, b) => (gap(at, b.p) < gap(at, a.p) ? b : a));
    const turn = Math.atan2(way.q.x - way.p.x, way.q.z - way.p.z) + roll(0.25, 0.5), lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(roll(-0.12, 0.02), turn, roll(-0.1, 0.1), 'YXZ'));
    return moved([bell, heart, fir][n % 3]!(), new THREE.Matrix4().compose(vec(at.x, at.y - 0.35, at.z), lean, vec(1, 1, 1)));
  }

  /* ----- shapes, each standing at 0, 0 and seen from -z, where the star comes from, and from behind ----- */

  // The arch between the two towers, with a heart on top.
  function gate(): Parts {
    const parts = { biscuit: [], icing: [], plain: [], snow: [] } as { biscuit: THREE.BufferGeometry[]; icing: THREE.BufferGeometry[]; plain: THREE.BufferGeometry[]; snow: THREE.BufferGeometry[] };
    const bend = (r: number, from = 0, to = 180, y = SPRING) => Array.from({ length: 15 }, (_, i) => {
      const turn = ((from + ((to - from) * i) / 14) * Math.PI) / 180;
      return vec(Math.cos(turn) * r, y + Math.sin(turn) * r, 0);
    });
    const outline = [...bend(OPEN + BAND), ...bend(OPEN).reverse()].map((p) => new THREE.Vector2(p.x, p.y));
    parts.biscuit.push(extrude(new THREE.Shape(outline), 0.7, 0.05, WALL).translate(0, 0, -0.35));
    parts.snow.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bend(OPEN + BAND + 0.02, 34, 146)), 26, 0.36, 9).scale(1, 1, 1.15), '#fff'));
    both(0.41, (z) => {
      parts.icing.push(piping(bend(OPEN + 0.12, 4, 176), 0.065, z), piping(bend(OPEN + BAND - 0.12, 4, 176), 0.065, z));
      for (let i = 0; i < 13; i++) {
        const p = bend(OPEN + BAND / 2, 14 + i * 12.67, 14 + i * 12.67)[0]!;
        if (Math.abs(p.x) > 0.85) parts.plain.push(paint(new THREE.SphereGeometry(0.16, 12, 9).scale(1, 1, 0.75).translate(p.x, p.y, z), GUMS[i % GUMS.length]!));
      }
    });
    both(0.46, (z) => merge(parts, moved(heart(1.05), new THREE.Matrix4().makeTranslation(0, SPRING + OPEN - 0.65, z))));
    return parts;
  }

  // With a lit window to the front and the back.
  function tower(): Parts {
    const W = 0.56, TALL = 3, parts = { biscuit: [], icing: [], plain: [], snow: [], candy: [], pane: [] } as Required<Omit<Parts, 'gold'>>;
    parts.biscuit.push(box(W * 2, TALL + 1.6, W * 2, 0, (TALL - 1.6) / 2, 0, WALL), paint(new THREE.ConeGeometry(1.12, 1.15, 4).rotateY(Math.PI / 4).translate(0, TALL + 0.5, 0), '#8d4f24'));
    parts.snow.push(paint(new THREE.ConeGeometry(1.1, 1.1, 4, 4).rotateY(Math.PI / 4).translate(0, TALL + 0.66, 0), '#fff'));
    parts.snow.push(paint(new THREE.SphereGeometry(1, 18, 10).scale(1.15, 0.62, 1.15).translate(0, -0.28, 0), '#fff')); // a drift round its foot
    both(W, (z) => {
      parts.pane.push(paint(new THREE.ShapeGeometry(arch(0.5, 0.95), 9).translate(0, 1.25, z + Math.sign(z) * 0.015), GLOW));
      parts.icing.push(piping(archLine(0.6, 1.02).map((p) => p.add(vec(0, 1.23, 0))), 0.045, z), box(0.66, 0.08, 0.1, 0, 1.22, z, ICING), box(0.04, 0.9, 0.05, 0, 1.7, z + Math.sign(z) * 0.02, ICING));
      parts.icing.push(...scallops(W * 2 + 0.3, 5, 0.15).map((g) => g.translate(0, TALL - 0.05, z)));
    });
    for (const x of [-W, W]) for (const z of [-W, W]) parts.candy.push(paint(new THREE.CylinderGeometry(0.1, 0.1, TALL, 10).translate(x, TALL / 2, z), '#fff'));
    return parts;
  }

  // A cookie cut from an outline, with icing along its edge on both faces.
  function cut(line: THREE.Vector3[], more: (z: number) => Partial<Parts>): Parts {
    const parts = { biscuit: [], icing: [], plain: [] } as { biscuit: THREE.BufferGeometry[]; icing: THREE.BufferGeometry[]; plain: THREE.BufferGeometry[] };
    parts.biscuit.push(extrude(new THREE.Shape(line.map((p) => new THREE.Vector2(p.x, p.y))), 0.16, 0.04, pick(DOUGH)).translate(0, 0, -0.08));
    const middle = line.reduce((sum, p) => sum.add(p), vec()).divideScalar(line.length), edge = line.map((p) => p.clone().lerp(middle, 0.11));
    both(0.13, (z) => {
      parts.icing.push(piping([...edge, edge[0]!.clone()], 0.04, z));
      merge(parts, more(z));
    });
    return parts;
  }

  function heart(size = 0.95): Parts {
    const line = Array.from({ length: 30 }, (_, i) => {
      const t = (i / 30) * Math.PI * 2;
      return vec(Math.sin(t) ** 3 * size, (0.9 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17) * size, 0);
    }).reverse();
    return cut(line, (z) => ({ plain: [0, 1, 2, 3, 4].map((i) => dot(Math.cos(i * 1.257 + 1.57) * 0.3 * size, (1 + Math.sin(i * 1.257 + 1.57) * 0.3) * size, z, 0.09 * size, '#d8342b')), icing: [dot(0, size, z, 0.1 * size, ICING)] }));
  }

  function fir(): Parts {
    const half = [[0, 2.3], [0.5, 1.65], [0.3, 1.65], [0.72, 1.05], [0.42, 1.05], [0.95, 0.42], [0.2, 0.42], [0.2, 0]], line = [...half.map(([x, y]) => vec(-x!, y)), ...half.slice(1).reverse().map(([x, y]) => vec(x, y))];
    const strings = [[0.36, 1.62], [0.52, 1.02], [0.7, 0.5]];
    return cut(line, (z) => ({
      icing: strings.map(([w, y]) => piping([-1, -0.5, 0, 0.5, 1].map((k) => vec(k * w!, y! + 0.1 * k * k, 0)), 0.035, z)),
      plain: strings.flatMap(([w, y], n) => [-0.55, 0, 0.55].map((k, i) => dot(k * w!, y! + 0.2, z, 0.075, GUMS[(n + i) % GUMS.length]!))),
    }));
  }

  // No people among them: whoever looks like a person beside the way is one, and may need help.
  function bell(): Parts {
    const half = [[0.1, 2.24], [0.2, 2.1], [0.16, 1.96], [0.44, 1.8], [0.6, 1.46], [0.66, 1], [0.92, 0.6], [0.88, 0.44], [0.26, 0.42], [0.22, 0.2], [0.08, 0.1]], line = [...half.map(([x, y]) => vec(-x!, y)), ...half.slice().reverse().map(([x, y]) => vec(x, y))];
    const band = (wide: number, y: number) => piping([-1, -0.5, 0, 0.5, 1].map((k) => vec(k * wide, y + 0.07 * k * k, 0)), 0.035, 0);
    return cut(line, (z) => ({
      icing: [band(0.62, 0.72), band(0.5, 1.5)].map((g) => g.translate(0, 0, z)),
      plain: [...[-0.36, 0, 0.36].map((x, i) => dot(x, 1.12, z, 0.085, GUMS[i]!)), dot(0, 0.29, z, 0.1, GUMS[2]!)],
    }));
  }
}

const dot = (x: number, y: number, z: number, r: number, colour: string) => paint(new THREE.SphereGeometry(r, 10, 8).scale(1, 1, 0.6).translate(x, y, z), colour);

// Does the same on the front and on the back.
const both = (z: number, make: (z: number) => void) => [-z, z].forEach(make);

function merge(into: Parts, from: Parts): void {
  for (const [kind, list] of Object.entries(from) as [keyof Parts, THREE.BufferGeometry[]][]) (into[kind] ??= []).push(...list);
}

function moved(parts: Parts, to: THREE.Matrix4): Parts {
  for (const list of Object.values(parts)) for (const g of list) g.applyMatrix4(to);
  return parts;
}

const gap = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// How high the snow lies here.
const top = (g: Ground, p: THREE.Vector3) => Math.max(...spotsAt(g, p).filter((spot) => Math.abs(spot.y - p.y) < 2).map((spot) => spot.y), p.y - 0.4);
