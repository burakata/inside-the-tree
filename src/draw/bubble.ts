// The picture bubble over somebody's head. It asks without words: what is still missing is an empty ring.
import * as THREE from 'three';
import { SUGAR } from './folk.ts';
import { createNote, INK, paper } from './note.ts';
import { clamp, vec } from './shapes.ts';

export type Bubble = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, found: boolean[], open: boolean, time: number, dt: number): void };

type Pen = CanvasRenderingContext2D;
type Hint = 'open' | 'snow' | 'dark' | 'high';

/** `draw`: what is asked for, on empty paper, when so much of it is there. */
export function createBubble(draw: (pen: Pen, found: boolean[]) => void): Bubble {
  const { mesh, pen, drawn: changed } = createNote();
  let drawn = '', size = 0, hop = 0;

  return {
    mesh,
    show(p, eye, found, open, time, dt) {
      const now = found.join();
      if (now !== drawn) {
        if (drawn) hop = 1;
        drawn = now;
        paper(pen);
        draw(pen, found);
        changed();
      }
      hop *= Math.exp(-3 * dt);
      size += ((open ? 1 : 0) - size) * (1 - Math.exp(-7 * dt));
      mesh.visible = size > 0.02;
      // Further away it is drawn larger, so that it can be read from the other end of the bough.
      const wide = clamp(p.distanceTo(eye) * 0.19, 1.9, 5.2) * size * (1 + 0.25 * hop * Math.abs(Math.sin(time * 9)) + (found.every(Boolean) ? 0.06 * Math.sin(time * 6) : 0));
      mesh.position.copy(p).add(vec(0, Math.sin(time * 1.7) * 0.05, 0));
      mesh.scale.setScalar(Math.max(wide, 0.001));
    },
  };
}

/** The sugar buttons. `hints`: how each missing one is hidden, or who can get it, shown as a small drawing in its empty ring. */
export const buttons = (hints: Hint[]) => (pen: Pen, found: boolean[]): void =>
  found.forEach((it, i) => (it ? button(pen, 110 + i * 146, 119, 58, SUGAR[i]!) : missing(pen, 110 + i * 146, 119, 58, hints[i]!)));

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
  // The star that is missing.
  pen.strokeStyle = INK;
  pen.lineWidth = 8;
  pen.setLineDash([13, 14]);
  pen.beginPath();
  for (let i = 0; i <= 10; i++) {
    const turn = (i / 10) * Math.PI * 2, far = i % 2 ? 33 : 60;
    pen.lineTo(52 + Math.sin(turn) * far, -72 - Math.cos(turn) * far);
  }
  pen.closePath();
  pen.stroke();
  pen.setLineDash([]);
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

function missing(pen: Pen, x: number, y: number, r: number, hint: Hint): void {
  pen.strokeStyle = INK;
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
