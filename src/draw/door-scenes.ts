// Who lives behind the little doors: five tiny scenes, each no larger than the star. A door is 1.3 wide and 1.6 high, its sill at FLOOR,
// and whoever looks in stands on the side where z is more. Everybody moves a little all the time, and nobody ever finishes.
import * as THREE from 'three';
import { part } from './felt.ts';
import type { Pose } from './puppets.ts';
import { join, smoothstep, vec } from './shapes.ts';

export const FLOOR = 0.28;
type Three = [x: number, y: number, z: number];
export type Scene = {
  paper: string; floor: string; // of the walls and the floor
  parts: THREE.BufferGeometry[];
  move(pose: Pose, time: number, since: number): void; // since: seconds since the door was opened
};

const INK = '#1d0f08', FACE = '#e2ab74', CREAM = '#f6ead6', RED = '#c8322a', GREEN = '#2f8a57', GOLD = '#f0b23c', BLUE = '#3d6cb4';

const ball = (colour: string, [w, h, d]: Three, [x, y, z]: Three, gloss = 0, glow = 0) => part(new THREE.SphereGeometry(1, 18, 13).scale(w, h, d).translate(x, y, z), colour, gloss, glow);
const block = (colour: string, [w, h, d]: Three, [x, y, z]: Three, gloss = 0) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, gloss);
const disc = (colour: string, r: number, high: number, [x, y, z]: Three, gloss = 0, top = r) => part(new THREE.CylinderGeometry(top, r, high, 26).translate(x, y, z), colour, gloss);
const hoop = (colour: string, r: number, thick: number, gloss = 0) => part(new THREE.TorusGeometry(r, thick, 8, 24), colour, gloss);
function stick(colour: string, a: Three, b: Three, r: number, gloss = 0): THREE.BufferGeometry {
  const from = vec(...a), to = vec(...b), way = to.clone().sub(from), g = new THREE.CapsuleGeometry(r, way.length(), 4, 9);
  const middle = from.add(to).multiplyScalar(0.5);
  return part(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), way.normalize())).translate(middle.x, middle.y, middle.z), colour, gloss);
}
const curve = (colour: string, points: Three[], r: number, gloss = 0) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => vec(...p))), 24, r, 8), colour, gloss);

// Two dots and a small mouth, on a head of radius r whose middle is at 0, 0, 0 and which looks along z.
function face(r: number, { asleep = false, mouth = true } = {}): THREE.BufferGeometry[] {
  const eyes = [-1, 1].map((side) => (asleep
    ? part(new THREE.TorusGeometry(r * 0.17, r * 0.045, 6, 12, Math.PI).rotateZ(Math.PI).translate(side * r * 0.4, r * 0.12, r * 0.94), INK)
    : ball(INK, [r * 0.13, r * 0.18, r * 0.09], [side * r * 0.4, r * 0.16, r * 0.92], 1)));
  const smile = part(new THREE.TorusGeometry(r * 0.24, r * 0.05, 6, 14, Math.PI * 0.8).rotateZ(Math.PI * 1.1).translate(0, -r * 0.12, r * 0.98), INK);
  const cheeks = [-1, 1].map((side) => ball('#e0785c', [r * 0.16, r * 0.11, r * 0.05], [side * r * 0.62, -r * 0.14, r * 0.77]));
  return [...eyes, ...cheeks, ...(mouth ? [smile] : [])];
}
const feelers = (colour: string, r: number, long = 1) => [-1, 1].flatMap((side) => [
  curve(colour, [[side * r * 0.35, r * 0.8, 0], [side * r * 0.6, r * (0.8 + 0.7 * long), r * 0.1], [side * r * 1.0, r * (0.8 + 0.95 * long), r * 0.35]], r * 0.055),
  ball(colour, [r * 0.12, r * 0.12, r * 0.12], [side * r * 1.0, r * (0.8 + 0.95 * long), r * 0.35], 0.4),
]);

const swing = (time: number, pace: number, much: number) => Math.sin(time * pace) * much;
const between = (t: number, from: number, to: number) => smoothstep(t, from, from + 0.18) * (1 - smoothstep(t, to - 0.18, to)); // 1 from one moment to the other

/* ----- three beetles playing cards round a cotton reel ----- */

function beetles(): Scene {
  const SHELLS = ['#1f8a5b', '#3a62b8', '#8a3f8f'], SEATS: { at: Three; turn: number }[] = [{ at: [-0.47, FLOOR, 0.2], turn: 1.0 }, { at: [0.0, FLOOR + 0.12, -0.34], turn: 0 }, { at: [0.47, FLOOR, 0.2], turn: -1.0 }];
  const TABLE = FLOOR + 0.36, HEAD = 0.52, R = 0.135;
  const card = (x: number, lean: number, pip: string) => join([
    part(new THREE.BoxGeometry(0.115, 0.165, 0.008), CREAM), part(new THREE.CircleGeometry(0.028, 4).scale(1, 1.3, 1).translate(0, 0, 0.006), pip), part(new THREE.PlaneGeometry(0.085, 0.13).translate(0, 0, -0.006), pip),
  ]).translate(0, 0.09, 0).rotateZ(lean).translate(x, 0, 0);
  const parts = SEATS.flatMap((_, i) => {
    const shell = SHELLS[i]!, half = (side: number) => part(new THREE.SphereGeometry(1, 20, 14, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).scale(0.2, 0.27, 0.17).translate(side * 0.008, 0.27, -0.055), shell, 0.8);
    const body = join([
      ball('#3a2417', [0.165, 0.235, 0.14], [0, 0.26, 0], 0.25), half(1), half(-1),
      ...[-1, 1].flatMap((side) => [stick('#3a2417', [side * 0.09, 0.1, 0.03], [side * 0.11, 0.01, 0.08], 0.022), ball('#3a2417', [0.045, 0.028, 0.07], [side * 0.11, 0.02, 0.1])]),
      ...[[-0.12, 0.36], [0.12, 0.36], [-0.14, 0.2], [0.14, 0.2]].map(([x, y]) => ball(GOLD, [0.028, 0.028, 0.02], [x! * 1.15, y!, -0.17], 0.5)),
      part(new THREE.TorusGeometry(0.1, 0.03, 8, 20).rotateX(Math.PI / 2).translate(0, 0.45, 0), [RED, GOLD, GREEN][i]!), // a neckerchief
    ]);
    const head = join([ball(FACE, [R, R * 0.95, R * 0.95], [0, 0, 0]), part(new THREE.SphereGeometry(R * 1.06, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.35), shell, 0.8), ...face(R), ...feelers(shell, R)]);
    const hand = join([
      ...[-1, 1].map((side) => stick('#3a2417', [side * 0.15, 0, -0.16], [side * 0.05, 0, 0], 0.02)),
      ...[-1, 0, 1].map((k) => card(k * 0.045, -k * 0.32, k ? RED : '#22314f').translate(0, 0, 0.012 * k)).map((g) => g.rotateX(-0.25)),
    ]);
    return [body, head, hand];
  });
  const table = join([
    disc('#b57f49', 0.34, 0.05, [0, TABLE - 0.025, 0.2]), disc('#b57f49', 0.3, 0.05, [0, FLOOR + 0.03, 0.2]), disc(RED, 0.2, 0.27, [0, FLOOR + 0.18, 0.2]),
    ...Array.from({ length: 7 }, (_, i) => part(new THREE.TorusGeometry(0.2, 0.018, 6, 26).rotateX(Math.PI / 2).translate(0, FLOOR + 0.07 + i * 0.037, 0.2), i % 2 ? '#a92620' : '#d9483e')),
    ...[0, 1, 2].map((i) => part(new THREE.BoxGeometry(0.115, 0.012, 0.165).rotateY(i * 0.7 - 0.5).translate(-0.05 + i * 0.03, TABLE + 0.008 + i * 0.012, 0.2), CREAM)),
    disc('#a9763f', 0.17, 0.12, [0, FLOOR + 0.06, -0.34]), // what the middle one sits on
    ...[[0.2, 0.32], [0.24, 0.1], [-0.22, 0.05]].map(([x, z]) => ball(GOLD, [0.03, 0.022, 0.03], [x!, TABLE + 0.015, z!], 0.6)), // crumbs to win
  ]);
  const played = join([part(new THREE.BoxGeometry(0.115, 0.01, 0.165), CREAM), part(new THREE.CircleGeometry(0.028, 4).rotateX(-Math.PI / 2).translate(0, 0.008, 0), RED)]);
  return {
    paper: '#8f4a34', floor: '#8a5a34',
    parts: [...parts, table, played],
    move(pose, time) {
      const TURN = 2.4, turn = Math.floor(time / TURN) % 3, t = (time % TURN) / TURN, slap = between(t, 0.12, 0.62), lands = smoothstep(t, 0.2, 0.34);
      SEATS.forEach(({ at: [x, y, z], turn: way }, i) => {
        const plays = i === turn, watch = plays ? 0 : [0, 0.55, -0.55][(turn - i + 3) % 3]! * (0.4 + 0.6 * smoothstep(t, 0, 0.2)), hop = plays ? 0.05 * slap : 0.012 * Math.abs(Math.sin(time * 2 + i * 2));
        const cheats = i === 2 && turn === 0 ? between(t, 0.55, 0.98) : 0; // the one on the right has a look at what its neighbour holds
        const s = Math.sin(way), c = Math.cos(way);
        pose(i * 3, [x - cheats * 0.06, y + hop, z - cheats * 0.02], [plays ? 0.16 * slap : 0, way, cheats * 0.16]);
        pose(i * 3 + 1, [x + s * 0.02 - cheats * 0.16, y + HEAD + hop - cheats * 0.02, z + c * 0.02], [plays ? 0.2 * slap : -0.05 + 0.05 * Math.sin(time * 1.3 + i), way * 0.72 + watch * 0.8 - cheats * 0.3, cheats * 0.3 + swing(time + i, 1.7, 0.05)], 1);
        const reach = 0.2 + (plays ? 0.06 * slap : 0);
        pose(i * 3 + 2, [x + s * reach, y + 0.3 + hop + (plays ? 0.06 * between(t, 0, 0.2) - 0.04 * slap : 0), z + c * reach], [0, way * 0.55, swing(time * 1.1 + i * 2, 1.4, 0.05)], 0.95);
      });
      const [x, , z] = SEATS[turn]!.at, from: Three = [x * 0.55, TABLE + 0.2, z + (0.2 - z) * 0.45], arc = Math.sin(lands * Math.PI) * 0.12;
      pose(9, [0, 0, 0]);
      pose(10, [from[0] * (1 - lands) + 0.03, from[1] * (1 - lands) + (TABLE + 0.05) * lands + arc, from[2] * (1 - lands) + 0.21 * lands], [0, turn * 0.9 + lands * 2.2, 0], smoothstep(t, 0.08, 0.16));
    },
  };
}

/* ----- a snail that wraps a present ----- */

function snail(): Scene {
  const SKIN = '#e0b184', BOX: Three = [0.36, FLOOR + 0.36, 0.22], SIDE = 0.3, TOP = BOX[1] + SIDE / 2;
  const coil: THREE.BufferGeometry[] = Array.from({ length: 34 }, (_, i) => {
    const k = i / 33, turn = k * Math.PI * 4.6 + 0.5, r = 0.265 * (1 - k * 0.9), thick = 0.115 * (1 - k * 0.72);
    return ball(new THREE.Color('#d9716a').lerp(new THREE.Color('#ffd9a0'), k).getStyle(), [thick, thick, thick * 1.15], [Math.cos(turn) * r, Math.sin(turn) * r, 0.05 * k], 0.45);
  });
  const body = join([
    ...coil.map((g) => g.translate(-0.27, FLOOR + 0.44, 0.02)),
    curve(SKIN, [[-0.66, FLOOR + 0.03, 0.05], [-0.4, FLOOR + 0.08, 0.05], [-0.1, FLOOR + 0.09, 0.06], [0.02, FLOOR + 0.2, 0.08]], 0.085),
    ball(SKIN, [0.42, 0.06, 0.13], [-0.27, FLOOR + 0.05, 0.05]), ball(SKIN, [0.1, 0.1, 0.1], [0.03, FLOOR + 0.2, 0.09]), // where its neck grows out of it
  ]);
  const R = 0.135, neck = curve(SKIN, [[0, -0.36, -0.02], [0.03, -0.2, 0], [0, 0, 0]], 0.088);
  const head = join([neck, ball(SKIN, [0.088, 0.088, 0.088], [0, -0.36, -0.02]), ball(SKIN, [R, R, R], [0, 0, 0]), ...face(R).map((g) => g.rotateY(0.45)), ...[-1, 1].flatMap((side) => [
    curve(SKIN, [[side * 0.05, 0.1, 0], [side * 0.075, 0.2, 0], [side * 0.1, 0.27, 0.03]], 0.02), ball(CREAM, [0.036, 0.036, 0.036], [side * 0.1, 0.29, 0.03], 0.3), ball(INK, [0.019, 0.022, 0.012], [side * 0.1 + 0.008, 0.292, 0.063], 1),
  ]), curve(RED, [[-0.09, -0.16, 0.07], [0, -0.19, 0.11], [0.1, -0.16, 0.06], [0.03, -0.17, -0.09], [-0.09, -0.16, -0.02], [-0.09, -0.16, 0.07]], 0.036)]);
  const box = join([
    block(GREEN, [SIDE, SIDE, SIDE], [0, 0, 0], 0.15), block(CREAM, [SIDE * 1.02, SIDE * 1.02, 0.05], [0, 0, 0], 0.3), block(CREAM, [0.05, SIDE * 1.02, SIDE * 1.02], [0, 0, 0], 0.3),
    ...[[-0.09, 0.08], [0.09, -0.07], [-0.09, -0.08], [0.09, 0.09]].map(([x, y]) => ball(GOLD, [0.022, 0.022, 0.01], [x!, y!, SIDE / 2], 0.6)),
  ]);
  const loop = (side: number) => join([hoop(CREAM, 0.075, 0.024, 0.3).scale(1.25, 0.8, 1.5).translate(side * 0.095, 0.03, 0).rotateZ(side * 0.35)]);
  const pull = part(new THREE.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0), CREAM, 0.3); // from the bow to its mouth
  const rest = join([
    disc('#9a6a3e', 0.27, 0.05, [BOX[0], FLOOR + 0.185, BOX[2]]), disc('#7d532f', 0.07, 0.17, [BOX[0], FLOOR + 0.09, BOX[2]]), // a little table
    block(RED, [0.27, 0.2, 0.24], [0.42, FLOOR + 0.1, -0.33]), block(GOLD, [0.275, 0.205, 0.04], [0.42, FLOOR + 0.1, -0.33], 0.4), // what is done already
    block(BLUE, [0.2, 0.17, 0.2], [0.4, FLOOR + 0.285, -0.35]), block(CREAM, [0.04, 0.175, 0.205], [0.4, FLOOR + 0.285, -0.35], 0.3), ball(CREAM, [0.06, 0.035, 0.05], [0.4, FLOOR + 0.39, -0.35], 0.3),
    disc(GOLD, 0.06, 0.1, [-0.02, FLOOR + 0.05, 0.42], 0.5), // a reel of ribbon
  ]);
  return {
    paper: '#4d6b4a', floor: '#96683f',
    parts: [body, head, box, loop(-1), loop(1), pull, rest],
    move(pose, time) {
      const LASTS = 6, t = (time % LASTS) / LASTS, tugs = between(t, 0.14, 0.5) * (0.75 + 0.25 * Math.sin(time * 9)), bow = smoothstep(t, 0.16, 0.5), done = between(t, 0.54, 0.84), goes = smoothstep(t, 0.86, 0.93), comes = smoothstep(t, 0.0, 0.08);
      const x = 0.06 - 0.13 * tugs + 0.05 * done, y = FLOOR + 0.6 + 0.08 * tugs + 0.03 * done * Math.abs(Math.sin(time * 7)), size = comes * (1 - goes);
      pose(0, [0, 0, 0], [0, 0, 0.02 * tugs]);
      pose(1, [x, y, 0.13], [-0.1 * tugs + 0.12 * done * Math.sin(time * 7), 0.12 - 0.1 * done, 0.22 * tugs - 0.1 * done]);
      const jump = 0.08 * done * Math.abs(Math.sin(time * 7)) * 0.4;
      pose(2, [BOX[0], BOX[1] - SIDE / 2 * (1 - size) + jump, BOX[2]], [0, -0.35, 0.03 * tugs * Math.sin(time * 18)], size);
      for (const i of [0, 1]) pose(3 + i, [BOX[0], TOP + 0.01 + jump, BOX[2]], [0, -0.35, 0], size * (0.25 + 0.95 * bow + 0.08 * Math.sin(time * 12) * between(t, 0.48, 0.62)));
      // The ribbon runs from the knot to its mouth, and is let go when the bow is tied.
      const dx = x + 0.1 - BOX[0], dy = y - 0.04 - TOP, long = Math.hypot(dx, dy), holds = between(t, 0.1, 0.54);
      pose(5, [BOX[0], TOP + 0.01, BOX[2] + 0.02], [0, 0, -Math.atan2(dx, dy)], [holds, Math.max(long * holds, 0.0001), holds || 0.0001]);
      pose(6, [0, 0, 0]);
    },
  };
}

/* ----- ants that sing carols under a lantern ----- */

function ants(): Scene {
  const SKIN = '#a4552e', DARK = '#7a3b1e', CAPS = [RED, GREEN, GOLD, BLUE], R = 0.125;
  const CHOIR: { at: Three; size: number; turn: number }[] = [{ at: [-0.36, FLOOR, 0.42], size: 0.95, turn: 0.35 }, { at: [-0.12, FLOOR + 0.17, -0.12], size: 1.12, turn: 0.12 }, { at: [0.13, FLOOR, 0.46], size: 0.78, turn: -0.12 }, { at: [0.42, FLOOR + 0.05, 0.12], size: 1.02, turn: -0.35 }];
  const singers = CHOIR.flatMap((_, i) => {
    const cap = CAPS[i]!, body = join([
      ball(DARK, [0.13, 0.15, 0.15], [0, 0.17, -0.1], 0.35), ball(SKIN, [0.1, 0.13, 0.09], [0, 0.29, 0.0], 0.2),
      ...[-1, 1].flatMap((side) => [
        stick(DARK, [side * 0.05, 0.17, 0.02], [side * 0.08, 0.01, 0.05], 0.018), ball(DARK, [0.035, 0.02, 0.055], [side * 0.08, 0.015, 0.075]),
        stick(DARK, [side * 0.09, 0.33, 0.02], [side * 0.12, 0.25, 0.1], 0.016), stick(DARK, [side * 0.12, 0.25, 0.1], [side * 0.055, 0.29, 0.17], 0.016),
      ]),
      ...[-1, 1].map((side) => part(new THREE.BoxGeometry(0.1, 0.13, 0.008).translate(side * 0.05, 0, 0).rotateY(-side * 0.35).rotateX(-0.45).translate(0, 0.31, 0.175), CREAM)), // the song book
      part(new THREE.TorusGeometry(0.075, 0.034, 8, 20).rotateX(Math.PI / 2).translate(0, 0.42, 0.01), cap), stick(cap, [0.05, 0.4, 0.08], [0.075, 0.24, 0.1], 0.026),
    ]);
    const head = join([
      ball(SKIN, [R, R * 1.02, R * 0.95], [0, 0, 0]), ...face(R, { mouth: false }),
      part(new THREE.SphereGeometry(R * 1.08, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(-0.3).translate(0, 0.012, -0.01), cap), part(new THREE.TorusGeometry(R * 1.02, 0.02, 7, 24).rotateX(Math.PI / 2 - 0.3).translate(0, 0.032, 0.0), CREAM), ball(CREAM, [0.04, 0.04, 0.04], [0, 0.155, -0.045]),
      ...feelers(DARK, R, 0.55),
    ]);
    return [body, head, ball(INK, [0.036, 0.042, 0.02], [0, 0, 0])];
  });
  const note = (two: boolean) => join([
    ball(GOLD, [0.036, 0.027, 0.02], [0, 0, 0], 0.5, 0.25), part(new THREE.BoxGeometry(0.013, 0.14, 0.013).translate(0.03, 0.07, 0), GOLD, 0.5, 0.25),
    ...(two ? [ball(GOLD, [0.036, 0.027, 0.02], [0.1, 0.015, 0], 0.5, 0.25), part(new THREE.BoxGeometry(0.013, 0.14, 0.013).translate(0.13, 0.085, 0), GOLD, 0.5, 0.25), part(new THREE.BoxGeometry(0.113, 0.03, 0.013).rotateZ(0.15).translate(0.08, 0.145, 0), GOLD, 0.5, 0.25)]
      : [part(new THREE.BoxGeometry(0.05, 0.026, 0.012).rotateZ(-0.7).translate(0.05, 0.125, 0), GOLD, 0.5, 0.25)]),
  ]);
  const rest = join([
    disc('#e9eef5', 0.22, 0.17, [-0.12, FLOOR + 0.085, -0.12]), disc('#e9eef5', 0.16, 0.05, [0.42, FLOOR + 0.025, 0.12]), // small heaps of snow they stand on
    stick('#3a3f46', [0.27, FLOOR, -0.35], [0.27, FLOOR + 1.12, -0.35], 0.022, 0.4), part(new THREE.CylinderGeometry(0.075, 0.055, 0.15, 6).translate(0.27, FLOOR + 1.17, -0.35), '#ffd58a', 0, 0.5), part(new THREE.ConeGeometry(0.11, 0.09, 6).translate(0.27, FLOOR + 1.29, -0.35), '#3a3f46', 0.4),
    ...[[-0.5, 1.2, -0.45], [-0.3, 1.38, -0.6], [0.05, 1.3, -0.68], [0.5, 1.42, -0.5], [-0.62, 0.95, -0.35], [0.58, 1.1, -0.42]].map(([x, y, z]) => ball('#ffffff', [0.018, 0.018, 0.018], [x!, y!, z!], 0, 0.35)), // stars painted on the wall
  ]);
  return {
    paper: '#2a3d63', floor: '#dfe6f0',
    parts: [...singers, note(true), note(false), note(true), rest],
    move(pose, time) {
      CHOIR.forEach(({ at: [x, y, z], size, turn }, i) => {
        const sway = swing(time + i * 0.05, 3, 0.07), opens = 0.35 + 0.9 * Math.abs(Math.sin(time * 3 + (i % 2) * 0.5)) * (i === 2 ? 1.25 : 1), nod = -0.12 - 0.08 * opens, high = 0.53 * size, r = R * size;
        pose(i * 3, [x, y, z], [0, turn, sway], size);
        const hx = x - Math.sin(sway) * high, hy = y + Math.cos(sway) * high;
        pose(i * 3 + 1, [hx, hy, z + 0.02], [nod, turn, sway * 1.4], size);
        pose(i * 3 + 2, [hx + Math.sin(turn) * r * 0.93, hy - r * (0.36 - nod), z + 0.02 + Math.cos(turn) * r * 0.93], [nod, turn, 0], [size, size * opens, size]);
      });
      for (const i of [0, 1, 2]) {
        const age = (time * 0.33 + i / 3) % 1, shown = smoothstep(age, 0, 0.12) * (1 - smoothstep(age, 0.72, 1));
        pose(12 + i, [[-0.4, 0.02, 0.3][i]! + 0.07 * Math.sin(age * 7 + i), FLOOR + 0.72 + age * 0.72, 0.35 + age * 0.35], [0, 0, 0.25 * Math.sin(age * 9 + i)], 1.15 * shown);
      }
      pose(15, [0, 0, 0]);
    },
  };
}

/* ----- a caterpillar asleep in a matchbox ----- */

function caterpillar(): Scene {
  const SKIN = '#93b84a', WIDE = 1.06, DEEP = 0.46, HIGH = 0.26, Z = 0.24, BED = FLOOR + 0.06, R = 0.15, HUMPS = 5;
  const QUILT = ['#c8322a', '#f0b23c', '#3d6cb4', '#e58f86', '#2f8a57'];
  const wall = (w: number, d: number, x: number, z: number) => block('#e7c896', [w, HIGH, d], [x, BED + HIGH / 2, z]);
  const box = join([
    wall(WIDE, 0.03, 0, Z + DEEP / 2), wall(WIDE, 0.03, 0, Z - DEEP / 2), wall(0.03, DEEP, -WIDE / 2, Z), wall(0.03, DEEP, WIDE / 2, Z), block('#e7c896', [WIDE, 0.03, DEEP], [0, BED + 0.015, Z]),
    block(BLUE, [WIDE * 0.94, HIGH * 0.72, 0.01], [0, BED + HIGH * 0.48, Z + DEEP / 2 + 0.018]), // its label: a flame on blue
    ...[-0.33, 0, 0.33].flatMap((x) => [ball(GOLD, [0.05, 0.072, 0.012], [x, BED + HIGH * 0.5, Z + DEEP / 2 + 0.024]), ball(RED, [0.024, 0.038, 0.012], [x, BED + HIGH * 0.44, Z + DEEP / 2 + 0.032])]),
    ball(CREAM, [0.21, 0.09, 0.17], [-0.34, BED + 0.24, Z]), // the pillow
    ball('#c8322a', [0.42, 0.1, 0.22], [0.14, BED + 0.2, Z]),
    ...[-0.42, -0.3, -0.13, -0.01, 0.16, 0.28].map((x, i) => join([ball(i % 4 < 2 ? RED : GOLD, [0.045, 0.032, 0.07], [x, FLOOR + 0.03, 0.66], 0.2), ball(CREAM, [0.032, 0.02, 0.03], [x, FLOOR + 0.055, 0.63])])), // so many slippers
    // Its candle in a thimble, and the moon in a round window.
    disc('#b9c0c8', 0.075, 0.11, [0.5, FLOOR + 0.055, -0.26], 0.7, 0.06), disc(CREAM, 0.03, 0.17, [0.5, FLOOR + 0.18, -0.26]),
    part(new THREE.CircleGeometry(0.2, 26).translate(-0.12, FLOOR + 1.04, -0.66), '#20365e'), part(new THREE.CircleGeometry(0.1, 22).translate(-0.07, FLOOR + 1.07, -0.65), '#fff1c4', 0, 0.45), part(new THREE.CircleGeometry(0.085, 22).translate(-0.02, FLOOR + 1.09, -0.645), '#20365e'),
    hoop('#8a5a34', 0.205, 0.026).translate(-0.12, FLOOR + 1.04, -0.65), stick('#8a5a34', [-0.12, FLOOR + 0.85, -0.65], [-0.12, FLOOR + 1.23, -0.65], 0.01), stick('#8a5a34', [-0.31, FLOOR + 1.04, -0.65], [0.07, FLOOR + 1.04, -0.65], 0.01),
  ]);
  const head = join([ball(SKIN, [R, R * 0.95, R], [0, 0, 0]), ...face(R, { asleep: true }),
    part(new THREE.SphereGeometry(R * 1.07, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.25).translate(0, 0.02, 0), RED), part(new THREE.TorusGeometry(R * 1.0, 0.024, 7, 24).rotateX(Math.PI / 2 - 0.25).translate(0, 0.058, 0.012), CREAM),
    curve(RED, [[0, 0.12, -0.03], [-0.07, 0.24, -0.02], [-0.18, 0.24, 0.02], [-0.235, 0.13, 0.05]], 0.05), ball(CREAM, [0.045, 0.045, 0.045], [-0.245, 0.09, 0.06])]);
  const humps = Array.from({ length: HUMPS }, (_, i) => join([ball(QUILT[i]!, [0.115, 0.17, 0.2], [0, 0, 0]), ...[[-0.03, 0.12, 0.12], [0.03, 0.02, 0.185], [0.0, 0.16, 0.0]].map(([x, y, z]) => ball(CREAM, [0.02, 0.02, 0.02], [x!, y!, z!]))]));
  const bubble = ball('#bfe0f2', [1, 1, 1], [0, 0, 0], 1), flame = ball('#ffb84a', [0.02, 0.045, 0.02], [0, 0.03, 0], 0, 1);
  return {
    paper: '#3f3a5e', floor: '#7d5a3a',
    parts: [box, head, ...humps, bubble, flame],
    move(pose, time) {
      const BREATH = 4.2, breath = (more: number) => 0.5 - 0.5 * Math.cos(((time / BREATH - more) % 1) * Math.PI * 2), chest = breath(0);
      pose(0, [0, 0, 0]);
      pose(1, [-0.33, BED + 0.4 + 0.012 * chest, Z + 0.05], [0.1, 0.12, 0.34 + 0.03 * chest]);
      for (let i = 0; i < HUMPS; i++) { // the breath runs down its long body
        const up = breath(0.07 + i * 0.09);
        pose(2 + i, [-0.13 + i * 0.135, BED + 0.27 - i * 0.012 + 0.035 * up, Z], [0, 0, 0], [1, (1 - i * 0.05) * (0.92 + 0.2 * up), 1]);
      }
      // A bubble at its nose grows while it breathes out, and is gone when it is full.
      const blows = (time / BREATH + 0.45) % 1, r = blows < 0.86 ? 0.02 + 0.075 * Math.sin((blows / 0.86) * Math.PI * 0.5) : 0;
      pose(2 + HUMPS, [-0.27 + r * 0.5, BED + 0.385 + 0.012 * chest, Z + 0.2 + r * 0.8], [0, 0, 0], r);
      pose(3 + HUMPS, [0.5, FLOOR + 0.265, -0.26], [0, 0, 0.1 * Math.sin(time * 5)], [1, 1 + 0.18 * Math.sin(time * 9), 1]);
    },
  };
}

/* ----- a ladybird that knits a scarf which is far too long ----- */

function ladybird(): Scene {
  const DARK = '#2a1a16', WOODS = '#8a5a34', R = 0.155, SEAT = FLOOR + 0.3, HANDS: Three = [0, SEAT + 0.27, 0.3];
  const chair = join([
    ...[-1, 1].flatMap((side) => [
      curve(WOODS, [[side * 0.27, 0.09, -0.4], [side * 0.27, 0.02, -0.15], [side * 0.27, 0.0, 0.08], [side * 0.27, 0.04, 0.3], [side * 0.27, 0.1, 0.42]], 0.025),
      stick(WOODS, [side * 0.27, 0.02, -0.18], [side * 0.27, 0.86, -0.3], 0.025), stick(WOODS, [side * 0.27, 0.02, 0.2], [side * 0.27, 0.5, 0.2], 0.022), stick(WOODS, [side * 0.27, 0.5, 0.22], [side * 0.27, 0.52, -0.24], 0.028),
      ball(GOLD, [0.04, 0.04, 0.04], [side * 0.27, 0.9, -0.305], 0.5),
    ]),
    block(WOODS, [0.54, 0.05, 0.44], [0, 0.26, 0]), ...[0.5, 0.62, 0.74].map((y) => stick(WOODS, [-0.27, y, -0.24 - (y - 0.4) * 0.12], [0.27, y, -0.24 - (y - 0.4) * 0.12], 0.028)),
    // Its body is in the chair, and so it rocks along.
    part(new THREE.SphereGeometry(1, 24, 16).scale(0.255, 0.27, 0.2).translate(0, 0.52, -0.07), RED, 0.8), ball(DARK, [0.19, 0.225, 0.15], [0, 0.5, 0.03], 0.3),
    ...[[-0.2, 0.66], [0.2, 0.66], [-0.235, 0.47], [0.235, 0.47]].map(([x, y]) => ball(DARK, [0.05, 0.055, 0.05], [x! * 0.93, y!, 0.02], 0.5)),
    ...[-1, 1].flatMap((side) => [stick(DARK, [side * 0.09, 0.33, 0.1], [side * 0.11, 0.27, 0.27], 0.03), stick(DARK, [side * 0.11, 0.27, 0.27], [side * 0.11, 0.12, 0.31], 0.027), ball(GREEN, [0.055, 0.04, 0.08], [side * 0.11, 0.1, 0.34])]),
  ]);
  const head = join([
    ball(FACE, [R, R * 0.96, R * 0.95], [0, 0, 0]), part(new THREE.SphereGeometry(R * 1.06, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(-0.4), DARK, 0.4), ...face(R), ...feelers(DARK, R, 0.6),
    ...[-1, 1].map((side) => hoop(GOLD, R * 0.29, 0.011, 0.6).translate(side * R * 0.4, R * 0.12, R * 1.04)), stick(GOLD, [-R * 0.12, R * 0.14, R * 1.06], [R * 0.12, R * 0.14, R * 1.06], 0.008, 0.6), // its glasses
  ]);
  const arm = (side: number) => join([stick(DARK, [side * 0.17, 0.05, -0.24], [side * 0.2, -0.06, -0.08], 0.027), stick(DARK, [side * 0.2, -0.06, -0.08], [side * 0.08, 0, 0], 0.025), stick('#d9dde2', [side * 0.13, 0.06, 0.0], [-side * 0.15, -0.045, 0.03], 0.011, 0.8), ball(RED, [0.022, 0.022, 0.022], [side * 0.14, 0.065, 0], 0.5)]);
  const STRIPES = [RED, CREAM, GREEN, CREAM], WIDE = 0.2;
  const flat = (points: Three[], stripe: number) => { // a ribbon of knitting along a line, in stripes
    const line = new THREE.CatmullRomCurve3(points.map((p) => vec(...p))), long = line.getLength(), count = Math.round(long / stripe);
    return Array.from({ length: count }, (_, i) => {
      const a = line.getPointAt(i / count), b = line.getPointAt((i + 1) / count), g = new THREE.BoxGeometry(WIDE, a.distanceTo(b) + 0.012, 0.035, 5, 1, 1), at = g.attributes.position!;
      for (let k = 0; k < at.count; k++) at.setZ(k, at.getZ(k) + 0.006 * (Math.round((at.getX(k) / WIDE + 0.5) * 5) % 2)); // ribs
      g.computeVertexNormals();
      return part(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, -1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), STRIPES[i % 4]!);
    });
  };
  const work = join(flat([[0, 0, 0.02], [0, -0.14, 0.07], [0.01, -0.34, 0.1], [0.05, HANDS[1] * -1 + FLOOR + 0.05, 0.2]], 0.075));
  // Over the floor, over the sill and down the outside of the log.
  const tail = join([...flat([[0.05, FLOOR + 0.04, 0.5], [0.12, FLOOR + 0.035, 0.66], [0.15, FLOOR + 0.035, 0.9], [0.15, FLOOR, 1.06], [0.15, FLOOR - 0.12, 1.1], [0.15, FLOOR - 0.5, 1.09], [0.15, FLOOR - 0.95, 1.07]], 0.075),
    ...[-2, -1, 0, 1, 2].map((k) => stick(CREAM, [0.15 + k * 0.042, FLOOR - 0.96, 1.07], [0.15 + k * 0.046, FLOOR - 1.05, 1.07], 0.014))]);
  const wool = join([ball(RED, [0.13, 0.13, 0.13], [0, 0, 0]), ...[0, 1, 2, 3, 4].map((i) => hoop(i % 2 ? '#a92620' : '#dc4a40', 0.126, 0.016).rotateX(i * 0.7).rotateY(i * 1.1))]);
  const rest = join([disc('#b98a52', 0.17, 0.16, [-0.45, FLOOR + 0.08, 0.34], 0, 0.2), ball(GREEN, [0.1, 0.1, 0.1], [-0.52, FLOOR + 0.18, 0.31]), ball(CREAM, [0.09, 0.09, 0.09], [-0.39, FLOOR + 0.18, 0.38]), disc('#7d3a5c', 0.55, 0.012, [0.05, FLOOR + 0.008, 0.2])]);
  return {
    paper: '#b98a4a', floor: '#8a5a34',
    parts: [chair, head, arm(-1), arm(1), work, tail, wool, rest],
    move(pose, time, since) {
      const rocks = swing(time, 1.9, 0.09), click = Math.sin(time * 8.5), looks = between((time % 7) / 7, 0.62, 0.9); // now and then it looks up at whoever is there
      const s = Math.sin(rocks), c = Math.cos(rocks), by = (y: number, z: number): Three => [0, FLOOR + 0.02 + y * c - z * s, z * c + y * s]; // a place on the chair
      pose(0, [0, FLOOR + 0.02, 0], [rocks, 0, 0]);
      pose(1, by(0.86, 0.02), [0.34 - 0.42 * looks + rocks * 0.5, 0.12 * Math.sin(time * 0.9) * looks, 0.05 * Math.sin(time * 1.1)]);
      const [, y, z] = by(0.56, 0.33);
      pose(2, [0, y + 0.018 * click, z], [0.12 * click, 0, 0.1 * click]);
      pose(3, [0, y - 0.018 * click, z], [-0.12 * click, 0, 0.1 * click]);
      pose(4, [0, y - 0.02, z], [-rocks * 0.8, 0, 0.02 * click]);
      const falls = Math.min(1, Math.max(0, since - 0.35) / 0.9), bounce = falls < 1 ? falls * falls : 1 + 0.06 * Math.exp(-3 * (since - 1.25)) * Math.sin((since - 1.25) * 11); // the end of it drops out as soon as the door is open
      pose(5, [0, FLOOR * (1 - bounce), 0], [0, 0, 0.006 * Math.sin(time * 1.4)], [1, Math.max(bounce, 0.001), since < 0.35 ? 0.001 : 1]);
      pose(6, [0.42 + 0.05 * Math.sin(time * 0.8), FLOOR + 0.13, 0.42], [0, 0, -0.5 * Math.sin(time * 0.8)]);
      pose(7, [0, 0, 0]);
    },
  };
}

export const CHOIR = 12; // behind this door the carol is sung
/** By the number on the door. */
export const SCENES: Record<number, () => Scene> = { 3: beetles, 8: snail, [CHOIR]: ants, 17: caterpillar, 21: ladybird };
