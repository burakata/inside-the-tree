// Fir needles. A frond is one twig with its needles; the tree is some thousands of copies of three of them.
import * as THREE from 'three';
import type { Lamps } from './lamps.ts';
import { AIR, air } from './shade.ts';
import { clamp, dice, UP, vec, type Dice } from './shapes.ts';
import { DROOP, ROW, type Sway } from './sway.ts';

// How much is drawn. quality.ts changes `share` to suit the computer; mirrors draw with a small one.
export const detail = { share: 1 };

export type Twig = { p: THREE.Vector3; way: THREE.Vector3; size: number; frost: number; lean?: number }; // lean: how far it is turned round itself, otherwise by chance
type FrondPlan = { rows: number; sides: number; sideRows: number; wide: number; long: number; bits: number; full: number; least: number };
type Frond = { corners: THREE.BufferAttribute; ball: THREE.Sphere; stems: number; needles: number; full: number; least: number };

// `full` is how near, in metres, every needle is still drawn; `least` is the part of them that is drawn at any distance.
const PLANS = {
  close: { rows: 58, sides: 8, sideRows: 24, wide: 0.0046, long: 0.165, bits: 6, full: 6, least: 0.06 },
  near: { rows: 34, sides: 6, sideRows: 14, wide: 0.0075, long: 0.175, bits: 4, full: 9, least: 0.11 },
  far: { rows: 15, sides: 4, sideRows: 7, wide: 0.0135, long: 0.21, bits: 3, full: 13, least: 0.24 },
} satisfies Record<string, FrondPlan>;
export type FrondKind = keyof typeof PLANS;

// Fetching the numbers for a corner takes the graphics chip longer than calculating with them, and there are more than a
// million corners. So they are packed: two numbers of 16 bits, from -1 to 1 times these, in one of 32.
const LOCAL = 2, OFF = 0.02;
const pair = (a: number, b: number) => ((fine(a) & 0xffff) | (fine(b) << 16)) >>> 0;
const fine = (x: number) => Math.round(clamp(x, -1, 1) * 32767);
const halves = (a: number, b: number) => (THREE.DataUtils.toHalfFloat(a) | (THREE.DataUtils.toHalfFloat(b) << 16)) >>> 0; // for light, which has no upper limit
// A direction in 24 bits, folded onto a square, and beside it a shade from 0 to 1 in 8.
function wayAndShade({ x, y, z }: THREE.Vector3, shade: number): number {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z), sign = (v: number) => (v < 0 ? -1 : 1);
  const [u, v] = z < 0 ? [(1 - Math.abs(y / sum)) * sign(x), (1 - Math.abs(x / sum)) * sign(y)] : [x / sum, y / sum];
  const bits = (k: number) => Math.round((k * 0.5 + 0.5) * 4095);
  return (bits(u) | (bits(v) << 12) | (Math.round(shade * 255) << 24)) >>> 0;
}

const DENSER = 3; // a branch that leans in stands alone, and with few needles only its snow would be seen from further off
const CELL = 60; // metres: groups of twigs this close together are drawn as one from far away

// Every needle is one thin triangle. Its width is kept apart (`off`), so that the shader can make it thinner or wider.
function makeFrond(plan: FrondPlan, { roll }: Dice): Frond {
  type Sliver = { a: THREE.Vector3; b: THREE.Vector3; tip: THREE.Vector3; off: THREE.Vector3; n: THREE.Vector3; shade: [number, number] };
  const stems: Sliver[] = [], needles: Sliver[] = [];

  const twig = (from: THREE.Vector3, along: THREE.Vector3, length: number, rows: number, thick: number) => {
    const side = along.clone().cross(UP).normalize(), up = side.clone().cross(along);
    const point = (t: number) => {
      const p = from.clone().addScaledVector(along, t * length);
      p.y -= DROOP * (p.z ** 2 - from.z ** 2);
      return p;
    };
    for (let i = 0; i < plan.bits; i++) {
      const a = point(i / plan.bits), tip = point((i + 1) / plan.bits), r = 0.012 * (1 - i / (plan.bits + 1)) * thick;
      stems.push({ a, b: a, tip, off: side.clone().multiplyScalar(r), n: up, shade: [0.05, 0.05] });
      if (plan.bits > 3) stems.push({ a, b: a, tip, off: up.clone().multiplyScalar(r), n: side, shade: [0.05, 0.05] });
    }
    for (let i = 0; i < rows; i++) {
      for (const m of [-1, 1, 0]) {
        if (m === 0 && i % 2) continue;
        const t = (i + roll()) / rows, a = point(t);
        const out = along.clone().multiplyScalar(roll(0.55, 0.95)).addScaledVector(side, m * roll(0.6, 0.95))
          .addScaledVector(up, m ? roll(-0.05, 0.42) : roll(0.55, 0.9)).normalize();
        needles.push({
          a, b: a,
          tip: a.clone().addScaledVector(out, plan.long * roll(0.75, 1.15) * (1 - 0.45 * t * t)),
          off: out.clone().cross(m ? up : side).normalize().multiplyScalar(plan.wide * thick),
          n: up.clone().multiplyScalar(0.75).addScaledVector(side, m * 0.45).addScaledVector(out, 0.2).normalize(),
          shade: [0.12, 1],
        });
      }
    }
  };

  twig(vec(), vec(0, 0, 1), 1, plan.rows, 1);
  for (let i = 0; i < plan.sides; i++) {
    const t = 0.16 + (0.62 * i) / plan.sides, m = i % 2 ? 1 : -1;
    twig(vec(0, -DROOP * t * t, t), vec(m * 0.72, 0.02, 0.69).normalize(), 0.46 * (1 - t * 0.55), plan.sideRows, 0.85);
  }
  // In a mixed order, so that drawing only the first part of the list thins the frond evenly.
  for (let i = needles.length - 1; i > 0; i--) {
    const j = Math.floor(roll(0, i + 1));
    [needles[i], needles[j]] = [needles[j]!, needles[i]!];
  }

  const corners: number[] = [], ball = new THREE.Sphere();
  for (const s of [...stems, ...needles]) {
    [s.a, s.b, s.tip].forEach((p, i) => {
      const off = s.off.clone().multiplyScalar([1, -1, 0][i]! / OFF);
      corners.push(pair(p.x / LOCAL, p.y / LOCAL), pair(p.z / LOCAL, off.x), pair(off.y, off.z), wayAndShade(s.n, s.shade[i === 2 ? 1 : 0]));
    });
  }
  ball.setFromPoints([...stems, ...needles].flatMap((s) => [s.a, s.b, s.tip]));
  return { corners: new THREE.BufferAttribute(new Uint32Array(corners), 4), ball, stems: stems.length, needles: needles.length, full: plan.full, least: plan.least };
}

// Lit in each corner, because a needle is thinner than a pixel or two.
const material = new THREE.ShaderMaterial({
  uniforms: { ...air, uWide: { value: 1 }, uBends: { value: null as THREE.Texture | null }, uFirst: { value: -1 }, uLeaning: { value: false } },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    ${AIR}
    vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    attribute uvec4 aCorner, iPlace, iTurn, iLight;
    uniform float uWide;
    uniform sampler2D uBends;
    uniform int uFirst; // where its twigs begin in the picture of those that are bent, or -1
    uniform bool uLeaning;
    varying vec3 vC;
    void main() {
      // Unpacked in the order in which they are packed below.
      vec2 a = unpackSnorm2x16(aCorner.x), b = unpackSnorm2x16(aCorner.y), c1 = unpackSnorm2x16(aCorner.z);
      vec3 at = vec3(a, b.x) * ${LOCAL.toFixed(1)}, aside = vec3(b.y, c1) * ${OFF};
      vec2 fold = vec2(aCorner.w & 4095u, (aCorner.w >> 12) & 4095u) / 2047.5 - 1.0;
      vec3 normal1 = vec3(fold, 1.0 - abs(fold.x) - abs(fold.y));
      if (normal1.z < 0.0) normal1.xy = (1.0 - abs(fold.yx)) * vec2(fold.x < 0.0 ? -1.0 : 1.0, fold.y < 0.0 ? -1.0 : 1.0);
      float tip = float(aCorner.w >> 24) / 255.0;
      vec2 more = unpackHalf2x16(iLight.w), gb = unpackHalf2x16(iLight.y), last = unpackSnorm2x16(iTurn.w);
      vec3 middle = uintBitsToFloat(iPlace.xyz), toward = vec3(unpackSnorm2x16(iTurn.z), last.x);
      vec4 turn = vec4(unpackSnorm2x16(iTurn.x), unpackSnorm2x16(iTurn.y));
      vec3 always = vec3(unpackHalf2x16(iLight.x), gb.x), late = vec3(gb.y, unpackHalf2x16(iLight.z));
      float size = uintBitsToFloat(iPlace.w), when = more.x, chance = more.y, frost = last.y;

      float out1 = at.z, stem = step(tip, 0.1);
      vec3 root = middle + turned(turn, at) * size;
      // What stands before the star thins away instead of turning to dots.
      float thin = uLeaning ? clearOfLeaning(root) : clearOf(root);
      // Never thinner than two pixels, or a needle far away breaks up into dots.
      float least = distance(root, uEye) / (uPixels * max(length(aside) * size, 0.00001));
      vec3 p = middle + turned(turn, at + aside * max(mix(uWide, min(uWide, 1.4), stem), least) * thin) * size, w = p;
      w += vec3(sin(uTime * 0.9 + chance * 6.3 + p.x * 0.2), 0.7 * sin(uTime * 0.7 + chance * 11.0), cos(uTime * 0.8 + chance * 8.0)) * 0.09 * out1 * out1;
      if (uFirst >= 0) {
        int k = uFirst + gl_InstanceID;
        vec4 bend = texelFetch(uBends, ivec2(k % ${ROW}, k / ${ROW}), 0);
        w += bend.xyz * out1 * out1 + vec3(0.0, bend.w, 0.0);
      }
      vec3 push = w - uStar;
      w += normalize(push + vec3(0.0, 0.01, 0.0)) * 0.22 * smoothstep(3.2, 0.2, dot(push, push)) * out1;
      vec3 n = normalize(turned(turn, normal1));
      vec3 c = mix(vec3(0.010, 0.040, 0.030), mix(vec3(0.045, 0.165, 0.075), vec3(0.030, 0.140, 0.105), chance), tip);
      c = mix(c, vec3(0.50, 0.60, 0.72), frost * smoothstep(0.1, 0.9, n.y) * smoothstep(0.25, 1.0, tip));
      vec3 later = late * reached(when);
      vec3 light = night(n) + always * (0.45 + 0.55 * max(n.y, 0.0)) + later * (0.36 + 0.64 * max(dot(n, toward), 0.0)) + starlight(p, n, 0.5) * 1.25;
      light += (later + always) * 0.55 * pow(max(dot(normalize(p - uEye), toward), 0.0), 3.0);
      vC = throughAir(c * light * mix(0.38, 1.0, smoothstep(0.0, 0.7, tip)) * 1.55, p);
      gl_Position = thin < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`,
  fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }',
});

type Numbers = Record<'iPlace' | 'iTurn' | 'iLight', Uint32Array>;
type Group = { frond: Frond; numbers: Numbers; ball: THREE.Sphere; mesh: THREE.Mesh };
export type Needles = {
  plant(twigs: Twig[], kind: FrondKind, reach?: 'beside' | 'leaning'): THREE.Object3D | null; // reach: these can be brushed aside, because they grow beside a way or lean in over it
  gather(): THREE.Group; // everything planted so far once more, in few pieces for the view from far away
  choose(): void; // before every picture: what is drawn group by group from here, and what as one
};

export function createNeedles(lamps: Lamps, sway: Sway): Needles {
  material.uniforms.uBends!.value = sway.picture;
  const chance = dice(77), { roll } = chance;
  const fronds = Object.fromEntries(Object.entries(PLANS).map(([kind, plan]) => [kind, makeFrond(plan, chance)])) as Record<FrondKind, Frond>;
  const planted: Group[] = [], cells: { whole: THREE.Mesh; groups: Group[] }[] = [];

  // One group of twigs that lie close together. The further away it is, the fewer and the wider its needles.
  const plant: Needles['plant'] = (twigs, kind, reach) => {
    if (!twigs.length) return null;
    let first = -1;
    const frond = fronds[kind], places: number[] = [], turns: number[] = [], lights: number[] = [];
    const turn = new THREE.Quaternion(), basis = new THREE.Matrix4(), lean = new THREE.Matrix4(), x = vec(), y = vec(), z = vec(), middle = vec(), one = new THREE.Sphere(), ball = new THREE.Sphere().makeEmpty();
    for (const { p, way, size, frost, lean: turned = roll(-0.45, 0.45) } of twigs) {
      z.copy(way).normalize();
      x.crossVectors(UP, z).normalize();
      y.crossVectors(z, x);
      turn.setFromRotationMatrix(basis.makeBasis(x, y, z).multiply(lean.makeRotationZ(turned)));
      if (reach) {
        const rod = sway.add(p, z, y.applyAxisAngle(z, turned), size);
        if (first < 0) first = rod;
      }
      ball.union(one.copy(frond.ball).applyMatrix4(basis.compose(p, turn, middle.setScalar(size))));
      const { always, later, toward, when } = lamps.at(middle.copy(p).addScaledVector(z, size * 0.55));
      places.push(p.x, p.y, p.z, size);
      turns.push(pair(turn.x, turn.y), pair(turn.z, turn.w), pair(toward.x, toward.y), pair(toward.z, frost));
      lights.push(halves(always[0], always[1]), halves(always[2], later[0]), halves(later[1], later[2]), halves(Math.min(when, 6e4), roll()));
    }
    const numbers = { iPlace: new Uint32Array(new Float32Array(places).buffer), iTurn: new Uint32Array(turns), iLight: new Uint32Array(lights) };
    const mesh = drawn(frond, numbers, ball, () => Math.min(1, partOf(frond, ball) * (reach === 'leaning' ? DENSER : 1)), () => (first >= 0 && sway.bent(first, twigs.length) ? first : -1), reach === 'leaning');
    planted.push({ frond, numbers, ball, mesh });
    return mesh;
  };

  const gather: Needles['gather'] = () => {
    const near = new Map<string, Group[]>(), root = new THREE.Group();
    for (const group of planted) {
      const { x, y, z } = group.ball.center, name = [group.frond.needles, ...[x, y, z].map((v) => Math.floor(v / CELL))].join(' ');
      near.set(name, [...(near.get(name) ?? []), group]);
    }
    for (const groups of near.values()) {
      const { frond, numbers } = groups[0]!, ball = groups.reduce((all, group) => all.union(group.ball), new THREE.Sphere().makeEmpty());
      const all = Object.fromEntries(Object.keys(numbers).map((name) => [name, joined(groups.map((group) => group.numbers[name as keyof Numbers]))])) as Numbers;
      const whole = drawn(frond, all, ball, () => frond.least);
      whole.visible = false; // until choose() says so, or everything would be drawn twice
      cells.push({ whole, groups });
      root.add(whole);
    }
    return root;
  };

  const choose: Needles['choose'] = () => {
    for (const { whole, groups } of cells) {
      whole.visible = groups.every(({ frond, ball }) => partOf(frond, ball) === frond.least);
      for (const { mesh } of groups) mesh.visible = !whole.visible;
    }
  };
  return { plant, gather, choose };
}

// How much of its needles a group shows from here. From a certain distance on it is always the least.
function partOf(frond: Frond, { center, radius }: THREE.Sphere): number {
  const away = Math.max(0.1, center.distanceTo(air.uEye.value) - radius * 0.7);
  return clamp(((frond.full * detail.share) / away) ** 1.4, frond.least, 1);
}

function drawn(frond: Frond, numbers: Numbers, ball: THREE.Sphere, partNow: () => number, bentNow: () => number = () => -1, leaning = false): THREE.Mesh {
  const shape = new THREE.InstancedBufferGeometry(), mesh = new THREE.Mesh(shape, material);
  shape.setAttribute('aCorner', frond.corners);
  for (const [name, list] of Object.entries(numbers)) shape.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4));
  shape.instanceCount = numbers.iPlace.length / 4;
  shape.boundingSphere = ball;
  mesh.onBeforeRender = () => {
    const part = partNow() * (0.45 + 0.55 * detail.share);
    material.uniforms.uWide!.value = Math.min(3.4, part ** -0.72);
    material.uniforms.uFirst!.value = bentNow();
    material.uniforms.uLeaning!.value = leaning;
    material.uniformsNeedUpdate = true;
    const stems = part < 0.4 ? Math.round(frond.stems * 1.25 * part) : frond.stems;
    shape.setDrawRange(0, 3 * (stems + Math.round(frond.needles * part)));
  };
  return mesh;
}

function joined(parts: Uint32Array[]): Uint32Array {
  const whole = new Uint32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
