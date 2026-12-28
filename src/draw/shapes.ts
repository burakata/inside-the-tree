// Small helpers for making shapes. Every shape that is baked together has the same four parts:
// position, normal, uv and colour, and an index.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec } from '../rules/ground.ts';

export const UP = new THREE.Vector3(0, 1, 0);
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const { clamp, lerp, smoothstep } = THREE.MathUtils;

// The same "random" tree every time.
export function dice(seed: number) {
  let state = seed;
  const roll = (from = 0, to = 1): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + ((to - from) * ((t ^ (t >>> 14)) >>> 0)) / 4294967296;
  };
  return { roll, chance: (part: number) => roll() < part, pick: <T>(list: readonly T[]): T => list[Math.floor(roll(0, list.length))]! };
}
export type Dice = ReturnType<typeof dice>;

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (f: number) => f * f * (3 - 2 * f);

// Smooth noise in space, from 0 to 1.
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = ease(x - i), v = ease(y - j), w = ease(z - k);
  const row = (b: number, c: number) => lerp(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w);
}

export function shape(position: number[], uv: number[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Joins a grid of corners, `across + 1` in each row, into triangles. They face up when a row runs from right to left.
export function gridIndex(rows: number, across: number): number[] {
  const index: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return index;
}

export function paint(g: THREE.BufferGeometry, colour: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(colour), count = g.attributes.position!.count, rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(rgb, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return g;
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const g of parts) {
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    if (!g.index) weld(g);
  }
  const whole = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return whole;
}

// Makes one of all corners that are alike. A shape that was pressed out of a flat one comes with three of its own for every
// triangle, and each of them has to be lit while loading and drawn in every picture.
function weld(g: THREE.BufferGeometry): void {
  const lists = ['position', 'normal', 'uv', 'color'].map((name) => ({ name, size: g.attributes[name]!.itemSize, from: g.attributes[name]!.array })), at = lists[0]!.from, count = at.length / 3;
  const table = new Int32Array(2 ** Math.ceil(Math.log2(count * 2))).fill(-1), index = new Array<number>(count);
  // Two triangles that lie flat side by side have the same normal but for a hair.
  const alike = (a: number, b: number) => lists.every(({ name, size, from }) => { for (let k = 0; k < size; k++) if (name === 'normal' ? Math.abs(from[a * size + k]! - from[b * size + k]!) > 0.001 : from[a * size + k] !== from[b * size + k]) return false; return true; });
  let kept = 0;
  for (let i = 0; i < count; i++) {
    let slot = Math.imul(Math.round(at[i * 3]! * 4096) * 31 + Math.round(at[i * 3 + 1]! * 4096), 73856093) ^ Math.imul(Math.round(at[i * 3 + 2]! * 4096), 19349663);
    for (slot = (slot ^ (slot >>> 15)) & (table.length - 1); table[slot]! >= 0 && !alike(table[slot]!, i); slot = (slot + 1) & (table.length - 1));
    if (table[slot]! < 0) {
      table[slot] = kept;
      for (const { size, from } of lists) for (let k = 0; k < size; k++) from[kept * size + k] = from[i * size + k]!; // never past what is still to be read
      kept++;
    }
    index[i] = table[slot]!;
  }
  for (const { name, size, from } of lists) g.setAttribute(name, new THREE.BufferAttribute(from.slice(0, kept * size), size));
  g.setIndex(index);
}

export type Step = { p: THREE.Vector3; along: THREE.Vector3; side: THREE.Vector3 };

// A line of points with the direction and the right-hand side at each.
export function stepsAlong(points: Vec[]): Step[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!;
    const along = vec(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    return { p: vec(p.x, p.y, p.z), along, side: vec(-along.z, 0, along.x).normalize() };
  });
}

// A round branch along a line. `size` gives half its width and half its height at each step. `flat` presses down its top.
export function branch(steps: Step[], size: (i: number) => [number, number], ring: number, rough: number, flat = 1): THREE.BufferGeometry {
  const position: number[] = [], uv: number[] = [], q = vec(), up = vec();
  let run = 0;
  steps.forEach(({ p, along, side }, i) => {
    if (i) run += p.distanceTo(steps[i - 1]!.p);
    const [w, h] = size(i);
    up.crossVectors(side, along).normalize();
    for (let j = 0; j <= ring; j++) {
      const turn = (j / ring) * Math.PI * 2, high = Math.sin(turn) * h * (Math.sin(turn) > 0 ? flat : 1);
      q.copy(p).addScaledVector(side, Math.cos(turn) * w).addScaledVector(up, high);
      const k = 1 + (noise3(q.x * 0.55, q.y * 0.55, q.z * 0.55) - 0.5) * rough;
      q.sub(p).multiplyScalar(k).add(p);
      position.push(q.x, q.y, q.z);
      uv.push((j / ring) * 2 * Math.PI * Math.max(w, 0.5), run);
    }
  });
  return shape(position, uv, gridIndex(steps.length, ring));
}
