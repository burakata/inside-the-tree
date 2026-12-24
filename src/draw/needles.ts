// Fir needles. A frond is one twig with its needles; the tree is some thousands of copies of three of them.
import * as THREE from 'three';
import type { Lamps } from './lamps.ts';
import { AIR, air } from './shade.ts';
import { clamp, dice, UP, vec, type Dice } from './shapes.ts';

// How much is drawn. quality.ts changes `share` to suit the computer; mirrors draw with a small one.
export const detail = { share: 0.6 };

export type Twig = { p: THREE.Vector3; way: THREE.Vector3; size: number; frost: number };
type FrondPlan = { rows: number; sides: number; sideRows: number; wide: number; long: number; bits: number; full: number; least: number };
type Frond = { shape: THREE.BufferGeometry; stems: number; needles: number; full: number; least: number };

// `full` is how near, in metres, every needle is still drawn; `least` is the part of them that is drawn at any distance.
const PLANS = {
  close: { rows: 58, sides: 8, sideRows: 24, wide: 0.0046, long: 0.165, bits: 6, full: 6, least: 0.06 },
  near: { rows: 34, sides: 6, sideRows: 14, wide: 0.0075, long: 0.175, bits: 4, full: 9, least: 0.11 },
  far: { rows: 15, sides: 4, sideRows: 7, wide: 0.0135, long: 0.21, bits: 3, full: 13, least: 0.24 },
} satisfies Record<string, FrondPlan>;
export type FrondKind = keyof typeof PLANS;

const DROOP = 0.26; // a frond is one long and bends down towards its end

// Every needle is one thin triangle. Its width is kept apart (aOff), so that the shader can make it thinner or wider.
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

  const position: number[] = [], off: number[] = [], normal: number[] = [], tip: number[] = [];
  for (const s of [...stems, ...needles]) {
    position.push(...s.a.toArray(), ...s.b.toArray(), ...s.tip.toArray());
    off.push(s.off.x, s.off.y, s.off.z, -s.off.x, -s.off.y, -s.off.z, 0, 0, 0);
    for (let i = 0; i < 3; i++) normal.push(...s.n.toArray());
    tip.push(s.shade[0], s.shade[0], s.shade[1]);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  return { shape, stems: stems.length, needles: needles.length, full: plan.full, least: plan.least };
}

// Lit in each corner, because a needle is thinner than a pixel or two.
const material = new THREE.ShaderMaterial({
  uniforms: { ...air, uWide: { value: 1 } },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    ${AIR}
    attribute float aTip;
    attribute vec3 aOff, iAlways, iLater, iToward, iMore; // iMore: when it is lit, chance, frost
    uniform float uWide;
    varying vec3 vC;
    void main() {
      float out1 = position.z, stem = step(aTip, 0.1);
      vec3 root = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
      // What stands before the star thins away instead of turning to dots.
      float thin = clearOf(root);
      // Never thinner than two pixels, or a needle far away breaks up into dots.
      float least = distance(root, uEye) / (uPixels * max(length(aOff) * length(instanceMatrix[0].xyz), 0.00001));
      vec4 w = modelMatrix * instanceMatrix * vec4(position + aOff * max(mix(uWide, min(uWide, 1.4), stem), least) * thin, 1.0);
      vec3 p = w.xyz;
      w.xyz += vec3(sin(uTime * 0.9 + iMore.y * 6.3 + p.x * 0.2), 0.7 * sin(uTime * 0.7 + iMore.y * 11.0), cos(uTime * 0.8 + iMore.y * 8.0)) * 0.09 * out1 * out1;
      vec3 push = p - uStar;
      w.xyz += normalize(push + vec3(0.0, 0.01, 0.0)) * 0.22 * smoothstep(3.2, 0.2, dot(push, push)) * out1;
      vec3 n = normalize(mat3(instanceMatrix) * normal);
      vec3 c = mix(vec3(0.010, 0.040, 0.030), mix(vec3(0.045, 0.165, 0.075), vec3(0.030, 0.140, 0.105), iMore.y), aTip);
      c = mix(c, vec3(0.50, 0.60, 0.72), iMore.z * smoothstep(0.1, 0.9, n.y) * smoothstep(0.25, 1.0, aTip));
      vec3 later = iLater * reached(iMore.x);
      vec3 light = night(n) + iAlways * (0.45 + 0.55 * max(n.y, 0.0)) + later * (0.36 + 0.64 * max(dot(n, iToward), 0.0)) + starlight(p, n, 0.5) * 1.25;
      light += (later + iAlways) * 0.55 * pow(max(dot(normalize(p - uEye), iToward), 0.0), 3.0);
      vC = throughAir(c * light * mix(0.38, 1.0, smoothstep(0.0, 0.7, aTip)) * 1.55, p);
      gl_Position = thin < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }',
});

export type Needles = { plant(twigs: Twig[], kind: FrondKind): THREE.Object3D | null };

export function createNeedles(lamps: Lamps): Needles {
  const chance = dice(77), { roll } = chance;
  const fronds = Object.fromEntries(Object.entries(PLANS).map(([kind, plan]) => [kind, makeFrond(plan, chance)])) as Record<FrondKind, Frond>;

  // One group of twigs that lie close together. The further away it is, the fewer and the wider its needles.
  const plant: Needles['plant'] = (twigs, kind) => {
    if (!twigs.length) return null;
    const frond = fronds[kind], count = twigs.length, shape = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(frond.shape.attributes)) shape.setAttribute(name, attribute);
    const values = { iAlways: new Float32Array(count * 3), iLater: new Float32Array(count * 3), iToward: new Float32Array(count * 3), iMore: new Float32Array(count * 3) };
    const mesh = new THREE.InstancedMesh(shape, material, count);
    const place = new THREE.Matrix4(), lean = new THREE.Matrix4(), x = vec(), y = vec(), z = vec(), middle = vec();
    twigs.forEach(({ p, way, size, frost }, i) => {
      z.copy(way).normalize();
      x.crossVectors(UP, z).normalize();
      y.crossVectors(z, x);
      place.makeBasis(x, y, z).multiply(lean.makeRotationZ(roll(-0.45, 0.45))).scale(middle.setScalar(size)).setPosition(p);
      mesh.setMatrixAt(i, place);
      const glow = lamps.at(middle.copy(p).addScaledVector(z, size * 0.55));
      values.iAlways.set(glow.always, i * 3);
      values.iLater.set(glow.later, i * 3);
      glow.toward.toArray(values.iToward, i * 3);
      values.iMore.set([glow.when, roll(), frost], i * 3);
    });
    for (const [name, value] of Object.entries(values)) shape.setAttribute(name, new THREE.InstancedBufferAttribute(value, 3));
    mesh.computeBoundingSphere();
    const ball = mesh.boundingSphere!;
    mesh.onBeforeRender = () => {
      const away = Math.max(0.1, ball.center.distanceTo(air.uEye.value) - ball.radius * 0.7);
      const part = clamp(((frond.full * detail.share) / away) ** 1.4, frond.least, 1) * (0.45 + 0.55 * detail.share);
      material.uniforms.uWide!.value = Math.min(3.4, part ** -0.72);
      material.uniformsNeedUpdate = true;
      const stems = part < 0.4 ? Math.round(frond.stems * 0.5) : frond.stems;
      shape.setDrawRange(0, 3 * (stems + Math.round(frond.needles * part)));
    };
    return mesh;
  };
  return { plant };
}
