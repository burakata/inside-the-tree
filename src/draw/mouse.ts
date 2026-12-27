// The mouse: small and round, of grey felt, with ears that say how it feels. And half a walnut shell to sledge in.
import * as THREE from 'three';
import { egg, felt, melted, part, plush } from './felt.ts';
import { air, uNoise } from './shade.ts';
import { gridIndex, join, lerp, noise3, shape, smoothstep, vec } from './shapes.ts';

export type Mood = {
  fear: number; // 1: its ears hang and its paws are at its mouth
  joy: number; // 1: paws up
  smile: number; // 1: it smiles, -1: the corners of its mouth hang
  shake: number; // 1: it trembles, and the shell with it
  out: number; // 1: it has climbed onto the front end of the shell and leans out over the garland
  comes: number; // 1: it stands at the rim, on the side it has turned to
  reach: number; // 1: it stretches its paws out in front of it
  duck: number; // 1: down in the shell, and only its ears can be seen
  tip: number; // how far the front end of the shell dips
  nod: number; look: number; // how far its head is bent down, and turned to its left
  flap: number; // how far its ears are blown back
  turn: number; // how far it has turned round in the shell, to its left
  hop: number; // metres
};
export type Shell = { root: THREE.Group; show(p: THREE.Vector3, along: THREE.Vector3, roll: number, mood: Mood, lamp: THREE.Vector3, time: number): void };

const GREY = '#a3938a', PALE = '#efe3d3', PINK = '#e59a92', INK = '#120a06', WOOL = '#3f7a55', NUT = '#9a6a3e', EDGE = '#c9995f', INNER = '#7a4c2c', CUSHION = '#b9382f';
const HEAD = 0.72; // how high its neck is
const SITS = vec(0, 0.36, -0.66), SMALL = 0.8; // the mouse in the shell: behind the star, and holds on to it
const FRONT = vec(0, 0.86, 0.78), DOWN = vec(0, -0.22, 0.32); // where it climbs to, and how far down it ducks

export function createShell(): Shell {
  const root = new THREE.Group(), lamp1 = { value: vec() }, uniforms = { ...air, uNoise, uLook: { value: 0 }, uSing: { value: 0 }, uLamp: lamp1, uNear: { value: 1 } }, cloth = felt(uniforms);
  const mouse = new THREE.Group(), head = new THREE.Group(), body = new THREE.Mesh(bodyShape(), cloth), nut = new THREE.Mesh(nutShape(), cloth);
  const ears = [1, -1].map((side) => at(new THREE.Mesh(earShape(side), cloth), side * 0.2, 0.36, 0.03)), arms = [1, -1].map((side) => at(new THREE.Mesh(armShape(), cloth), side * 0.25, 0.5, 0.12));
  const mouth = at(new THREE.Mesh(part(new THREE.TorusGeometry(0.045, 0.011, 6, 14, Math.PI * 0.8).rotateZ(Math.PI * 1.1), INK), cloth), 0, 0, 0.415);
  mouth.rotation.x = 0.55;
  head.add(new THREE.Mesh(headShape(), cloth), mouth, ...ears);
  head.position.y = HEAD;
  mouse.add(body, head, ...arms);
  mouse.scale.setScalar(SMALL);
  mouse.rotation.order = 'YXZ';
  root.add(nut, mouse);
  root.rotation.order = 'YXZ';

  return {
    root,
    show(p, along, roll, { fear, joy, smile, shake, out, comes, reach, duck, tip, nod, look, flap, turn, hop }, lamp, time) {
      root.position.copy(p);
      const shiver = shake * Math.sin(time * 38);
      root.rotation.set(tip - Math.asin(along.y), Math.atan2(along.x, along.z), roll + 0.025 * duck * shiver);
      mouse.position.lerpVectors(SITS, FRONT, out).addScaledVector(DOWN, duck).add(vec(0.03 * shiver + 0.3 * comes * Math.sin(turn), 0.24 * comes + hop, 0.3 * comes * Math.cos(turn)));
      mouse.rotation.set(0.72 * out + 0.12 * comes, turn, 0);
      body.scale.set(1 + 0.05 * fear + 0.12 * duck, 1 - 0.08 * fear + 0.05 * joy + 0.08 * out - 0.34 * duck + 0.012 * Math.sin(time * 2.4), 1);
      head.position.y = HEAD * body.scale.y;
      mouth.scale.y = smile < 0 ? Math.min(smile, -0.2) : Math.max(smile, 0.2);
      mouth.position.y = 0.06 + 0.025 * smile;
      head.rotation.set(nod + 0.1 * fear, look, 0.06 * Math.sin(time * 1.3) * (1 - fear) - roll * 0.6);
      ears.forEach((ear, i) => {
        ear.scale.y = 1 + 0.35 * duck;
        const side = i ? -1 : 1, twitch = Math.max(0, Math.sin(time * 1.7 + i * 2)) ** 20 * 0.3;
        // Afraid they hang to the sides, in the wind they lie back and flutter. Above the rim they stand up and tremble.
        ear.rotation.set(-0.12 - flap * (1.0 + 0.16 * Math.sin(time * 31 + i)) - twitch, side * (0.35 - 0.3 * flap), -side * (0.28 + 0.75 * fear * (1 - flap) * (1 - duck)) + 0.13 * duck * shiver);
      });
      arms.forEach((arm, i) => {
        const side = i ? -1 : 1, holds = lerp(-1.45 - 0.75 * fear, -1.75 + 0.14 * Math.sin(time * 5 + i * 2), reach); // on to the star, in front of its mouth, or out for what it would like
        arm.position.y = 0.5 * body.scale.y;
        arm.rotation.set(lerp(holds, -2.75 + 0.18 * Math.sin(time * 9 + i), joy), 0, lerp(-side * (0.1 + 0.4 * fear * (1 - reach)), side * 0.45, joy));
      });
      lamp1.value.copy(lamp);
      root.updateMatrixWorld();
    },
  };
}

function at(mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh {
  mesh.position.set(x, y, z);
  return mesh;
}

function bodyShape(): THREE.BufferGeometry {
  const trunk = plush(vec(0, 0.36, 0), (p) => egg(p, [0, 0.36, 0], [0.31, 0.4, 0.31]), 40);
  part(trunk, GREY);
  // A pale tummy.
  const { position, color } = trunk.attributes, c = new THREE.Color(), pale = new THREE.Color(PALE);
  for (let i = 0; i < position!.count; i++) {
    const off = Math.hypot(position!.getX(i) * 1.25, (position!.getY(i) - 0.34) * 0.85, position!.getZ(i) - 0.31);
    c.set(GREY).lerp(pale, smoothstep(-off, -0.27, -0.22)).toArray(color!.array, i * 3);
  }
  const tail = new THREE.CatmullRomCurve3([vec(0, 0.1, -0.22), vec(0.12, 0.13, -0.4), vec(0.32, 0.3, -0.42), vec(0.4, 0.56, -0.34), vec(0.38, 0.8, -0.38), vec(0.27, 0.92, -0.46), vec(0.17, 0.83, -0.48), vec(0.2, 0.73, -0.45)]);
  return join([
    trunk,
    part(new THREE.TubeGeometry(tail, 48, 0.03, 7), PINK),
    ...[-1, 1].map((side) => part(new THREE.SphereGeometry(0.1, 14, 10).scale(0.85, 0.7, 1.3).translate(side * 0.17, 0.05, 0.22), PINK)),
    // A knitted scarf, with one end over its shoulder.
    part(new THREE.TorusGeometry(0.215, 0.085, 10, 28).rotateX(Math.PI / 2).scale(1.05, 0.9, 1).translate(0, 0.69, 0.02), WOOL),
    part(new THREE.CapsuleGeometry(0.07, 0.26, 4, 10).scale(1, 1, 0.5).rotateX(0.35).rotateZ(0.12).translate(-0.14, 0.52, -0.3), WOOL),
  ]);
}

function headShape(): THREE.BufferGeometry {
  const skull = plush(vec(0, 0.2, 0.04), (p) => melted(egg(p, [0, 0.21, 0.02], [0.3, 0.265, 0.285]), egg(p, [0, 0.13, 0.27], [0.13, 0.11, 0.2]), 0.2), 48);
  part(skull, GREY);
  const { position, color } = skull.attributes, c = new THREE.Color(), pale = new THREE.Color(PALE);
  for (let i = 0; i < position!.count; i++) c.set(GREY).lerp(pale, smoothstep(position!.getZ(i), 0.2, 0.3) * smoothstep(-position!.getY(i), -0.2, -0.1)).toArray(color!.array, i * 3);
  return join([
    skull,
    part(new THREE.SphereGeometry(0.05, 14, 10).scale(1.1, 0.85, 0.8).translate(0, 0.165, 0.465), PINK, 0.35),
    ...[-1, 1].flatMap((side) => [
      part(new THREE.SphereGeometry(0.05, 16, 12).scale(0.9, 1.2, 0.6).translate(side * 0.15, 0.255, 0.262), INK, 1),
      part(new THREE.SphereGeometry(0.015, 8, 6).translate(side * 0.15 - 0.012, 0.28, 0.294), '#fff', 1),
      part(new THREE.SphereGeometry(0.055, 12, 8).scale(1.2, 0.8, 0.35).rotateY(side * 0.7).translate(side * 0.215, 0.16, 0.21), PINK),
    ]),
  ]);
}

// A round ear that stands on its lower edge, pink on the inside.
function earShape(side: number): THREE.BufferGeometry {
  const R = 0.225, disc = (r: number, thick: number, z: number, colour: string) => part(new THREE.SphereGeometry(r, 24, 12).scale(1, 1.06, thick).translate(side * 0.1, R * 0.82, z), colour);
  return join([disc(R, 0.2, 0, GREY), disc(R * 0.76, 0.13, 0.027, PINK)]);
}

// Hangs down from the shoulder. The pose lifts it.
const armShape = (): THREE.BufferGeometry => join([
  part(new THREE.CapsuleGeometry(0.068, 0.25, 4, 12).translate(0, -0.15, 0), GREY),
  part(new THREE.SphereGeometry(0.072, 12, 10).translate(0, -0.32, 0), PINK),
]);

// Half a walnut, pointed at both ends, with its wrinkles and the seam along its rim. Inside a red cushion.
function nutShape(): THREE.BufferGeometry {
  const ROUND = 108, position: number[] = [], colours: number[] = [], c = new THREE.Color(), dark = new THREE.Color('#4c2c14');
  // From the keel up the outside, over the rim, and down the inside.
  const rows = [...Array.from({ length: 30 }, (_, i) => ({ up: i / 29, size: 1, rim: 0 })), { up: 1.05, size: 1.045, rim: 1 }, { up: 1.13, size: 1.0, rim: 1 }, { up: 1.13, size: 0.92, rim: 1 }, { up: 1.02, size: 0.88, rim: 1 },
    ...Array.from({ length: 9 }, (_, i) => ({ up: 0.94 - (i / 8) * 0.94, size: 0.86, rim: -1 }))];
  for (const { up, size, rim } of rows) for (let j = 0; j <= ROUND; j++) {
    const turn = (j / ROUND) * Math.PI * 2, open = Math.sin((Math.min(up, 1) * Math.PI) / 2), s = Math.sin(turn), z = Math.cos(turn);
    // Wrinkles that run mostly from end to end, and wander.
    const wander = noise3(s * 2 + 3, up * 2 + 1, z * 2 + 5), crease = 1 - Math.abs(2 * noise3(s * 5.5 + wander * 2 + 9, up * 7 + wander * 3 + 4, z * 3 + 7) - 1), deep = rim ? 0 : crease ** 5 * Math.min(1, (1 - up) * 8);
    const k = open * size * (1 - 0.05 * deep), point = 1 - 0.17 * Math.abs(z) ** 3;
    position.push(s * k * 0.93 * point, 0.8 * (1 - Math.cos((Math.min(up, 1) * Math.PI) / 2)) + Math.max(up - 1, 0) * 0.8 + (rim < 0 ? 0.07 : 0) + 0.2 * open * Math.abs(z) ** 4 - 0.12, z * k * 1.42);
    c.set(rim > 0 ? EDGE : rim < 0 ? INNER : NUT).lerp(dark, deep * 0.85).toArray(colours, colours.length);
  }
  const nut = part(shape(position, new Array((position.length / 3) * 2).fill(0), gridIndex(rows.length, ROUND)), NUT, 0.16);
  nut.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const cushion = part(new THREE.SphereGeometry(1, 32, 14).scale(0.56, 0.12, 0.8).translate(0, 0.22, -0.1), CUSHION);
  return join([nut, cushion]);
}
