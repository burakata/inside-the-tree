// Footprints. A picture of the snow round the star, seen from above, that every snowy surface reads.
import * as THREE from 'three';
import type { Star } from '../rules/star.ts';
import { air, TRACKS_WIDE } from './shade.ts';

const SIZE = 1024, PER_METRE = SIZE / TRACKS_WIDE, SEEN = SIZE * 0.47; // further away than SEEN the snow is new again
const LONG = 0.23, WIDE = 0.135, APART = 0.19; // half a foot, and half the distance between two feet

export type Tracks = { step(star: Star): void; land(star: Star): void };

export function createTracks(): Tracks {
  const data = new Uint8Array(SIZE * SIZE), texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  air.uTracks.value = texture;
  const wrap = (i: number) => ((i % SIZE) + SIZE) % SIZE;
  let left = 1, middle: { x: number; z: number } | null = null;

  // An oval hollow with a low wall of pushed-up snow left out: only depth, from 0 to 1.
  const press = (x: number, z: number, turn: number, long: number, wide: number) => {
    const s = Math.sin(turn), c = Math.cos(turn), reach = Math.ceil(long * 1.5 * PER_METRE);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const u = i / PER_METRE, v = j / PER_METRE, ahead = (u * s + v * c) / long, aside = (u * c - v * s) / wide;
        const deep = Math.min(1, Math.max(0, 1.35 - Math.hypot(ahead, aside)) * 1.6);
        if (deep <= 0) continue;
        const k = wrap(Math.round(z * PER_METRE) + j) * SIZE + wrap(Math.round(x * PER_METRE) + i);
        data[k] = Math.max(data[k]!, deep * 255);
      }
    }
    texture.needsUpdate = true;
  };

  // The picture repeats, so what the star has left far behind is wiped before it comes round again.
  const wipe = (star: Star) => {
    const x = Math.round(star.p.x * PER_METRE), z = Math.round(star.p.z * PER_METRE), was = middle;
    middle = { x, z };
    if (!was) return;
    const strip = (from: number, to: number, clear: (i: number) => void) => {
      const sign = Math.sign(to - from), count = Math.min(Math.abs(to - from), SIZE);
      for (let k = 0; k <= count; k++) clear(wrap(Math.round(from + sign * (SEEN + k))));
    };
    strip(was.x, x, (column) => { for (let row = 0; row < SIZE; row++) data[row * SIZE + column] = 0; });
    strip(was.z, z, (row) => data.fill(0, row * SIZE, (row + 1) * SIZE));
  };

  return {
    step(star) {
      wipe(star);
      left = -left;
      press(star.p.x + Math.cos(star.face) * APART * left, star.p.z - Math.sin(star.face) * APART * left, star.face, LONG, WIDE);
    },
    land(star) {
      wipe(star);
      press(star.p.x, star.p.z, star.face, 0.3, 0.36);
    },
  };
}
