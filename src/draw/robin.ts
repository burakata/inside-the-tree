// The robin: a round little bird of felt, with stitches on its wings.
import * as THREE from 'three';
import { egg, felt as feltMaterial, melted, part, plush } from './felt.ts';
import { air, uNoise } from './shade.ts';
import { join, lerp, smoothstep, vec } from './shapes.ts';

export type Pose = {
  p: THREE.Vector3; // where it is: the middle of its body
  eye: THREE.Vector3; // from where it is seen
  near: number; // 1 where it is. Less brings it nearer to the eye and makes it as much smaller: it looks the same, but nothing can stand in front of it
  turn: number; // the way it faces, as the star's `face`
  dive: number; // more than 0: beak down
  look: number; // how far the head is turned from the body
  wing: number; // how high the wings are: 1 above its back, -1 below it
  fold: number; // 1: sitting, with its wings at its sides. 0: flying
  sing: number; // how far the beak is open
  lamp: THREE.Vector3; // the light that falls on it from bulbs and windows
};
export type RobinFigure = { root: THREE.Group; feet: number; beak: THREE.Vector3; show(pose: Pose): void }; // feet: how far they are below its middle. beak: where it holds what it carries

const RED = '#c73a1c', BROWN = '#7a5433', DARK = '#553820', CREAM = '#f3e6d0', GREY = '#a9b0b8', HORN = '#e9a23c', INK = '#120a06';
const FEET = 0.33, BEAK = [0, 0.205, 0.37] as const;

export function createRobin(): RobinFigure {
  const root = new THREE.Group(), uniforms = { ...air, uNoise, uLook: { value: 0 }, uSing: { value: 0 }, uLamp: { value: vec() }, uNear: { value: 1 } };
  const felt = feltMaterial(uniforms), plump = new THREE.Mesh(join([body(), ...face()]), felt), tail = new THREE.Mesh(tailShape(), felt), legs = new THREE.Mesh(legsShape(), felt);
  const wings = [1, -1].map((side) => new THREE.Mesh(wingShape(side), felt)), beak = vec();
  tail.position.set(0, 0.03, -0.27);
  legs.position.set(0, -0.19, 0);
  root.add(plump, tail, legs, ...wings);
  root.rotation.order = 'YXZ';
  const open = new THREE.Quaternion(), shut = [1, -1].map(folded), axis = vec(0, 0, 1);

  return {
    root,
    feet: FEET,
    beak,
    show({ p, eye, near, turn, dive, look, wing, fold, sing, lamp }) {
      root.position.copy(p).sub(eye).multiplyScalar(near).add(eye);
      root.scale.setScalar(near);
      root.rotation.set(dive, turn, 0);
      wings.forEach((it, i) => {
        const side = i ? -1 : 1;
        it.position.set(side * lerp(0.15, 0.235, fold), lerp(0.13, 0.05, fold), lerp(0.04, 0.09, fold));
        it.quaternion.copy(open.setFromAxisAngle(axis, side * wing * 1.05)).slerp(shut[i]!, fold);
        it.scale.setScalar(lerp(1, 0.8, fold));
      });
      tail.rotation.x = lerp(-0.1, 0.32, fold) + 0.12 * wing * (1 - fold);
      legs.scale.y = lerp(0.35, 1, fold); // drawn up while it flies
      legs.rotation.x = lerp(0.9, 0, fold);
      uniforms.uLook.value = look;
      uniforms.uSing.value = sing;
      uniforms.uNear.value = near;
      uniforms.uLamp.value.copy(lamp);
      root.updateMatrixWorld();
      beak.set(BEAK[0], BEAK[1] - 0.17, BEAK[2] + 0.06).applyMatrix4(root.matrixWorld);
    },
  };
}

// The wing lies along its side: its long way to the back and a little down, its front edge below.
function folded(side: number): THREE.Quaternion {
  const long = vec(side * -0.1, -0.2, -1).normalize().multiplyScalar(side), edge = vec(side * 0.3, -1, 0.2), up = vec().crossVectors(edge, long).normalize();
  edge.crossVectors(long, up);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(long, up, edge));
}

// Body and head in one, with no edge at the neck.
function body(): THREE.BufferGeometry {
  const g = plush(vec(0, 0.05, 0.02), (p) => melted(egg(p, [0, -0.02, -0.03], [0.262, 0.238, 0.3]), egg(p, [0, 0.205, 0.15], [0.195, 0.18, 0.19]), 0.24)), at = g.attributes.position!, p = vec();
  part(g, BROWN);
  const colour = g.attributes.color!, c = new THREE.Color(), red = new THREE.Color(RED), brown = new THREE.Color(BROWN), cream = new THREE.Color(CREAM), grey = new THREE.Color(GREY);
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    // The red bib: the face, round the eyes, and the breast. Between it and the brown a line of grey, as real robins have.
    const bib = Math.hypot(p.x * 1.12, (p.y - 0.1) * (p.y > 0.1 ? 1.3 : 1.06), p.z - 0.36), belly = -0.05 - 0.1 * smoothstep(-p.z, 0.02, 0.3);
    c.copy(brown).lerp(cream, smoothstep(-p.y, -belly - 0.02, -belly + 0.025)).lerp(grey, smoothstep(-bib, -0.36, -0.335) * 0.8).lerp(red, smoothstep(-bib, -0.325, -0.3));
    c.toArray(colour.array, i * 3);
  }
  return g;
}

function face(): THREE.BufferGeometry[] {
  const eyes = [-1, 1].flatMap((side) => [
    part(new THREE.SphereGeometry(0.036, 14, 12).translate(side * 0.118, 0.248, 0.272), INK, 1),
    part(new THREE.SphereGeometry(0.0105, 8, 6).translate(side * 0.129 - 0.008, 0.263, 0.304), '#fff', 1),
  ]);
  const half = (long: number, lower: number) => part(new THREE.ConeGeometry(0.042, long, 12).scale(1, 1, 0.62).rotateX(Math.PI / 2).translate(0, BEAK[1] + (lower ? -0.011 : 0.008), 0.31 + long / 2), HORN, 0.3, lower);
  return [...eyes, half(0.115, 0), half(0.095, 1)];
}

// A wing as cut from felt: a round front edge, four feathers at the back and a row of stitches.
function wingShape(side: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.09).bezierCurveTo(0.14, 0.17, 0.34, 0.16, 0.5, 0.03);
  for (const [x, y, dip] of [[0.42, -0.09, 0.55], [0.29, -0.16, 0.36], [0.15, -0.185, 0.22], [0, -0.13, 0.06]] as const) s.quadraticCurveTo(dip + 0.03, y - 0.015, x, y);
  s.lineTo(0, 0.09);
  const cut = part(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.007), DARK);
  const seam = [-1, 1].flatMap((face1) => Array.from({ length: 7 }, (_, i) => {
    const t = (i + 0.6) / 7.4, x = 0.05 + t * 0.37, y = 0.075 + 0.045 * Math.sin(t * Math.PI) - 0.09 * t * t;
    return part(new THREE.CapsuleGeometry(0.0075, 0.026, 3, 6).rotateZ(Math.PI / 2 - 0.35 * (t - 0.4)).translate(x, y - 0.03, face1 * 0.018), CREAM);
  }));
  const g = join([cut, ...seam]).rotateX(Math.PI / 2); // flat, its front edge towards the beak
  return side > 0 ? g : g.rotateZ(Math.PI).scale(1, -1, 1); // the other one: turned round and turned over, see the material
}

function tailShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.05, 0.06).lineTo(0.05, 0.06).lineTo(0.085, -0.24).quadraticCurveTo(0.045, -0.275, 0, -0.245).quadraticCurveTo(-0.045, -0.275, -0.085, -0.24);
  return part(new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2 }).rotateX(Math.PI / 2), DARK);
}

function legsShape(): THREE.BufferGeometry {
  return join([-1, 1].flatMap((side) => [
    part(new THREE.CylinderGeometry(0.0125, 0.0125, 0.14, 8).translate(side * 0.075, -0.07, 0), HORN, 0.2),
    ...[-0.55, 0, 0.55, Math.PI].map((turn) => part(new THREE.CapsuleGeometry(0.0115, 0.055, 3, 6).rotateX(Math.PI / 2).translate(0, 0, 0.032).rotateY(turn).translate(side * 0.075, -0.135, 0), HORN, 0.2)),
  ]));
}
