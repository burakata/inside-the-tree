// The picture of the E key that goes down and up. Among its neighbours, so that it is found by where it is, also by those who do not read.
import * as THREE from 'three';
import { createNote, HIGH, INK, paper } from './note.ts';
import { clamp } from './shapes.ts';

export type Press = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, shown: boolean, time: number, dt: number): void };

const SIDE = 92, GAP = 98, DEEP = 11; // a key, from one to the next, and how far it goes down
const QUIET = ['#e4d8c4', '#bcaa8f', INK], BRIGHT = ['#ffc65c', '#bd7624', '#4a2a10'];

export function createPress(): Press {
  const { mesh, pen, picture, drawn } = createNote(2);
  (mesh.material as THREE.Material).depthFunc = THREE.AlwaysDepth; // in front of everything: a cane before it would hide the one thing that helps
  [0, DEEP].forEach((down, i) => {
    pen.setTransform(1, 0, 0, 1, 0, i * HIGH);
    paper(pen);
    ['A', 'S', 'D'].forEach((letter, k) => cap(172 + k * GAP, 168, letter));
    cap(172 + GAP - 28, 70, 'W');
    cap(172 + GAP * 2 - 28, 70, 'E', down, BRIGHT);
  });
  drawn();
  let size = 0;

  function cap(x: number, y: number, letter: string, down = 0, [top, side, ink] = QUIET): void {
    const box = (high: number, colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.roundRect(x - SIDE / 2, y - SIDE / 2 + high, SIDE, SIDE - DEEP, 16);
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
    show(p, eye, shown, time, dt) {
      size += ((shown ? 1 : 0) - size) * (1 - Math.exp(-8 * dt));
      mesh.visible = size > 0.02;
      picture.value = time % 1.1 < 0.4 ? 1 : 0;
      mesh.position.copy(p);
      mesh.scale.setScalar(clamp(p.distanceTo(eye) * 0.26, 1.6, 3) * Math.max(size, 0.001));
    },
  };
}
