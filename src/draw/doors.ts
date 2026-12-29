// The little doors, numbered like an Advent calendar: each in a hollow log with snow on it, in a frame of sugar cane. Light shows
// round the edge of one that is shut, and it opens a crack when the star is near: somebody is at home. An open one stays open and lit.
import * as THREE from 'three';
import type { Door, Place } from '../places/place.ts';
import type { Pad } from '../rules/ground.ts';
import type { Star } from '../rules/star.ts';
import type { Progress } from '../rules/wishes.ts';
import { arch, archLine, baked, box, flatUv, ICING, oven, pillow, piping, type Parts } from './baking.ts';
import { calm } from './calm.ts';
import { FLOOR, SCENES, type Scene } from './door-scenes.ts';
import { part } from './felt.ts';
import type { Lamps } from './lamps.ts';
import { createPuppets, type Puppets } from './puppets.ts';
import { air, solid, type Light } from './shade.ts';
import { gridIndex, join, lerp, noise3, paint, shape, smoothstep, vec } from './shapes.ts';

export type Doors = {
  root: THREE.Group;
  mounds: Pad[]; // the snow the logs stand on, where nobody walks
  lights: Light[]; // what falls out of those that are open
  build(): void; // when all lamps are in their places
  show(progress: Progress, star: Star, dt: number): void;
};

type One = { door: Door; scene: Scene; room: Puppets; frame: THREE.Matrix4; middle: THREE.Vector3; light: Light; since: number; open: number; near: number; posed: boolean }; // since: seconds since it was opened, less than 0 before. open: how far, 1 is all the way. near: whether the star is, eased. posed: whether everybody in it is in their place

const R = 1.25, FRONT = 0.9, TALL = 2.5, WIDE = 1.3, HIGH = 1.6; // the log, how far in front of its middle the door is, and the hole for the door
const COLOURS = ['#a9322a', '#2f6f4e', '#2c4f86', '#7d3a5c', '#b3541e']; // of the doors
const OPENS = 2.75; // radians: folded back, so that it hides nothing from either side
const SEEN = 55, MOVES = 24, HEARS = 7.5; // metres: from which a door is drawn, from which it is seen that somebody moves behind it, and from which they notice the star
const WARM = vec(1, 0.6, 0.27);

export function createDoors(place: Place, lamps: Lamps): Doors {
  const root = new THREE.Group(), all: One[] = place.doors.map((door, i) => {
    const frame = new THREE.Matrix4().makeRotationY(door.faces).setPosition(door.at.x, door.at.y, door.at.z), scene = SCENES[door.n]!();
    const room = createPuppets([leaf(door.n, COLOURS[i % COLOURS.length]!), seam(), walls(scene), ...scene.parts], vec(0, FLOOR + 1.3, 0.42));
    room.mesh.applyMatrix4(frame);
    root.add(room.mesh);
    return { door, scene, room, frame, middle: vec(0, FLOOR + 0.8, FRONT).applyMatrix4(frame), light: { p: vec(0, 1.5, FRONT + 1.5).applyMatrix4(frame), colour: vec(), power: 0 }, since: -1, open: 0, near: 0, posed: false };
  });

  return {
    root,
    mounds: place.doors.filter(({ high }) => !high).map(({ n, at }) => ({ id: `under door ${n}`, at: { ...at, y: at.y - 0.06 }, r: 1.95 })),
    lights: all.map(({ light }) => light),
    build() {
      const move = (g: THREE.BufferGeometry, { frame }: One) => g.applyMatrix4(frame);
      const outsides = all.map((one) => {
        const parts = outside(!!one.door.high);
        for (const list of Object.values(parts)) for (const g of list) move(g, one);
        return parts;
      });
      root.add(baked(outsides, oven(), lamps), new THREE.Mesh(lamps.bake(join(all.map((one) => move(log(one.door), one)))), solid('bark')));
      for (const { room, middle } of all) lamps.now(middle, room.lamp);
    },
    show({ doors }, star, dt) {
      const time = air.uTime.value;
      for (const it of all) {
        const { door, room, scene, middle, light } = it, first = it.since < 0, away = middle.distanceTo(air.uEye.value), isOpen = doors.includes(door.n);
        if (isOpen) it.since = first ? 0 : it.since + dt;
        const near = !isOpen && Math.hypot(star.p.x - door.at.x, star.p.z - door.at.z) < HEARS && Math.abs(star.p.y - door.at.y) < HEARS;
        it.near += ((near ? 1 : 0) - it.near) * (1 - Math.exp(-3 * dt));
        // Shut, it is pushed open a crack now and then from the inside. Open, it swings a little past where it stays.
        const peeps = it.near * smoothstep(Math.sin(time * 1.6 + door.n), 0.55, 0.95) * (0.2 + 0.03 * Math.sin(time * 11)), rest = calm.matches ? 1 : 1 - Math.exp(-4.2 * it.since) * Math.cos(it.since * 6.5);
        it.open = isOpen ? lerp(0.07, 1, rest) : peeps;
        room.mesh.visible = away < SEEN;
        light.power = isOpen ? smoothstep(it.since, 0, 0.5) * (0.93 + 0.07 * Math.sin(time * 2.3 + door.n)) * 0.55 : 0;
        light.colour.copy(WARM);
        if (!room.mesh.visible) continue;
        lamps.now(middle, room.lamp);
        room.on.value = isOpen ? lerp(0.45, 1.15, smoothstep(it.since, 0, 0.6)) : 0.4 + 0.12 * Math.sin(time * 2 + door.n) + 0.3 * peeps;
        const clears = smoothstep(it.open, 0.25, 0.8); // its hinges take it out past the cane, or it would cut the cane in two
        room.pose(0, [-WIDE / 2 + 0.03 - 0.2 * clears, FLOOR, FRONT - 0.03 + 0.12 * clears], [0, -it.open * OPENS, 0]);
        room.pose(1, [0, FLOOR, FRONT - 0.09], [0, 0, 0], isOpen || peeps > 0.02 ? 0 : 1);
        room.pose(2, [0, 0, 0]);
        if (away < MOVES || !it.posed) scene.move((i, ...more) => room.pose(3 + i, ...more), time, it.since);
        it.posed = true;
      }
    },
  };
}

/* ----- the log, standing at 0, 0, 0 with its door towards z ----- */

// Bark all round but for the flat front. It has roots where it stands, and is round below where it hangs.
function log({ high, n }: Door): THREE.BufferGeometry {
  const ROUND = 44, from = Math.acos((FRONT - 0.04) / R), position: number[] = [], uv: number[] = [];
  const rows = high ? [[-0.42, 0.05], [-0.4, 0.45], [-0.3, 0.8], [-0.12, 0.98]] : [[-0.3, 1.32], [0, 1.18], [0.22, 1.06]];
  const rings = [...rows, ...Array.from({ length: 9 }, (_, i) => [0.45 + (i * (TALL - 0.45)) / 8, 1])] as [number, number][];
  for (const [y, wide] of rings) for (let j = 0; j <= ROUND; j++) {
    const turn = -from - (j / ROUND) * (Math.PI * 2 - from * 2), s = Math.sin(turn), c = Math.cos(turn);
    const ridge = 0.1 * (noise3(s * 4 + n, y * 0.7, c * 4 + 9) - 0.5) + (wide > 1 ? (wide - 1) * 0.5 * Math.sin(turn * 5 + n) : 0), edge = j === 0 || j === ROUND;
    const r = R * (edge ? 1 : wide + ridge);
    position.push(s * r, y, high && wide < 1 ? Math.min(c * r, FRONT - 0.04) : c * r);
    uv.push((j / ROUND) * 5, y * 1.6);
  }
  return paint(shape(position, uv, gridIndex(rings.length, ROUND)), '#fff');
}

function outside(high: boolean): Parts {
  const half = Math.sqrt(R ** 2 - FRONT ** 2) + 0.05, foot = high ? -0.14 : -0.3, wood = '#7d6048', dark = '#5f3d24';
  // The flat front, sawn out of the log, with a hole for the door.
  const front = new THREE.Shape([[-half, foot], [half, foot], [half, TALL], [-half, TALL]].map(([x, y]) => new THREE.Vector2(x, y)));
  front.holes.push(new THREE.Path(arch(WIDE, HIGH).getPoints(12).map((p) => p.add(new THREE.Vector2(0, FLOOR)))));
  const g = new THREE.ExtrudeGeometry(front, { depth: 0.1, bevelEnabled: false }).translate(0, 0, FRONT - 0.1);
  const cane = new THREE.CatmullRomCurve3([...archLine(WIDE + 0.14, HIGH + 0.07), vec(-WIDE / 2 - 0.07, 0, 0)], false, 'catmullrom', 0.2);
  const snow = [cap(), pillow(WIDE + 0.42, 0.15, 0.36, 0, FLOOR - 0.02, FRONT + 0.17)];
  const drops = Array.from({ length: 11 }, (_, i) => {
    const turn = -1.25 + (i / 10) * 2.5, long = 0.12 + 0.22 * Math.abs(Math.sin(i * 2.3 + 1));
    return paint(new THREE.ConeGeometry(0.045, long, 7).rotateX(Math.PI).translate(Math.sin(turn) * 1.3, TALL + 0.02 - long / 2, Math.cos(turn) * 1.22), ICING);
  });
  const parts: Parts = {
    biscuit: [flatUv(paint(g, wood)), box(WIDE + 0.36, 0.14, 0.34, 0, FLOOR - 0.09, FRONT + 0.13, dark)],
    candy: [paint(new THREE.TubeGeometry(cane, 44, 0.075, 9).translate(0, FLOOR, FRONT + 0.03), '#fff')],
    icing: drops,
    snow,
  };
  if (!high) return parts;
  // Two red ribbons hold it, from a bough far above in the dark, and a bow where they meet.
  const top = vec(0, TALL + 1.25, 0);
  parts.plain = [
    ...[-1, 1].map((side) => paint(new THREE.TubeGeometry(new THREE.LineCurve3(vec(side * 1.0, TALL - 0.1, 0), top), 1, 0.05, 6), '#c23b32')),
    paint(new THREE.TubeGeometry(new THREE.LineCurve3(top, vec(0, TALL + 15, 0)), 1, 0.045, 6), '#c23b32'),
    ...[-1, 1].flatMap((side) => [
      paint(new THREE.TorusGeometry(0.24, 0.085, 7, 16).scale(1.25, 0.8, 1).rotateZ(side * 0.45).translate(side * 0.34, top.y + 0.1, 0.05), '#c23b32'),
      paint(new THREE.CapsuleGeometry(0.075, 0.5, 3, 7).rotateZ(side * 0.42).translate(side * 0.19, top.y - 0.34, 0.09), '#c23b32'),
    ]),
    paint(new THREE.SphereGeometry(0.14, 12, 9).translate(0, top.y, 0.05), '#c23b32'),
  ];
  return parts;
}

// Snow on top of the log, thick and soft, that hangs over its edge in waves.
function cap(): THREE.BufferGeometry {
  const ROUND = 72, position: number[] = [], uv: number[] = [];
  const line: [number, number][] = [[1.24, -0.16], [1.4, -0.12], [1.47, 0.04], [1.38, 0.22], [1.12, 0.38], [0.7, 0.48], [0, 0.52]];
  for (const [r, y] of line) for (let j = 0; j <= ROUND; j++) {
    const turn = (-j / ROUND) * Math.PI * 2, wave = 0.08 * Math.sin(turn * 5 + 1) + 0.03 * Math.sin(turn * 8);
    position.push(Math.sin(turn) * r * (1 + 0.25 * wave), TALL + y - (y < 0.1 ? Math.max(wave, 0) * 1.4 : 0), Math.cos(turn) * r * (1 + 0.25 * wave));
    uv.push(0.5, 0.5);
  }
  return paint(shape(position, uv, gridIndex(line.length, ROUND)), '#fff');
}

/* ----- the door itself, from its hinge at 0, 0, 0 towards x, and the room behind it ----- */

function leaf(n: number, colour: string): THREE.BufferGeometry {
  const wide = WIDE - 0.07, high = HIGH - 0.04, dark = new THREE.Color(colour).multiplyScalar(0.45).getStyle(), outline = arch(wide, high);
  const board = part(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -0.03), colour, 0.12);
  const grooves = [-0.4, -0.2, 0, 0.2, 0.4].map((x) => {
    const tall = high - wide / 2 + Math.sqrt(Math.max((wide / 2) ** 2 - x ** 2, 0)) - 0.06;
    return part(new THREE.PlaneGeometry(0.018, tall).translate(x, tall / 2 + 0.02, 0.0335), dark);
  });
  const hinges = [0.32, 1.06].flatMap((y) => [part(new THREE.CapsuleGeometry(0.028, 0.34, 4, 8).rotateZ(Math.PI / 2).translate(-wide / 2 + 0.2, y, 0.04), '#e0a540', 0.7), part(new THREE.SphereGeometry(0.052, 12, 8).scale(1, 1, 0.5).translate(-wide / 2 + 0.41, y, 0.045), '#e0a540', 0.7)]);
  const knob = [part(new THREE.SphereGeometry(0.066, 16, 12).translate(wide / 2 - 0.13, 0.62, 0.1), '#f2bd55', 0.9), part(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 18).rotateX(Math.PI / 2).translate(wide / 2 - 0.13, 0.62, 0.04), '#c98a2e', 0.7)];
  // On the inside a pale star, for when it stands open.
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i / 10) * Math.PI * 2), Math.cos((i / 10) * Math.PI * 2)).multiplyScalar(i % 2 ? 0.13 : 0.3)));
  const inside = [part(new THREE.ShapeGeometry(outline, 12).rotateY(Math.PI).scale(0.94, 0.96, 1).translate(0, 0.03, -0.0445), new THREE.Color(colour).lerp(new THREE.Color('#ffe9c8'), 0.1).getStyle()), part(new THREE.ShapeGeometry(star).rotateY(Math.PI).translate(0, 0.86, -0.047), '#ffe2a0')];
  return join([board, ...grooves, ...hinges, ...knob, ...inside, ...number(n).map((g) => g.translate(0, 0.92, 0.05))]).translate(wide / 2, 0.01, 0);
}

// The light behind it that is seen all round its edge.
const seam = () => part(new THREE.ShapeGeometry(arch(WIDE - 0.005, HIGH - 0.002), 14), '#ffb45c', 0, 1);

// Only the digits that this neighbourhood needs, pressed out of icing. Each about 0.36 wide and 0.58 high, with its middle at 0, 0.
const DIGITS: Record<string, [x: number, y: number][]> = {
  1: [[-0.12, 0.17], [0.03, 0.29], [0.03, 0.29], [0.03, 0], [0.03, -0.29]],
  2: [[-0.16, 0.16], [-0.08, 0.27], [0.05, 0.28], [0.15, 0.17], [0.1, 0.02], [-0.04, -0.14], [-0.17, -0.28], [-0.17, -0.28], [0, -0.28], [0.18, -0.28]],
  3: [[-0.15, 0.2], [-0.04, 0.29], [0.1, 0.26], [0.13, 0.13], [0.05, 0.03], [-0.03, 0.02], [0.06, 0.01], [0.16, -0.11], [0.1, -0.26], [-0.05, -0.29], [-0.17, -0.19]],
  7: [[-0.17, 0.28], [0, 0.28], [0.17, 0.28], [0.17, 0.28], [0.07, 0.02], [-0.04, -0.29]],
  8: [[0, 0.02], [0.12, 0.1], [0.12, 0.23], [0, 0.29], [-0.12, 0.23], [-0.12, 0.1], [0, 0.02], [0.15, -0.09], [0.14, -0.23], [0, -0.29], [-0.14, -0.23], [-0.15, -0.09], [0, 0.02]],
};
const number = (n: number) => [...String(n)].flatMap((digit, i, all) => {
  const x = (i - (all.length - 1) / 2) * 0.42, points = DIGITS[digit]!.map(([a, b]) => vec(a, b, 0)), size = all.length > 1 ? 1.05 : 1.3;
  const g = piping(points, 0.052, 0, false), ends = points.map((p) => new THREE.SphereGeometry(0.052, 8, 6).translate(p.x, p.y, 0)); // round where two strokes meet
  return [g, ...ends].map((one) => part(one, '#fff3df', 0.25).scale(size, size, 0.8).translate(x, 0, 0));
});

// The inside of the log: round walls with stripes of paper, a floor, and a string of small flags.
function walls({ paper, floor }: Scene): THREE.BufferGeometry {
  const RIM = 1.02, STRIPES = 26, from = Math.acos((FRONT - 0.1) / RIM), a = new THREE.Color(paper), b = a.clone().multiplyScalar(0.8), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < STRIPES; i++) {
    const wide = (Math.PI * 2 - from * 2) / STRIPES;
    parts.push(part(new THREE.CylinderGeometry(RIM, RIM, TALL - FLOOR, 2, 1, true, from + i * wide, wide).translate(0, FLOOR + (TALL - FLOOR) / 2, 0).scale(1, 1, 0.72), (i % 2 ? a : b).getStyle()));
  }
  parts.push(
    part(new THREE.CircleGeometry(RIM, 30).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), floor),
    part(new THREE.BoxGeometry(WIDE, 0.02, 0.3).translate(0, FLOOR - 0.01, FRONT - 0.1), floor),
    ...[-1, 1].map((side) => part(new THREE.BoxGeometry(0.02, TALL - FLOOR, 0.34).translate(side * (WIDE / 2 + 0.01), FLOOR + (TALL - FLOOR) / 2, FRONT - 0.19), b.getStyle())), // from the round wall to the frame
    part(new THREE.CircleGeometry(RIM, 30).rotateX(Math.PI / 2).translate(0, TALL - 0.02, 0), b.getStyle()),
  );
  for (let i = 0; i < 7; i++) {
    const turn = -0.95 + (i / 6) * 1.9, x = Math.sin(turn) * 0.8, z = -Math.cos(turn) * 0.62, y = FLOOR + 1.52 - 0.12 * Math.cos(turn * 1.5);
    parts.push(part(new THREE.CircleGeometry(0.085, 3).rotateZ(-Math.PI / 2).scale(0.8, 1.05, 1).rotateY(-turn).translate(x, y, z), ['#c8322a', '#f6ead6', '#2f8a57', '#f0b23c'][i % 4]!));
  }
  return join(parts);
}
