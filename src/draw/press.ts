// Pictures of keys that go down and up. The star's stands among its neighbours, so that it is found by where it is, also by those who do not read.
// The robin's are red, like its breast, and carry signs instead of letters. For whoever holds a controller they are its stick and its round buttons, on
// a controller that has neither the letters nor the shape of any brand.
import * as THREE from 'three';
import { createNote, HIGH, INK, paper, type Note } from './note.ts';
import { clamp } from './shapes.ts';

export type Press = { mesh: THREE.Mesh; show(p: THREE.Vector3, eye: THREE.Vector3, shown: boolean, pad: boolean, time: number, dt: number): void }; // pad: for a controller

type Look = [top: string, side: string, ink: string];
const QUIET: Look = ['#e4d8c4', '#bcaa8f', INK], BRIGHT: Look = ['#ffc65c', '#bd7624', '#4a2a10'], RED: Look = ['#c73a1c', '#7a2110', '#fbeedd'];
const SIDE = 92, GAP = 98, DEEP = 11; // a key, from one to the next, and how far it goes down
const MIDDLE = 256, UPPER = 70, LOWER = 168; // of the paper, and of its two rows of keys
const WOOD = '#8a6a4c', SHADE = '#5d4430'; // the controller
const STICK = 158, BUTTONS = 354, ACROSS = 106; // where its stick is, the middle between its round buttons, and how low both are
const SIDES = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const; // to the right, up, to the left and down: one quarter turn after the other
const EVERY = 1.1, DOWN = 0.4; // seconds from one press to the next, and that a key stays down

/** In front of everything: a cane before it would hide the one thing that helps. */
export function always({ mesh }: Note): void {
  (mesh.material as THREE.Material).depthFunc = THREE.AlwaysDepth;
}

/** Which picture to show: 0 with every key up, then one after the other goes down. */
export const pressed = (time: number, keys: number) => (time % EVERY < DOWN ? 1 + (Math.floor(time / EVERY) % keys) : 0);

// What the star's player can be asked to do: use the one button, or lean to both sides. `keys`: how many of them go down in turn.
const ASKS = {
  act: { keys: 1, bright: ['E'], pad: (pen: CanvasRenderingContext2D, down: number) => controller(pen, BRIGHT, 2, down) }, // on a controller the round one on the left
  lean: { keys: 2, bright: ['A', 'D'], pad: (pen: CanvasRenderingContext2D, down: number) => controller(pen, BRIGHT, 'stick', [0, 3, 1][down]!) },
};

/** What the star's player can press, above the star. */
export function createPress(asks: keyof typeof ASKS = 'act'): Press {
  const { keys, bright, pad: onPad } = ASKS[asks], count = keys + 1, note = createNote(2 * count), { mesh, pen, picture, drawn } = note;
  always(note);
  const row = (letters: string[], x: number, y: number, down: number) => letters.forEach((letter, k) => {
    const lit = bright.indexOf(letter);
    key(pen, x + k * GAP, y, lit >= 0 && down === lit + 1 ? DEEP : 0, lit >= 0 ? BRIGHT : QUIET, letter);
  });
  for (let down = 0; down < count; down++) {
    pen.setTransform(1, 0, 0, 1, 0, down * HIGH);
    paper(pen);
    row(['A', 'S', 'D'], 172, LOWER, down);
    row(['W', 'E'], 172 + GAP - 28, UPPER, down);
    pen.setTransform(1, 0, 0, 1, 0, (down + count) * HIGH);
    paper(pen);
    onPad(pen, down);
  }
  drawn();
  let size = 0;

  return {
    mesh,
    show(p, eye, shown, pad, time, dt) {
      size += ((shown ? 1 : 0) - size) * (1 - Math.exp(-8 * dt));
      mesh.visible = size > 0.02;
      picture.value = (pad ? count : 0) + pressed(time, keys);
      mesh.position.copy(p);
      mesh.scale.setScalar(clamp(p.distanceTo(eye) * 0.26, 1.6, 3) * Math.max(size, 0.001));
    },
  };
}

/** The robin's keys, on empty paper, and what is the same on a controller. `down`: which of them is pressed, from 1 on, or 0. */
export const ROBINS = {
  arrows: { keys: 4, draw(pen: CanvasRenderingContext2D, down: number): void {
    [[GAP, LOWER, 0], [0, UPPER, -1], [-GAP, LOWER, 2], [0, LOWER, 1]].forEach(([x, y, turn], k) =>
      key(pen, MIDDLE + x!, y!, down === k + 1 ? DEEP : 0, RED, () => arrow(pen, (turn! * Math.PI) / 2)));
  } },
  stick: { keys: 4, draw: (pen: CanvasRenderingContext2D, down: number): void => controller(pen, RED, 'stick', down) }, // tilted to one side after the other
  round: { keys: 1, draw: (pen: CanvasRenderingContext2D, down: number): void => controller(pen, RED, 3, down) }, // the lowest. Any of the four will do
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

// A controller. What is to be used has its colour: the stick, or one of the round buttons, by its place in SIDES. down: as in ROBINS, for the stick the side it is tilted to.
function controller(pen: CanvasRenderingContext2D, look: Look, bright: 'stick' | number, down: number): void {
  const disc = (x: number, y: number, r: number, colour: string) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  };
  for (const [low, colour] of [[8, SHADE], [0, WOOD]] as const) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(MIDDLE, 24 + low);
    for (const side of [1, -1]) {
      const x = (far: number) => MIDDLE + side * far, curve = (...p: number[]) => pen.bezierCurveTo(x(p[0]!), p[1]! + low, x(p[2]!), p[3]! + low, x(p[4]!), p[5]! + low);
      pen.moveTo(MIDDLE, 24 + low);
      curve(60, 24, 90, 18, 128, 24);
      curve(182, 32, 204, 92, 212, 146);
      curve(218, 198, 178, 218, 148, 194);
      curve(122, 176, 60, 180, 0, 180);
    }
    pen.fill();
  }

  const uses = bright === 'stick', [x, y] = uses ? SIDES[down - 1] ?? [0, 0] : [0, 0], [top, side] = uses ? look : QUIET;
  if (uses) SIDES.forEach(([right, low], k) => {
    pen.save();
    pen.translate(STICK + right * 64, ACROSS + low * 64);
    pen.rotate((-k * Math.PI) / 2);
    pen.fillStyle = down === k + 1 ? BRIGHT[0] : QUIET[1];
    pen.beginPath();
    line(pen, [[-6, -14], [11, 0], [-6, 14]]);
    pen.fill();
    pen.restore();
  });
  disc(STICK, ACROSS, 48, SHADE);
  disc(STICK + x * 13, ACROSS + y * 13, 37, side);
  disc(STICK + x * 16, ACROSS + y * 16 - 6, 37, top);
  disc(STICK + x * 16, ACROSS + y * 16 - 6, 25, side);
  disc(STICK + x * 16, ACROSS + y * 16 - 4, 24, top);
  SIDES.forEach(([right, low], k) => {
    const it = k === bright, at = [BUTTONS + right * 45, ACROSS + low * 45] as const;
    disc(...at, 31, SHADE);
    disc(at[0], at[1] + 3, 27, it ? look[1] : QUIET[1]);
    disc(at[0], at[1] + (it && down ? 2 : -5), 27, it ? look[0] : QUIET[0]);
  });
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
