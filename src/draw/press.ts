// The picture of a key that goes down and up. Among its neighbours, so that it is found by where it is, also by those who do not read.
import * as THREE from 'three';
import { createNote, HIGH, INK, paper } from './note.ts';
import { clamp } from './shapes.ts';

export type Key = 'KeyE' | 'Space';
export type Press = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, key: Key | null, time: number, dt: number): void };

const SIDE = 92, GAP = 98, DEEP = 11; // a key, from one to the next, and how far it goes down
const QUIET = ['#e4d8c4', '#bcaa8f', INK], BRIGHT = ['#ffc65c', '#bd7624', '#4a2a10'];
const KEYS: Key[] = ['KeyE', 'Space'];

export function createPress(): Press {
  const { mesh, pen, picture, drawn } = createNote(KEYS.length * 2);
  (mesh.material as THREE.Material).depthFunc = THREE.AlwaysDepth; // in front of everything: a cane before it would hide the one thing that helps
  KEYS.forEach((key, i) => [0, DEEP].forEach((down, j) => {
    pen.setTransform(1, 0, 0, 1, 0, (i * 2 + j) * HIGH);
    paper(pen);
    if (key === 'KeyE') {
      ['A', 'S', 'D'].forEach((letter, k) => cap(172 + k * GAP, 168, letter));
      cap(172 + GAP - 28, 70, 'W');
      cap(172 + GAP * 2 - 28, 70, 'E', down, BRIGHT);
    } else {
      ['A', 'S', 'D', 'F'].forEach((letter, k) => cap(109 + k * GAP, 70, letter));
      cap(256, 168, '', down, BRIGHT, 330);
    }
  }));
  drawn();
  let shown: Key = 'KeyE', size = 0;

  function cap(x: number, y: number, letter: string, down = 0, [top, side, ink] = QUIET, wide = SIDE): void {
    const box = (high: number, colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.roundRect(x - wide / 2, y - SIDE / 2 + high, wide, SIDE - DEEP, 16);
      pen.fill();
    };
    box(DEEP, side!);
    box(down - 2, top!);
    pen.fillStyle = ink!;
    pen.font = '800 52px system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(letter, x, y - DEEP / 2 + down);
  }

  return {
    mesh,
    show(p, eye, key, time, dt) {
      if (key) shown = key;
      size += ((key ? 1 : 0) - size) * (1 - Math.exp(-8 * dt));
      mesh.visible = size > 0.02;
      picture.value = KEYS.indexOf(shown) * 2 + (time % 1.1 < 0.4 ? 1 : 0);
      mesh.position.copy(p);
      mesh.scale.setScalar(clamp(p.distanceTo(eye) * 0.26, 1.6, 3) * Math.max(size, 0.001));
    },
  };
}
