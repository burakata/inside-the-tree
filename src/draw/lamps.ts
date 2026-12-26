// Light from bulbs and windows. It is worked out once while loading and stored in the corners of every shape,
// so hundreds of lamps cost nothing while playing.
import * as THREE from 'three';
import { air, BY_RIDE, BY_ROOFS, LATER } from './shade.ts';
import { smoothstep } from './shapes.ts';

export const ALWAYS = -1;
const REACH = 17, CELL = 9;

type Lamp = { x: number; y: number; z: number; r: number; g: number; b: number; power: number; when: number };
// `always` is light that is there from the start. `later` is light that comes on when the front has passed `when`.
export type Glow = { always: [number, number, number]; later: [number, number, number]; toward: THREE.Vector3; when: number };

export type Lamps = {
  add(p: THREE.Vector3, colour: THREE.ColorRepresentation, power: number, when: number): void;
  at(p: THREE.Vector3, facing?: THREE.Vector3): Glow;
  now(p: THREE.Vector3, into: THREE.Vector3): void; // the light there at this moment, for whoever moves about
  bake(g: THREE.BufferGeometry): THREE.BufferGeometry;
};

const cellOf = (x: number, y: number, z: number) =>
  Math.floor(x / CELL) * 73856093 ^ Math.floor(y / CELL) * 19349663 ^ Math.floor(z / CELL) * 83492791;

export function createLamps(): Lamps {
  const cells = new Map<number, Lamp[]>();

  const add: Lamps['add'] = (p, colour, power, when) => {
    const c = new THREE.Color(colour), lamp = { x: p.x, y: p.y, z: p.z, r: c.r, g: c.g, b: c.b, power, when };
    const near = new Set<number>();
    for (let x = -REACH; x <= REACH; x += CELL / 2)
      for (let y = -REACH; y <= REACH; y += CELL / 2)
        for (let z = -REACH; z <= REACH; z += CELL / 2) near.add(cellOf(p.x + x, p.y + y, p.z + z));
    for (const cell of near) (cells.get(cell) ?? cells.set(cell, []).get(cell)!).push(lamp);
  };

  const at: Lamps['at'] = (p, facing) => {
    const always: Glow['always'] = [0, 0, 0], later: Glow['later'] = [0, 0, 0], toward = new THREE.Vector3();
    const sums = [0, 0, 0, 0, 0, 0], whens = [0, 0, 0, 0, 0, 0]; // of lamps that come on with the neighbourhood, much later, with the ride, and with each of the chimneys
    for (const lamp of cells.get(cellOf(p.x, p.y, p.z)) ?? []) {
      const x = lamp.x - p.x, y = lamp.y - p.y, z = lamp.z - p.z, square = x * x + y * y + z * z;
      if (square > REACH * REACH) continue;
      const far = Math.sqrt(square) + 0.01, fade = 1 - far / REACH;
      let k = (lamp.power / (0.9 + 0.42 * square)) * Math.max(0, fade * fade);
      if (facing) k *= Math.max(0, (facing.x * x + facing.y * y + facing.z * z) / far) * 0.78 + 0.22;
      const to = lamp.when === ALWAYS ? always : later;
      to[0] += lamp.r * k;
      to[1] += lamp.g * k;
      to[2] += lamp.b * k;
      if (lamp.when === ALWAYS) continue;
      const group = lamp.when < LATER ? 0 : lamp.when < BY_RIDE ? 1 : lamp.when < BY_ROOFS ? 2 : 3 + Math.floor((lamp.when - BY_ROOFS) / 100);
      sums[group]! += k;
      whens[group]! += k * lamp.when;
      toward.x += (x / far) * k;
      toward.y += (y / far) * k;
      toward.z += (z / far) * k;
    }
    const most = sums.indexOf(Math.max(...sums)), sum = sums[most]!; // between two of them a corner goes with the stronger one: a time in the middle would be nobody's
    if (sum) toward.normalize();
    else toward.set(0, 1, 0);
    return { always, later, toward, when: sum ? Math.fround(whens[most]! / sum) : 1e5 }; // as exact as the shaders have it: a hair below BY_ROOFS would be another group
  };

  const now: Lamps['now'] = (p, into) => {
    const { always, later, when } = at(p), on = smoothstep((when < BY_RIDE ? air.uFront.value : when < BY_ROOFS ? air.uRide.value : air.uRoofs.value.getComponent(Math.min(Math.floor((when - BY_ROOFS) / 100), 2))) - when, -2.5, 4.5);
    into.set(always[0] + later[0] * on, always[1] + later[1] * on, always[2] + later[2] * on);
  };

  const bake: Lamps['bake'] = (g) => {
    const position = g.attributes.position!, normal = g.attributes.normal!, count = position.count;
    const always = new Float32Array(count * 3), later = new Float32Array(count * 3), when = new Float32Array(count);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const glow = at(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i));
      always.set(glow.always, i * 3);
      later.set(glow.later, i * 3);
      when[i] = glow.when;
    }
    g.setAttribute('aAlways', new THREE.BufferAttribute(always, 3));
    g.setAttribute('aLater', new THREE.BufferAttribute(later, 3));
    g.setAttribute('aWhen', new THREE.BufferAttribute(when, 1));
    return g;
  };

  return { add, at, now, bake };
}
