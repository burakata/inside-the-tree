// Pictures of keys that go down and up. The star's stands among its neighbours, so that it is found by where it is, also by those who do not read.
// The robin's are red, like its breast, and carry signs instead of letters.
import * as THREE from 'three';
import { createNote, HIGH, INK, paper, type Note } from './note.ts';
import { clamp } from './shapes.ts';

export type Press = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, shown: boolean, time: number, dt: number): void };

type Look = [top: string, side: string, ink: string];
const QUIET: Look = ['#e4d8c4', '#bcaa8f', INK], BRIGHT: Look = ['#ffc65c', '#bd7624', '#4a2a10'], RED: Look = ['#c73a1c', '#7a2110', '#fbeedd'];
const SIDE = 92, GAP = 98, DEEP = 11; // a key, from one to the next, and how far it goes down
const MIDDLE = 256, UPPER = 70, LOWER = 168; // of the paper, and of its two rows of keys
const EVERY = 1.1, DOWN = 0.4; // seconds from one press to the next, and that a key stays down

/** In front of everything: a cane before it would hide the one thing that helps. */
export function always({ mesh }: Note): void {
  (mesh.material as THREE.Material).depthFunc = THREE.AlwaysDepth;
}

/** Which picture to show: 0 with every key up, then one after the other goes down. */
export const pressed = (time: number, keys: number) => (time % EVERY < DOWN ? 1 + (Math.floor(time / EVERY) % keys) : 0);

/** The E key, above the star. */
export function createPress(): Press {
  const note = createNote(2), { mesh, pen, picture, drawn } = note;
  always(note);
  [0, DEEP].forEach((down, i) => {
    pen.setTransform(1, 0, 0, 1, 0, i * HIGH);
    paper(pen);
    ['A', 'S', 'D'].forEach((letter, k) => key(pen, 172 + k * GAP, LOWER, 0, QUIET, letter));
    key(pen, 172 + GAP - 28, UPPER, 0, QUIET, 'W');
    key(pen, 172 + GAP * 2 - 28, UPPER, down, BRIGHT, 'E');
  });
  drawn();
  let size = 0;

  return {
    mesh,
    show(p, eye, shown, time, dt) {
      size += ((shown ? 1 : 0) - size) * (1 - Math.exp(-8 * dt));
      mesh.visible = size > 0.02;
      picture.value = pressed(time, 1);
      mesh.position.copy(p);
      mesh.scale.setScalar(clamp(p.distanceTo(eye) * 0.26, 1.6, 3) * Math.max(size, 0.001));
    },
  };
}

/** The robin's keys, on empty paper. `down`: which of them is pressed, from 1 on, or 0. */
export const ROBINS = {
  arrows: { keys: 4, draw(pen: CanvasRenderingContext2D, down: number): void {
    [[GAP, LOWER, 0], [0, UPPER, -1], [-GAP, LOWER, 2], [0, LOWER, 1]].forEach(([x, y, turn], k) =>
      key(pen, MIDDLE + x!, y!, down === k + 1 ? DEEP : 0, RED, () => arrow(pen, (turn! * Math.PI) / 2)));
  } },
  // The big one at the edge, two rows high. Its neighbours are empty, because what stands on them differs from land to land.
  enter: { keys: 1, draw(pen: CanvasRenderingContext2D, down: number): void {
    for (const [x, y] of [[124, UPPER], [222, UPPER], [148, LOWER], [246, LOWER]] as const) key(pen, x, y, 0, QUIET);
    key(pen, 372, (UPPER + LOWER) / 2, down ? DEEP : 0, RED, () => enter(pen), (high) => {
      pen.roundRect(278, UPPER - SIDE / 2 + high, 146, SIDE - DEEP, 16);
      pen.roundRect(302, UPPER - SIDE / 2 + high, 122, SIDE + GAP - DEEP, 16);
    });
  } },
};

function key(pen: CanvasRenderingContext2D, x: number, y: number, down: number, [top, side, ink]: Look, sign?: string | (() => void),
  outline = (high: number) => pen.roundRect(x - SIDE / 2, y - SIDE / 2 + high, SIDE, SIDE - DEEP, 16)): void {
  for (const [high, colour] of [[DEEP, side], [down - 2, top]] as const) {
    pen.fillStyle = colour;
    pen.beginPath();
    outline(high);
    pen.fill();
  }
  if (!sign) return;
  pen.save();
  pen.translate(x, y - DEEP / 2 + down);
  pen.fillStyle = pen.strokeStyle = ink;
  if (typeof sign === 'function') {
    [pen.lineWidth, pen.lineCap, pen.lineJoin] = [11, 'round', 'round'];
    pen.beginPath();
    sign();
    pen.stroke();
  } else {
    pen.font = '800 52px system-ui, sans-serif';
    [pen.textAlign, pen.textBaseline] = ['center', 'middle'];
    pen.fillText(sign, 0, 0);
  }
  pen.restore();
}

function arrow(pen: CanvasRenderingContext2D, turn: number): void {
  pen.rotate(turn);
  line(pen, [[-21, 0], [21, 0]], [[4, -17], [21, 0], [4, 17]]);
}

// Down and to the left, as on the key itself.
function enter(pen: CanvasRenderingContext2D): void {
  line(pen, [[32, -44], [32, 14], [-30, 14]], [[-10, -7], [-30, 14], [-10, 35]]);
}

function line(pen: CanvasRenderingContext2D, ...lines: [number, number][][]): void {
  for (const points of lines) points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
}
