// Gingerbread people. All of them are one shape drawn many times; each has its own place, pose, buttons and tool.
import * as THREE from 'three';
import { ICING, piping } from './baking.ts';
import { AIR, air, uNoise } from './shade.ts';
import { join, paint, vec } from './shapes.ts';

export type Figure = {
  p: THREE.Vector3; turn: number; size: number;
  arms: [number, number]; // how far each arm is lifted to the side, 0 hanging down, less than 0 across the chest
  stride: number; // how far the legs swing, and the arms against them
  nod: number; // the head: more than 0 looks down
  lean: number;
  sad: number; // the mouth: 0 smiles, 1 is turned down
  buttons: number; // how many of its three buttons it has
  tool: 0 | typeof BROOM | typeof BAKERS_HAT;
  scarf: string;
  lamp: THREE.Vector3; // the light that falls on it from bulbs and windows
};
export const BROOM = 1, BAKERS_HAT = 2;

export const figure = (p: THREE.Vector3, more: Partial<Figure> = {}): Figure =>
  ({ p: p.clone(), turn: 0, size: 1, arms: [0.5, 0.5], stride: 0, nod: 0, lean: 0, sad: 0, buttons: 3, tool: 0, scarf: '#c23b32', lamp: vec(), ...more });

const DOUGH = '#9a5426', PINK = '#e58f86', INK = '#2a1408', WOOD = '#8a5a33';
export const SUGAR = ['#e23a30', '#3fae6a', '#ffbe3c']; // the three buttons, in the order in which the wish names them
const BODY = 0, LEFT_ARM = 1, RIGHT_ARM = 2, LEFT_LEG = 3, RIGHT_LEG = 4, HEAD = 5; // parts that move as one
const SCARF = 2; // neither dough, 0, nor sugar, 1
const MOUTH = -1, EMPTY = 10; // instead of the number of a button, and added to it for the place of one that is lost
const SHOULDER = [0.25, 1.07], HIP = [0.15, 0.52], NECK = 1.12;

export function drawFolk(count: number): { mesh: THREE.InstancedMesh; show(people: Figure[]): void } {
  const shape = person(), mesh = new THREE.InstancedMesh(shape, dough(), count);
  const pose = own('iPose', 4), who = own('iWho', 3), lamp = own('iLamp', 3), scarf = own('iScarf', 3), colour = new THREE.Color(), place = new THREE.Matrix4(), turned = new THREE.Quaternion(), size = vec();
  function own(name: string, items: number): THREE.InstancedBufferAttribute {
    const values = new THREE.InstancedBufferAttribute(new Float32Array(count * items), items);
    values.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute(name, values);
    return values;
  }
  mesh.frustumCulled = false;
  return {
    mesh,
    show(people) {
      people.forEach((it, i) => {
        turned.setFromEuler(new THREE.Euler(it.lean, it.turn, 0, 'YXZ'));
        mesh.setMatrixAt(i, place.compose(it.p, turned, size.setScalar(it.size)));
        pose.setXYZW(i, it.arms[0], it.arms[1], it.stride, it.nod);
        who.setXYZ(i, it.buttons, it.tool, it.sad);
        lamp.setXYZ(i, it.lamp.x, it.lamp.y, it.lamp.z);
        colour.set(it.scarf).toArray(scarf.array, i * 3);
      });
      mesh.count = people.length;
      for (const list of [mesh.instanceMatrix, pose, who, lamp, scarf]) list.needsUpdate = true;
    },
  };
}

// 1.75 tall, standing at 0, 0 and looking along z. Flat, like something cut from dough that has risen a little.
function person(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, colour: string, part: number, { button = 0, tool = 0, sugar = 1 } = {}) => {
    parts.push(tagged(paint(g, colour), part, button, tool, sugar));
  };
  const cake = (g: THREE.BufferGeometry, part: number) => add(g, DOUGH, part, { sugar: 0 });
  // Icing pressed out in little waves round a wrist or an ankle, on the front and on the back.
  const cuff = (x: number, y: number, wide: number, deep: number, part: number) => {
    for (const z of [-deep, deep]) add(piping([-1, -0.6, -0.2, 0.2, 0.6, 1].map((k, i) => vec(x + k * wide, y + (i % 2 ? 0.028 : -0.028), 0)), 0.024, z), ICING, part);
  };

  cake(new THREE.CapsuleGeometry(0.29, 0.26, 8, 22).scale(1, 1, 0.52).translate(0, 0.83, 0), BODY);
  cake(new THREE.SphereGeometry(0.37, 26, 18).scale(1, 0.94, 0.5).translate(0, 1.42, 0), HEAD);
  for (const m of [-1, 1]) {
    const arm = m < 0 ? LEFT_ARM : RIGHT_ARM, leg = m < 0 ? LEFT_LEG : RIGHT_LEG;
    cake(new THREE.CapsuleGeometry(0.125, 0.36, 6, 14).scale(1, 1, 0.8).translate(m * SHOULDER[0]!, SHOULDER[1]! - 0.2, 0), arm);
    cuff(m * SHOULDER[0]!, SHOULDER[1]! - 0.34, 0.115, 0.105, arm);
    cake(new THREE.CapsuleGeometry(0.15, 0.26, 6, 14).scale(1, 1, 0.82).translate(m * HIP[0]!, 0.28, 0), leg);
    cuff(m * HIP[0]!, 0.19, 0.14, 0.125, leg);
    // The face: two dots, two cheeks and a small mouth.
    add(new THREE.SphereGeometry(0.046, 12, 10).scale(1, 1.2, 0.6).translate(m * 0.13, 1.46, 0.178), INK, HEAD);
    add(new THREE.SphereGeometry(0.055, 12, 8).scale(1.15, 0.75, 0.3).translate(m * 0.22, 1.36, 0.155), PINK, HEAD);
  }
  add(piping([vec(-0.075, 1.345), vec(0, 1.315), vec(0.075, 1.345)], 0.017, 0.188), ICING, HEAD, { button: MOUTH });
  // A scarf in each one's own colour, with one end hanging down.
  add(new THREE.TorusGeometry(0.2, 0.062, 10, 26).scale(1, 0.72, 1).rotateX(Math.PI / 2).translate(0, NECK + 0.02, 0), '#fff', BODY, { sugar: SCARF });
  add(new THREE.CapsuleGeometry(0.06, 0.26, 4, 10).scale(1, 1, 0.5).rotateZ(0.3).translate(0.185, NECK - 0.18, 0.13), '#fff', BODY, { sugar: SCARF });
  add(piping([vec(-0.2, 1.68), vec(-0.1, 1.71), vec(-0.03, 1.66), vec(0.05, 1.72), vec(0.13, 1.67), vec(0.21, 1.675)], 0.03, 0.08), ICING, HEAD); // a curl of hair
  [1.0, 0.83, 0.66].forEach((y, i) => {
    add(new THREE.SphereGeometry(0.066, 14, 10).scale(1, 1, 0.55).translate(0, y, 0.155), SUGAR[i]!, BODY, { button: i + 1 });
    add(new THREE.TorusGeometry(0.07, 0.011, 6, 18).translate(0, y, 0.15), ICING, BODY);
    // Where one is lost: a dark hollow in a thick ring of icing, that can be told from across the bough.
    add(new THREE.SphereGeometry(0.066, 14, 10).scale(1, 1, 0.12).translate(0, y, 0.152), '#2b1206', BODY, { button: EMPTY + i + 1 });
    add(new THREE.TorusGeometry(0.074, 0.02, 8, 20).translate(0, y, 0.156), '#fff', BODY, { button: EMPTY + i + 1 });
  });

  const hand = [SHOULDER[0]! + 0.02, SHOULDER[1]! - 0.46] as const;
  add(new THREE.CylinderGeometry(0.024, 0.024, 1.3, 8).translate(hand[0], hand[1] - 0.12, 0.16), WOOD, RIGHT_ARM, { tool: BROOM });
  add(new THREE.ConeGeometry(0.17, 0.32, 12).scale(1, 1, 0.6).translate(hand[0], hand[1] - 0.86, 0.16), '#d9a648', RIGHT_ARM, { tool: BROOM });
  add(new THREE.CylinderGeometry(0.2, 0.18, 0.16, 18).translate(0, 1.79, 0), '#fff', HEAD, { tool: BAKERS_HAT });
  // With the hat goes an apron. It hides the buttons, so that nobody thinks a baker has those of the child.
  const cloth = (r: number, wide: number, from: number, to: number) => new THREE.CylinderGeometry(r, r * 1.04, to - from, 14, 1, true, -wide, 2 * wide).scale(1, 1, 0.72).translate(0, (from + to) / 2, 0);
  add(cloth(0.31, 0.62, 0.6, 1.1), '#f7efe0', BODY, { tool: BAKERS_HAT });
  add(cloth(0.34, 1.02, 0.34, 0.68), '#f7efe0', BODY, { tool: BAKERS_HAT });
  add(cloth(0.35, 1.03, 0.64, 0.71), '#8f3a4a', BODY, { tool: BAKERS_HAT }); // its string
  add(cloth(0.355, 0.42, 0.42, 0.57), '#f3c1bd', BODY, { tool: BAKERS_HAT }); // and a pocket
  for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.135, 12, 9).translate(Math.cos(i * 1.047) * 0.13, 1.94, Math.sin(i * 1.047) * 0.13), '#fff', HEAD, { tool: BAKERS_HAT });
  return joined(parts);
}

// What the shader has to know about each corner: which part it moves with, whose button or tool it is, and what it is made of.
const TAG = 4, tags = new WeakMap<THREE.BufferGeometry, [number, number, number, number]>();
function tagged(g: THREE.BufferGeometry, ...tag: [number, number, number, number]): THREE.BufferGeometry {
  tags.set(g, tag);
  return g;
}
function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const whole = join(parts), values = parts.flatMap((g) => Array.from({ length: g.attributes.position!.count }, () => tags.get(g)!).flat()); // counted only now, because joining makes one of corners that are alike
  whole.setAttribute('aTag', new THREE.Float32BufferAttribute(values, TAG));
  return whole;
}

const dough = () => new THREE.ShaderMaterial({
  uniforms: { ...air, uNoise },
  vertexShader: /* glsl */ `
    attribute vec3 color, iLamp, iScarf;
    attribute vec4 aTag, iPose;
    attribute vec3 iWho;
    varying vec3 vP, vN, vColour, vLamp, vHere;
    varying float vSugar, vShine, vFlat;
    vec3 turnX(vec3 p, float a) { return vec3(p.x, p.y * cos(a) - p.z * sin(a), p.y * sin(a) + p.z * cos(a)); }
    vec3 turnZ(vec3 p, float a) { return vec3(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a), p.z); }
    void main() {
      vec3 p = position, n = normal;
      vHere = position;
      vFlat = abs(normal.z);
      if (aTag.y < -0.5) p.y += iWho.z * (0.03 - 10.7 * p.x * p.x); // its ends go down and its middle up
      if (aTag.x > 4.5) {
        vec3 neck = vec3(0.0, ${NECK.toFixed(2)}, 0.0);
        p = turnX(p - neck, iPose.w) + neck;
        n = turnX(n, iPose.w);
      } else if (aTag.x > 2.5) {
        float m = aTag.x < 3.5 ? -1.0 : 1.0, a = m * iPose.z;
        vec3 hip = vec3(0.0, ${HIP[1]!.toFixed(2)}, 0.0);
        p = turnX(p - hip, a) + hip;
        n = turnX(n, a);
      } else if (aTag.x > 0.5) {
        float m = aTag.x < 1.5 ? -1.0 : 1.0, a = m * (m < 0.0 ? iPose.x : iPose.y), b = -m * iPose.z * 0.7;
        vec3 shoulder = vec3(m * ${SHOULDER[0]!.toFixed(2)}, ${SHOULDER[1]!.toFixed(2)}, 0.0);
        p = turnX(turnZ(p - shoulder, a), b) + shoulder;
        p.z += max(-m * a, 0.0) * 0.65 * (shoulder.y - p.y); // an arm across the chest lies before it
        n = turnX(turnZ(n, a), b);
      }
      if ((aTag.y > ${EMPTY}.5 ? aTag.y < iWho.x + ${EMPTY}.5 : aTag.y > iWho.x + 0.5) || (aTag.z > 0.5 && abs(aTag.z - iWho.y) > 0.5)) p = vec3(0.0, 0.8, 0.0);
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vP = w.xyz;
      vN = mat3(instanceMatrix) * n;
      vColour = aTag.w > 1.5 ? iScarf * (0.8 + 0.2 * step(0.0, sin(position.x * 40.0 + position.y * 40.0))) : color;
      vLamp = iLamp;
      vSugar = min(aTag.w, 1.0);
      vShine = aTag.w > 1.5 ? 0.0 : aTag.w;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform sampler2D uNoise;
    varying vec3 vP, vN, vColour, vLamp, vHere;
    varying float vSugar, vShine, vFlat;
    void main() {
      vec3 n = normalize(vN), v = normalize(uEye - vP), c = vColour;
      vec4 crumbs = texture2D(uNoise, vHere.xy * 1.7 + vHere.z);
      // Baked: golden on the flat sides, darker round the edge.
      c *= mix(mix(0.55, 1.12, smoothstep(0.15, 0.8, vFlat)) * (0.72 + 0.35 * crumbs.g + 0.25 * crumbs.b), 1.0, vSugar);
      // A line of icing all the way round, where the flat side begins to bend.
      float line = smoothstep(0.40, 0.47, vFlat) * smoothstep(0.66, 0.59, vFlat) * (1.0 - vSugar);
      c = mix(c, vec3(0.95, 0.87, 0.78), line);
      vec3 light = night(n) + vLamp * (0.75 + 0.25 * n.y);
      light = light / (1.0 + max(light.r, max(light.g, light.b)) * 0.75) + starlight(vP, n, 0.35);
      vec3 o = c * light + vShine * light * pow(max(dot(reflect(-v, n), normalize(uStar - vP)), 0.0), 24.0) * 0.5;
      o += c * light * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.5;
      gl_FragColor = vec4(throughAir(o, vP), 1.0);
    }`,
});
