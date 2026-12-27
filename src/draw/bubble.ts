// The picture bubble over somebody's head. It asks without words: what is still missing is an empty ring.
import * as THREE from 'three';
import { SUGAR } from './folk.ts';
import type { Vec } from '../rules/ground.ts';
import type { Box } from '../rules/robin.ts';
import { createNote, HIGH, INK, paper, WIDE } from './note.ts';
import { clamp, vec } from './shapes.ts';
import { onPicture } from './view.ts';

export type Bubble = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, found: boolean[], open: boolean, time: number, dt: number): void };

export const CHILDS = '#2fa195'; // the scarf of the gingerbread child, on its neck and on paper

type Pen = CanvasRenderingContext2D;
type Hint = 'open' | 'snow' | 'dark' | 'high';

// Further away it is drawn larger, so that it can be read from the other end of the bough.
const wideFrom = (far: number) => clamp(far * 0.19, 1.9, 5.2);

/** Where one that is shown at `p` is on the picture, together with whoever stands under it with their feet at `feet`. `large`: as for `createBubble`. */
export function boxOf(camera: THREE.PerspectiveCamera, p: THREE.Vector3, feet: Vec, large = 1): Box {
  const { x, y, deep } = onPicture(camera, p), wide = (wideFrom(p.distanceTo(camera.position)) * large) / (deep * Math.tan((camera.fov * Math.PI) / 360)), middle = x * camera.aspect;
  return { left: middle - wide / 2, right: middle + wide / 2, low: onPicture(camera, feet).y, high: y + (wide * HIGH) / WIDE };
}

/** `draw`: what is asked for, on empty paper, when so much of it is there. `tail`: where along the paper its tail is, which stands on the place it is shown at. `large`: how much larger than others it is.
 *  `before`: how many metres nearer to the eye it is drawn, as large as it would be in its place, so that what hangs there does not hide it. */
export function createBubble(draw: (pen: Pen, found: boolean[]) => void, { tail = 0.5, large = 1, before = 0 } = {}): Bubble {
  const { mesh, pen, drawn: changed } = createNote();
  let drawn = '', size = 0, hop = 0;
  mesh.geometry.translate(0.5 - tail, 0, 0);

  return {
    mesh,
    show(p, eye, found, open, time, dt) {
      const now = found.join();
      if (now !== drawn) {
        if (drawn) hop = 1;
        drawn = now;
        paper(pen, false, tail);
        draw(pen, found);
        changed();
      }
      hop *= Math.exp(-3 * dt);
      size += ((open ? 1 : 0) - size) * (1 - Math.exp(-7 * dt));
      mesh.visible = size > 0.02;
      const far = p.distanceTo(eye), near = Math.max(far - before, Math.min(far, 4)) / far;
      const wide = wideFrom(far) * large * near * size * (1 + 0.25 * hop * Math.abs(Math.sin(time * 9)) + (found.every(Boolean) ? 0.06 * Math.sin(time * 6) : 0));
      mesh.position.copy(p).add(vec(0, Math.sin(time * 1.7) * 0.05, 0)).sub(eye).multiplyScalar(near).add(eye);
      mesh.scale.setScalar(Math.max(wide, 0.001));
    },
  };
}

/** The gingerbread child with what is left of its buttons, and beside it the buttons. `hints`: how each missing one is hidden, or who can get it, shown as a small drawing in its empty ring. */
export const buttons = (hints: Hint[]) => (pen: Pen, found: boolean[]): void => {
  child(pen, 92, found);
  found.forEach((it, i) => (it ? button(pen, 210 + i * 111, 119, 50, SUGAR[i]!) : missing(pen, 210 + i * 111, 119, 50, SUGAR[i]!, hints[i]!)));
};

// Its head, its scarf and its chest, with the same three places as the child that stands below the paper.
function child(pen: Pen, x: number, found: boolean[]): void {
  const DOUGH = '#a9622c', EDGE = '#f7e6d2';
  pen.lineCap = pen.lineJoin = 'round';
  pen.beginPath();
  pen.roundRect(x - 37, 96, 74, 118, 32);
  pen.fillStyle = DOUGH;
  pen.fill();
  disc(pen, x, 66, 43, DOUGH);
  pen.strokeStyle = EDGE;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(x, 66, 36, 0, Math.PI * 2);
  pen.stroke();
  for (const m of [-1, 1]) disc(pen, x + m * 14, 61, 5.5, '#2a1408');
  pen.strokeStyle = '#2a1408';
  pen.beginPath();
  if (found.every(Boolean)) pen.arc(x, 72, 11, Math.PI * 0.15, Math.PI * 0.85);
  else pen.arc(x, 88, 11, Math.PI * 1.15, Math.PI * 1.85);
  pen.stroke();
  pen.strokeStyle = CHILDS;
  pen.lineWidth = 17;
  pen.beginPath();
  pen.moveTo(x - 29, 107);
  pen.quadraticCurveTo(x, 118, x + 29, 107);
  pen.stroke();
  found.forEach((it, i) => {
    disc(pen, x, 136 + i * 28, 12.5, it ? '#5d2a10' : EDGE);
    disc(pen, x, 136 + i * 28, it ? 10.5 : 8, it ? SUGAR[i]! : '#2a1408');
  });
}

/** The mouse in its shell on the golden garland, with an empty place in front of it, in the shape of the star. */
export function company(pen: Pen): void {
  pen.lineCap = pen.lineJoin = 'round';
  for (const [colour, wide] of [['#c98a2b', 22], ['#ffc65c', 11]] as const) {
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(52, 128);
    pen.bezierCurveTo(170, 172, 300, 196, 462, 186);
    pen.stroke();
  }
  pen.save();
  pen.translate(236, 160);
  pen.rotate(0.13);
  star(pen, 52, -72, 60); // the one that is missing
  // The mouse.
  const grey = '#a3938a', pink = '#e59a92';
  for (const [x, y, r, colour] of [[-94, -90, 23, grey], [-94, -90, 14, pink], [-44, -96, 23, grey], [-44, -96, 14, pink], [-66, -24, 36, grey], [-66, -58, 37, grey], [-55, -64, 5.5, '#2a1408'], [-32, -62, 5.5, '#2a1408'], [-34, -47, 7, pink]] as const) disc(pen, x, y, r, colour);
  // The shell.
  pen.fillStyle = '#a8713c';
  pen.beginPath();
  pen.moveTo(-122, -22);
  pen.bezierCurveTo(-112, 42, 100, 42, 116, -22);
  pen.closePath();
  pen.fill();
  pen.strokeStyle = '#dba868';
  pen.lineWidth = 9;
  pen.beginPath();
  pen.moveTo(-122, -22);
  pen.lineTo(116, -22);
  pen.stroke();
  pen.strokeStyle = '#6d431f';
  pen.lineWidth = 5;
  for (const x of [-66, -8, 52]) {
    pen.beginPath();
    pen.moveTo(x, -8);
    pen.quadraticCurveTo(x + 12, 4, x + 2, 16);
    pen.stroke();
  }
  pen.restore();
}

/** A cold house with a heap of snow on its chimney. Beside it the star goes up and down over the cushion. */
export function blocked(pen: Pen): void {
  const WOOD = '#8a5a36', SNOW = '#8fb2d2';
  pen.lineCap = pen.lineJoin = 'round';
  const line = (points: [number, number][], colour: string, wide: number, fill?: string) => {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    if (fill) {
      pen.closePath();
      pen.fillStyle = fill;
      pen.fill();
    }
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    pen.stroke();
  };
  // The house: its chimney, its gable, the roof.
  line([[396, 130], [396, 66], [436, 66], [436, 150]], WOOD, 6, '#b9733c');
  line([[296, 220], [296, 142], [366, 88], [436, 142], [436, 220]], WOOD, 6, '#b9733c');
  line([[278, 154], [366, 86], [454, 154]], WOOD, 14);
  // The heap on the chimney, much too large for it.
  pen.fillStyle = SNOW;
  pen.beginPath();
  pen.moveTo(370, 66);
  pen.bezierCurveTo(356, 26, 388, 14, 416, 14);
  pen.bezierCurveTo(446, 14, 476, 28, 462, 66);
  pen.bezierCurveTo(454, 90, 442, 64, 432, 76);
  pen.bezierCurveTo(422, 88, 412, 64, 402, 76);
  pen.bezierCurveTo(390, 88, 376, 84, 370, 66);
  pen.fill();
  // Somebody looks out of the dark window, and is not glad.
  line([[330, 212], [330, 150], [402, 150], [402, 212]], '#5d3a20', 6, '#24365c');
  disc(pen, 366, 184, 24, '#c98545');
  for (const m of [-1, 1]) disc(pen, 366 + m * 9, 180, 3.6, '#2a1408');
  pen.strokeStyle = '#2a1408';
  pen.lineWidth = 4;
  pen.beginPath();
  pen.arc(366, 199, 7, Math.PI * 1.15, Math.PI * 1.85);
  pen.stroke();
  // The cushion, and the star with its hat that should jump on it.
  line([[84, 204], [92, 222], [228, 222], [236, 204]], WOOD, 6, '#b9733c');
  pen.fillStyle = SNOW;
  pen.beginPath();
  pen.roundRect(64, 176, 192, 32, 16);
  pen.fill();
  corners(pen, 160, 98, 60);
  pen.fillStyle = '#ffc65c';
  pen.fill();
  pen.strokeStyle = '#c98a2b';
  pen.lineWidth = 7;
  pen.stroke();
  line([[134, 58], [164, 14], [186, 58]], '#c23b32', 6, '#c23b32');
  line([[132, 60], [188, 60]], '#ffffff', 14);
  for (const m of [-1, 1]) disc(pen, 160 + m * 13, 96, 5, '#2a1408');
  for (const m of [-1, 1]) {
    const x = 160 + m * 92;
    line([[x, 52], [x, 146]], INK, 11);
    for (const [y, way] of [[50, 1], [148, -1]] as const) line([[x - 17, y + way * 19], [x, y], [x + 17, y + way * 19]], INK, 11);
  }
}

// An empty place in the shape of the star.
function star(pen: Pen, x: number, y: number, size: number): void {
  pen.strokeStyle = INK;
  pen.lineWidth = 8;
  pen.setLineDash([13, 14]);
  corners(pen, x, y, size);
  pen.stroke();
  pen.setLineDash([]);
}

function corners(pen: Pen, x: number, y: number, size: number): void {
  pen.beginPath();
  for (let i = 0; i <= 10; i++) {
    const turn = (i / 10) * Math.PI * 2, far = i % 2 ? size * 0.55 : size;
    pen.lineTo(x + Math.sin(turn) * far, y - Math.cos(turn) * far);
  }
  pen.closePath();
}

function button(pen: Pen, x: number, y: number, r: number, colour: string): void {
  const dark = `#${new THREE.Color(colour).multiplyScalar(0.45).getHexString()}`;
  disc(pen, x, y, r, dark);
  disc(pen, x, y, r - 7, colour);
  pen.strokeStyle = dark;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(x, y, r * 0.62, 0, Math.PI * 2);
  pen.stroke();
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) disc(pen, x + dx * 11, y + dy * 11, 6.5, dark);
  pen.globalAlpha = 0.5;
  disc(pen, x - r * 0.42, y - r * 0.5, 9, '#fff');
  pen.globalAlpha = 1;
}

function missing(pen: Pen, x: number, y: number, r: number, colour: string, hint: Hint): void {
  pen.strokeStyle = colour;
  pen.lineWidth = 9;
  pen.lineCap = 'round';
  pen.setLineDash([15, 17]);
  pen.beginPath();
  pen.arc(x, y, r - 4, 0, Math.PI * 2);
  pen.stroke();
  pen.setLineDash([]);
  if (hint === 'snow') { // a heap of snow
    pen.fillStyle = '#8fb2d2';
    pen.beginPath();
    pen.moveTo(x - 36, y + 22);
    pen.bezierCurveTo(x - 30, y - 14, x - 10, y - 26, x + 2, y - 24);
    pen.bezierCurveTo(x + 18, y - 24, x + 32, y - 8, x + 36, y + 22);
    pen.closePath();
    pen.fill();
  }
  if (hint === 'dark') { // a pine cone
    pen.fillStyle = INK;
    for (let row = 0; row < 5; row++) {
      const n = [1, 2, 3, 2, 1][row]!;
      for (let k = 0; k < n; k++) {
        pen.beginPath();
        pen.ellipse(x + (k - (n - 1) / 2) * 18, y - 28 + row * 14, 10, 8, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  if (hint === 'high') { // the robin
    const egg = (dx: number, dy: number, wide: number, tall: number, turn: number, colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.ellipse(x + dx, y + dy, wide, tall, turn, 0, Math.PI * 2);
      pen.fill();
    };
    egg(33, 10, 17, 6, 0.35, INK);
    egg(2, 2, 29, 25, 0.3, INK);
    egg(-9, 11, 19, 17, 0.3, '#c23b32');
    egg(14, -2, 19, 10, 0.45, '#8a5a36');
    egg(-32, -7, 9, 4.5, 0.25, '#e0a03a');
    disc(pen, x - 13, y - 9, 4.5, '#fff');
  }
}

function disc(pen: Pen, x: number, y: number, r: number, colour: string): void {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
}
