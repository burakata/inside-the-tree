// The robin: a round little bird of felt, with stitches on its wings.
import * as THREE from 'three';
import { AIR, air, uNoise } from './shade.ts';
import { clamp, join, lerp, paint, smoothstep, vec } from './shapes.ts';

export type Pose = {
  p: THREE.Vector3; // where it is: the middle of its body
  eye: THREE.Vector3; // from where it is seen
  near: number; // 1 where it is. Less brings it nearer to the eye and makes it as much smaller: it looks the same, but nothing can stand in front of it
  turn: number; // the way it faces, as the star's `face`
  dive: number; // more than 0: beak down
  lean: number; // more than 0: over to its left
  look: number; // how far the head is turned from the body
  wing: number; // how high the wings are: 1 above its back, -1 below it
  fold: number; // 1: sitting, with its wings at its sides. 0: flying
  sing: number; // how far the beak is open
  lamp: THREE.Vector3; // the light that falls on it from bulbs and windows
};
export type RobinFigure = { root: THREE.Group; feet: number; beak: THREE.Vector3; show(pose: Pose): void }; // feet: how far they are below its middle. beak: where it holds what it carries

const RED = '#c73a1c', BROWN = '#7a5433', DARK = '#553820', CREAM = '#f3e6d0', GREY = '#a9b0b8', HORN = '#e9a23c', INK = '#120a06';
const NECK = 0.1, FEET = 0.33, BEAK = [0, 0.205, 0.37] as const;

export function createRobin(): RobinFigure {
  const root = new THREE.Group(), uniforms = { ...air, uNoise, uLook: { value: 0 }, uSing: { value: 0 }, uLamp: { value: vec() }, uNear: { value: 1 } };
  const felt = feltMaterial(uniforms), body = new THREE.Mesh(join([plush(), ...face()]), felt), tail = new THREE.Mesh(tailShape(), felt), legs = new THREE.Mesh(legsShape(), felt);
  const wings = [1, -1].map((side) => new THREE.Mesh(wingShape(side), felt)), beak = vec();
  tail.position.set(0, 0.03, -0.27);
  legs.position.set(0, -0.19, 0);
  root.add(body, tail, legs, ...wings);
  root.rotation.order = 'YXZ';
  const open = new THREE.Quaternion(), shut = [1, -1].map(folded), axis = vec(0, 0, 1);

  return {
    root,
    feet: FEET,
    beak,
    show({ p, eye, near, turn, dive, lean, look, wing, fold, sing, lamp }) {
      root.position.copy(p).sub(eye).multiplyScalar(near).add(eye);
      root.scale.setScalar(near);
      root.rotation.set(dive, turn, lean);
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

// `uv` says what the shader has to know: x is 1 for the lower beak, which opens, and y how much it shines.
function part(g: THREE.BufferGeometry, colour: string, gloss = 0, lower = 0): THREE.BufferGeometry {
  const uv = Float32Array.from({ length: g.attributes.position!.count * 2 }, (_, i) => (i % 2 ? gloss : lower));
  return paint(g, colour).setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Body and head in one, with no edge at the neck: from the middle outwards until the two egg shapes, melted together, end.
function plush(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 72, 54), at = g.attributes.position!, way = vec(), p = vec(), middle = vec(0, 0.05, 0.02);
  const egg = (x: number, y: number, z: number, wide: number, high: number, long: number) => (Math.hypot(p.x / wide, (p.y - y) / high, (p.z - z) / long) - 1) * Math.min(wide, high, long) + x;
  const inside = () => {
    const body = egg(0, -0.02, -0.03, 0.262, 0.238, 0.3), head = egg(0, 0.205, 0.15, 0.195, 0.18, 0.19), k = clamp(0.5 + (body - head) / 0.24, 0, 1);
    return lerp(body, head, k) - 0.12 * k * (1 - k);
  };
  for (let i = 0; i < at.count; i++) {
    way.fromBufferAttribute(at, i);
    let far = 0;
    for (let k = 0; k < 40; k++) {
      p.copy(way).multiplyScalar(far).add(middle);
      far -= inside() * 0.8;
    }
    at.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  smoothSeam(g);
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

// A sphere is sewn together at the back: the corners on both sides of the seam have to face the same way.
function smoothSeam(g: THREE.SphereGeometry): void {
  const normal = g.attributes.normal!, { widthSegments, heightSegments } = g.parameters, row = widthSegments + 1;
  for (let j = 0; j <= heightSegments; j++) {
    const a = j * row, b = a + widthSegments, n = vec().fromBufferAttribute(normal, a).add(vec().fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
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

const feltMaterial = (uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uLook, uSing;
    attribute vec3 color;
    varying vec3 vP, vN, vColour, vHere;
    varying float vGloss;
    void main() {
      vec3 p = position, n = normal;
      vHere = position;
      if (uv.x > 0.5) p.y -= uSing * max(p.z - 0.3, 0.0) * 0.75; // the lower beak
      // The head turns on the neck, and what is between them a little less.
      float a = uLook * smoothstep(${(NECK - 0.07).toFixed(2)}, ${(NECK + 0.09).toFixed(2)}, position.y) * smoothstep(-0.14, 0.05, position.z), s = sin(a), c = cos(a);
      p.z -= 0.10;
      p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
      p.z += 0.10;
      n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
      vec4 w = modelMatrix * vec4(p, 1.0);
      vP = w.xyz;
      vN = mat3(modelMatrix) * n;
      vColour = color;
      vGloss = uv.y;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform sampler2D uNoise;
    uniform vec3 uLamp;
    uniform float uNear;
    varying vec3 vP, vN, vColour, vHere;
    varying float vGloss;
    void main() {
      vec3 real = uEye + (vP - uEye) / uNear, v = normalize(uEye - vP), n = normalize(vN);
      n *= sign(dot(n, v));
      vec4 wool = texture2D(uNoise, vHere.xy * 2.3 + vHere.z * 1.7), fine = texture2D(uNoise, vHere.zy * 6.1 + vHere.x * 3.3);
      float edge = pow(1.0 - max(dot(n, v), 0.0), 2.2), soft = 1.0 - step(0.05, vGloss);
      vec3 c = vColour * mix(1.0, 0.78 + 0.24 * wool.g + 0.26 * fine.b, soft);
      // Some of the warm light is always with it, so that it is found at once in front of the dark.
      vec3 light = night(n) * 1.5 + vec3(1.0, 0.70, 0.44) * (0.30 + 0.20 * n.y) + uLamp * (0.7 + 0.3 * n.y);
      light = light / (1.0 + max(light.r, max(light.g, light.b)) * 0.45) + starlight(real, n, 0.4) * 0.8;
      vec3 o = c * light;
      o += (c + 0.10) * vec3(1.0, 0.82, 0.62) * edge * (0.45 + 0.4 * fine.a) * soft; // fluff that catches the light
      o += vGloss * pow(max(dot(reflect(-v, n), normalize(vec3(-0.35, 0.85, 0.35))), 0.0), 22.0) * 0.8;
      gl_FragColor = vec4(throughAir(o, real), 1.0);
    }`,
});
