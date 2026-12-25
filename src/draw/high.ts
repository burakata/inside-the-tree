// What hangs high and waits for the robin: strings of bulbs across the way with a glass star in the middle, and the large baubles
// beside it. Each is dark until the robin touches it. Then it flares up, swings, and lights the snow below. And the bough that holds
// what only the robin can fetch.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import { LARGE } from './baubles.ts';
import { bulbShape, drawHalos, hangBulbs, type Bulb } from './bulbs.ts';
import type { Lamps } from './lamps.ts';
import type { Needles } from './needles.ts';
import { air, solid } from './shade.ts';
import { branch, dice, join, paint, shape, smoothstep, stepsAlong, vec } from './shapes.ts';
import { burst } from './spark.ts';
import { PARTS, snowOn, trunkRadius, twigsOn, type Bough } from './tree.ts';

export type High = {
  root: THREE.Group;
  glows: number[]; // how brightly each of `place.high` shines just now
  /** `rung`: which the robin has touched. `near`: the dark one it would touch next. */
  show(rung: number[], near: number | null, dt: number): void;
};

const GLASS_STAR = '#ffd27a';
const UP = 13; // metres of cord above a string, up into the dark
const WAITS = 14; // seconds without a touch after which they call again
const SEEN = 34; // metres: from further away nobody can see which one calls

type Group = { p: THREE.Vector3; members: number[]; power: number }; // what lights the snow together

export function createHigh(place: Place, colours: string[], lamps: Lamps, needles: Needles): High {
  const root = new THREE.Group(), count = place.high.length, at = place.high.map(({ at: p }) => vec(p.x, p.y, p.z));
  const strings: number[][] = []; // the bulbs of each
  place.high.forEach(({ string }, i) => { if (string !== undefined) (strings[string] ??= []).push(i); });
  const balls = place.high.flatMap(({ string }, i) => (string === undefined ? [i] : []));
  const middle = new Set(strings.map((list) => list[list.length >> 1]!));
  const colourOf = (i: number) => (middle.has(i) ? GLASS_STAR : balls.includes(i) ? LARGE[balls.indexOf(i)]! : colours[(i * 3) % colours.length]!);
  const paints = at.map((_, i) => new THREE.Color(colourOf(i)));

  const bulbs = strings.flat().filter((i) => !middle.has(i)), stars = [...middle];
  const hung = [hang(bulbs, bulbShape(12), 0.77), hang(stars, glassStar(), 1.9)];
  const halos = drawHalos(at.map((p, i) => ({ p, colour: colourOf(i), size: place.high[i]!.r * (balls.includes(i) ? 5 : 7), when: 0, power: 0.5 })), true);
  const shining = halos.geometry.getAttribute('aOn') as THREE.BufferAttribute;
  root.add(...hung.map(({ mesh }) => mesh), halos, new THREE.Mesh(lamps.bake(join(strings.flatMap(wires))), solid('plain')), new THREE.Mesh(lamps.bake(join(strings.flatMap(bows))), solid('icing', { bothSides: true })));
  for (const { high } of place.things) if (high) root.add(...holding(vec(high.x, high.y, high.z)));
  const puffs = Array.from({ length: 3 }, burst);
  root.add(...puffs.map((puff) => puff.points));

  const groups: Group[] = [
    ...strings.map((list) => ({ p: at[list[list.length >> 1]!]!, members: list, power: 1 })),
    ...balls.map((i) => ({ p: at[i]!, members: [i], power: 0.8 })),
  ];
  // `since`: seconds since it was touched. `again`: since the whole of its string flared up, less than 0 before.
  const on = new Float32Array(count), since = new Float32Array(count).fill(99), again = new Float32Array(count).fill(99), glows = new Array<number>(count).fill(0), lit = new Set<number>();
  let idle = WAITS, next = 0;

  return {
    root,
    glows,
    show(rung, near, dt) {
      const time = air.uTime.value;
      idle += dt;
      for (const i of rung) if (!lit.has(i)) {
        lit.add(i);
        since[i] = idle = 0;
        puffs[next++ % puffs.length]!.at(at[i]!, colourOf(i));
        // The last of a string sets all of it off once more, one after the other.
        const list = strings[place.high[i]!.string!] ?? [];
        if (list.every((one) => lit.has(one))) list.forEach((one, k) => (again[one] = -0.35 - 0.09 * k));
      }
      for (let i = 0; i < count; i++) {
        since[i]! += dt;
        again[i]! += dt;
        const is = lit.has(i), flash = Math.max(Math.exp(-2.4 * since[i]!), again[i]! < 0 ? 0 : Math.exp(-2.4 * again[i]!));
        on[i]! += ((is ? 1 : 0) - on[i]!) * (1 - Math.exp(-10 * dt));
        // Asleep, a little light still stirs in them. The one the robin would touch next brightens, and when nothing has been
        // touched for a while a light runs along every string: "here, up here".
        const runs = idle > WAITS ? Math.exp(-6 * ((time * 0.42 - (i % 5) * 0.09 + 1) % 1)) : 0;
        const call = is ? 0 : i === near ? 0.75 + 0.25 * Math.sin(time * 9) : 0.05 + 0.04 * Math.sin(time * 1.3 + i * 2.1) + 0.8 * runs;
        const swing = 0.55 * Math.exp(-1.1 * since[i]!) * Math.sin(since[i]! * 5.2) + 0.035 * Math.sin(time * 0.8 + i);
        glows[i] = on[i]! * (1 + 1.6 * flash) + 0.22 * call;
        shining.setX(i, on[i]! * (0.8 + 1.8 * flash) + (at[i]!.distanceTo(air.uEye.value) < SEEN ? 0.4 * call : 0));
        for (const { state, slot } of hung) if (slot.has(i)) state.setXYZW(slot.get(i)!, on[i]!, flash, call, swing);
      }
      shining.needsUpdate = true;
      for (const { state } of hung) state.needsUpdate = true;
      for (const puff of puffs) puff.show(dt);
      shineBelow();
    },
  };

  // The two nearest that are lit shine on everything round them, each only by as much as it is brighter than the third. So none of
  // them comes on or goes out at once when another becomes one of the two.
  function shineBelow(): void {
    const near = groups.map((group) => {
      const share = group.members.reduce((sum, i) => sum + glows[i]! * Number(lit.has(i)), 0) / group.members.length;
      return { group, power: share * group.power * smoothstep(-group.p.distanceTo(air.uStar.value), -24, 0) };
    }).filter(({ power }) => power > 0).sort((a, b) => b.power - a.power);
    air.uHigh.value.forEach((p, k) => {
      const one = near[k], colour = air.uHighColour.value[k]!.setScalar(0);
      if (!one) return;
      p.copy(one.group.p);
      for (const i of one.group.members) if (lit.has(i)) colour.add(vec(paints[i]!.r, paints[i]!.g, paints[i]!.b).lerp(vec(1, 0.62, 0.28), 0.45).multiplyScalar(1 / one.group.members.length));
      colour.normalize().multiplyScalar(one.power - (near[2]?.power ?? 0));
    });
  }

  // A bough of its own that comes from the trunk over everything and bends down to the way, with a cushion of snow near its end for what lies there.
  function holding(p: THREE.Vector3): THREE.Object3D[] {
    const far = Math.hypot(p.x, p.z), THICK = 1.1, out = (part: number, y: number, aside = 0) => vec(p.x * part - (p.z / far) * aside, y, p.z * part + (p.x / far) * aside);
    const foot = p.y + 10, thin = (i: number) => (i < PARTS ? THICK * (1 - (i / PARTS) * 0.7) : 0.08), low = 0.7 * THICK * 0.33 + 0.3;
    const line = new THREE.CatmullRomCurve3([out((trunkRadius(foot) - 1.2) / far, foot), out(0.45, p.y + 8.6, 2), out(0.76, p.y + 5, 1.2), out(0.92, p.y + 1.2, 0.3), out(1, p.y - low), out(1.035, p.y - low + 0.45)]);
    const bough: Bough = { degrees: 0, y: foot, thick: THICK, long: far, steps: stepsAlong(line.getSpacedPoints(PARTS)) };
    const { roll } = dice(8), cushion = new THREE.SphereGeometry(1, 18, 10).scale(1.05, 0.5, 0.95).translate(p.x, p.y - 0.42, p.z);
    return [
      new THREE.Mesh(lamps.bake(paint(branch(bough.steps, (i) => [thin(i), thin(i) * 0.85], 9, 0.55), '#fff')), solid('bark')),
      new THREE.Mesh(lamps.bake(join([snowOn(bough, thin), paint(cushion, '#fff')])), solid('snow', { bothSides: true })),
      ...twigsOn(bough, roll).flatMap((group) => needles.plant(group, 'close') ?? []),
    ];
  }

  function hang(list: number[], glass: THREE.BufferGeometry, tall: number) {
    const hangs: Bulb[] = list.map((i) => ({ p: at[i]!, colour: colourOf(i), when: 0, size: (2 * place.high[i]!.r) / tall }));
    const { mesh, state } = hangBulbs(hangs, glass, (i) => facing(list[i]!));
    return { mesh, state, slot: new Map(list.map((i, k) => [i, k])) };
  }

  // Across the way, so that a string is seen from the front by whoever comes along it.
  function facing(i: number): number {
    const list = strings[place.high[i]!.string!]!, a = at[list[0]!]!, b = at[list.at(-1)!]!;
    return Math.atan2(-(b.z - a.z), b.x - a.x);
  }

  function ends(list: number[]): { line: THREE.Vector3[]; up: [THREE.Vector3, THREE.Vector3][] } {
    const tops = list.map((i) => at[i]!.clone().add(vec(0, place.high[i]!.r * 0.94, 0)));
    const beyond = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(a.clone().sub(b).multiplyScalar(0.55)).add(vec(0, 0.3, 0));
    const both = [beyond(tops[0]!, tops[1]!), beyond(tops.at(-1)!, tops.at(-2)!)] as const;
    // At the trunk it is tied to the bark, anywhere else to a bough further up in the dark.
    const tied = both.map((p): [THREE.Vector3, THREE.Vector3] => {
      const far = Math.hypot(p.x, p.z);
      return [p, far < 12 ? vec((p.x / far) * 8, p.y + 0.4, (p.z / far) * 8) : p.clone().add(vec(0, UP, 0))];
    });
    return { line: [both[0], ...tops, both[1]], up: tied };
  }

  function wires(list: number[]): THREE.BufferGeometry[] {
    const { line, up } = ends(list);
    return [
      paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 40, 0.045, 5), '#1c4634'),
      ...up.map(([from, to]) => paint(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.03, 5), '#6b5230')),
    ];
  }

  // A red bow where a string is tied.
  function bows(list: number[]): THREE.BufferGeometry[] {
    const turn = facing(list[0]!);
    return ends(list).up.flatMap(([p]) => [
      ...[-1, 1].flatMap((side) => [
        new THREE.TorusGeometry(0.2, 0.075, 6, 14).scale(1.25, 0.8, 1).rotateZ(side * 0.45).translate(side * 0.29, 0.08, 0),
        new THREE.CapsuleGeometry(0.07, 0.42, 3, 6).rotateZ(side * 0.42).translate(side * 0.16, -0.3, 0),
      ]),
      new THREE.SphereGeometry(0.12, 10, 8),
    ].map((g) => paint(g.rotateY(turn).translate(p.x, p.y, p.z), '#c23b32')));
  }
}

// A star of glass with a ridge along each of its points, 1.9 tall with the ring it hangs on.
function glassStar(): THREE.BufferGeometry {
  const position: number[] = [], uv: number[] = [], corner = (i: number) => {
    const turn = (i / 10) * Math.PI * 2, far = i % 2 ? 0.44 : 0.95;
    return [Math.sin(turn) * far, Math.cos(turn) * far - 0.05, 0];
  };
  for (let i = 0; i < 10; i++) for (const front of [1, -1]) {
    const [a, b] = front > 0 ? [corner(i + 1), corner(i)] : [corner(i), corner(i + 1)];
    position.push(...a!, ...b!, 0, -0.05, front * 0.34);
    uv.push(0, 0, 0, 0, 0, 0);
  }
  const glass = paint(shape(position, uv, position.flatMap((_, i) => (i % 3 ? [] : [i / 3]))), '#fff');
  return join([glass, paint(new THREE.TorusGeometry(0.09, 0.03, 6, 12).translate(0, 0.97, 0), '#000')]);
}
