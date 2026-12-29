// Small loose things made of light and dust: the haze round something, a burst that flies apart, steam that rises.
import * as THREE from 'three';
import type { Vec } from '../rules/ground.ts';
import { AIR, air, GLOWS } from './shade.ts';
import { dice, vec } from './shapes.ts';

const FACES_THE_EYE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vec4 middle = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    gl_Position = projectionMatrix * (middle + vec4(position.xy * length(modelMatrix[0].xyz), 0.0, 0.0));
  }`;

/** A soft round haze. Its size is the scale of the mesh, its strength `power`. */
export function haze(colour: string): { mesh: THREE.Mesh; power: { value: number } } {
  const power = { value: 0 }, material = new THREE.ShaderMaterial({
    uniforms: { uPower: power, uColour: { value: new THREE.Color(colour) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: FACES_THE_EYE,
    fragmentShader: 'uniform float uPower; uniform vec3 uColour; varying vec2 vUv; void main() { float k = max(1.0 - length(vUv), 0.0); gl_FragColor = vec4(uColour * k * k * uPower, 1.0); }',
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.renderOrder = GLOWS;
  return { mesh, power };
}

function points(count: number, uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string): THREE.Points {
  const { roll } = dice(count), shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  shape.setAttribute('aChance', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, () => roll()), 4));
  const made = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { ...air, ...uniforms }, transparent: true, depthWrite: false,
    vertexShader: `${AIR} attribute vec4 aChance; varying vec4 vC; ${vertexShader}`, fragmentShader: `varying vec4 vC; ${fragmentShader}`,
  }));
  made.frustumCulled = false;
  made.renderOrder = GLOWS;
  return made;
}

/** Flakes or sparks that fly apart from one place and are gone after a second. */
export function burst(): { points: THREE.Points; at(p: THREE.Vector3, colour: string): void; show(dt: number): void } {
  const uAt = { value: new THREE.Vector3() }, uAge = { value: 9 }, uColour = { value: new THREE.Color() };
  const made = points(70, { uAt, uAge, uColour }, /* glsl */ `
    uniform vec3 uAt, uColour;
    uniform float uAge;
    void main() {
      float turn = aChance.x * 6.283, out1 = 0.5 + aChance.y * 1.9;
      vec3 way = vec3(cos(turn) * out1, 1.4 + aChance.z * 3.4, sin(turn) * out1);
      vec4 e = viewMatrix * vec4(uAt + way * uAge * (1.0 - 0.25 * uAge) - vec3(0.0, 3.4 * uAge * uAge, 0.0), 1.0);
      vC = vec4(uColour, smoothstep(1.15, 0.5, uAge));
      gl_Position = projectionMatrix * e;
      gl_PointSize = (0.07 + 0.12 * aChance.w) * uPixels / -e.z;
    }`, 'void main() { gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.5, length(gl_PointCoord - 0.5) * 2.0)); }');
  made.visible = false;
  return {
    points: made,
    at(p, colour) {
      uAt.value.copy(p);
      uColour.value.set(colour);
      uAge.value = 0;
    },
    show(dt) {
      uAge.value += dt;
      made.visible = uAge.value < 1.15;
    },
  };
}

/** Sparks that light up one after the other along a line, three times over. If it `ends` at something, they glitter round that. */
export function trail(): { points: THREE.Points; along(line: THREE.Vector3[], ends: boolean): void; show(dt: number): void } {
  const COUNT = 54, ROUND = 18, PACE = 9, LASTS = 5; // sparks, how many of them glitter round the end, metres a second, seconds
  const uAge = { value: LASTS }, { roll } = dice(12);
  const made = points(COUNT, { uAge }, /* glsl */ `
    attribute float aAfter;
    uniform float uAge;
    void main() {
      float since = uAge - aAfter, wave = mod(since, 1.6), shown = step(0.0, since) * smoothstep(${LASTS}.0, 4.2, uAge);
      float k = shown * smoothstep(0.0, 0.10, wave) * exp(-2.3 * wave) * (0.75 + 0.25 * sin(uTime * 21.0 + aChance.x * 40.0));
      vec4 e = viewMatrix * vec4(position + vec3(0.0, 0.10 * sin(uTime * 2.0 + aChance.y * 9.0), 0.0), 1.0);
      vC = vec4(mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.72, 0.22), aChance.z) * (2.0 + 3.5 * k), min(k * 1.6, 1.0));
      gl_Position = projectionMatrix * e;
      gl_PointSize = k < 0.01 ? 0.0 : (0.30 + 0.30 * aChance.w) * (0.5 + 0.5 * k) * uPixels / -e.z;
    }`, /* glsl */ `
    void main() {
      vec2 d = abs(gl_PointCoord - 0.5) * 2.0;
      float round1 = max(1.0 - length(d), 0.0), rays = max(1.0 - d.x * 7.0 - d.y, 0.0) + max(1.0 - d.y * 7.0 - d.x, 0.0);
      float core = smoothstep(0.62, 1.0, round1);
      gl_FragColor = vec4(mix(vC.rgb, vec3(6.0, 5.4, 4.0), core), min(round1 * round1 * 0.9 + rays, 1.0) * vC.a); // not only added light, or it would not be seen in front of snow
    }`);
  const at = made.geometry.attributes.position!, after = new THREE.BufferAttribute(new Float32Array(COUNT), 1);
  made.geometry.setAttribute('aAfter', after);
  made.visible = false;
  return {
    points: made,
    along(line, ends) {
      const curve = new THREE.CatmullRomCurve3(line), long = curve.getLength(), run = ends ? COUNT - ROUND : COUNT, p = vec();
      for (let i = 0; i < COUNT; i++) {
        const part = Math.min(i / (run - 1), 1);
        curve.getPointAt(part, p);
        if (i >= run) p.add(vec(roll(-1, 1), roll(-1, 1), roll(-1, 1)).normalize().multiplyScalar(roll(0.45, 0.95)));
        at.setXYZ(i, p.x, p.y, p.z);
        after.setX(i, (part * long) / PACE + (i >= run ? roll(0, 1.2) : 0));
      }
      at.needsUpdate = after.needsUpdate = true;
      uAge.value = 0;
    },
    show(dt) {
      uAge.value += dt;
      made.visible = uAge.value < LASTS;
    },
  };
}

/** Steam from a chimney. `power`: 0 for hardly any, 1 for an oven at work. */
export function steam(p: THREE.Vector3): { points: THREE.Points; power: { value: number } } {
  const power = { value: 0 };
  return {
    power,
    points: points(26, { uFrom: { value: p }, uSteam: power }, /* glsl */ `
      uniform vec3 uFrom;
      uniform float uSteam;
      void main() {
        float age = fract(uTime * 0.085 + aChance.x), high = age * (4.0 + 4.0 * uSteam);
        vec3 p = uFrom + vec3(sin(uTime * 0.4 + aChance.y * 9.0 + age * 3.0) * (0.15 + age * 0.9), high, cos(uTime * 0.33 + aChance.z * 9.0) * (0.1 + age * 0.7));
        vec4 e = viewMatrix * vec4(p, 1.0);
        float shown = smoothstep(0.0, 0.12, age) * smoothstep(1.0, 0.35, age) * (0.05 + 0.17 * uSteam) * step(aChance.w, 0.35 + uSteam);
        vC = vec4(mix(vec3(1.0, 0.72, 0.42) * (0.25 + 0.5 * uSteam), vec3(0.26, 0.33, 0.45), smoothstep(0.0, 0.7, age)), shown);
        gl_Position = projectionMatrix * e;
        gl_PointSize = (0.7 + age * 2.4) * uPixels / -e.z;
      }`, 'void main() { float k = max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0); gl_FragColor = vec4(vC.rgb, vC.a * k * k * 2.0); }'),
  };
}

// Specks that are thrown one by one and fly on by themselves. slows: each keeps e^-slows of its speed in a second.
function specks(count: number, lasts: number, falls: number, slows: number, vertexShader: string, fragmentShader: string): { points: THREE.Points; throws(p: Vec, way: Vec): void; show(dt: number): void } {
  const at = new Float32Array(count * 3), age = new Float32Array(count).fill(lasts), ways = Array.from({ length: count }, () => vec()), made = points(count, {}, `attribute float aAge; ${vertexShader}`, fragmentShader), { geometry } = made;
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
  let next = 0;
  made.visible = false;
  return {
    points: made,
    throws({ x, y, z }, way) {
      const i = next++ % count;
      age[i] = 0;
      at.set([x, y, z], i * 3);
      ways[i]!.set(way.x, way.y, way.z);
    },
    show(dt) {
      made.visible = false;
      for (let i = 0; i < count; i++) {
        if (age[i]! >= lasts) continue;
        made.visible = true;
        age[i]! += dt;
        const way = ways[i]!;
        way.y -= falls * dt;
        way.multiplyScalar(Math.exp(-slows * dt));
        at[i * 3]! += way.x * dt;
        at[i * 3 + 1]! += way.y * dt;
        at[i * 3 + 2]! += way.z * dt;
      }
      if (made.visible) geometry.attributes.position!.needsUpdate = geometry.attributes.aAge!.needsUpdate = true;
    },
  };
}

/** Golden dust that flies up behind something fast. `much`: from 0 to 1. */
export function dust(): { points: THREE.Points; show(from: THREE.Vector3, v: THREE.Vector3, much: number, dt: number): void } {
  const COUNT = 130, LASTS = 1.1, { roll } = dice(7);
  const { points: made, throws, show } = specks(COUNT, LASTS, 5, 0, /* glsl */ `
    void main() {
      vec4 e = viewMatrix * vec4(position, 1.0);
      float left = 1.0 - aAge / ${LASTS};
      vC = vec4(mix(vec3(1.0, 0.50, 0.10), vec3(1.0, 0.86, 0.55), aChance.x) * (1.6 + 2.6 * aChance.y), max(left, 0.0) * (0.55 + 0.45 * sin(uTime * 26.0 + aChance.z * 40.0)));
      gl_Position = projectionMatrix * e;
      gl_PointSize = left <= 0.0 ? 0.0 : min((0.04 + 0.07 * aChance.w) * uPixels / -e.z, uPixels * 0.012); // one close to the eye would be a disc
    }`, 'void main() { gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.35, length(gl_PointCoord - 0.5) * 2.0)); }');
  let due = 0;
  return {
    points: made,
    show(from, v, much, dt) {
      due = Math.min(due + (much * COUNT * dt) / LASTS, COUNT);
      for (; due >= 1; due--) {
        const back = roll(0, dt); // spread over what the shell has come since the last picture, or it would lie in heaps
        throws({ x: from.x - v.x * back + roll(-0.7, 0.7), y: from.y - v.y * back + roll(-0.2, 0.2), z: from.z - v.z * back + roll(-0.7, 0.7) }, { x: v.x * 0.25 + roll(-1.8, 1.8), y: roll(1, 4.4), z: v.z * 0.25 + roll(-1.8, 1.8) });
      }
      show(dt);
    },
  };
}

/** Fine snow in the air: it hangs there for a moment, spreads, and is gone. It lets through what is behind it, and none is drawn right before the eye. */
export function powder() {
  const LASTS = 1.3;
  return specks(220, LASTS, 3.2, 1.9, /* glsl */ `
    void main() {
      vec4 e = viewMatrix * vec4(position, 1.0);
      float old = aAge / ${LASTS};
      vec3 light = (night(vec3(0.0, 1.0, 0.0)) * 1.5 + starlight(position, vec3(0.0, 1.0, 0.0), 0.8) * 0.75 + 0.05) * vec3(0.90, 0.96, 1.05);
      vC = vec4(min(light, vec3(1.1)), (1.0 - old) * (0.28 + 0.40 * aChance.x) * smoothstep(1.2, 3.0, -e.z) * clearOf(position));
      gl_Position = projectionMatrix * e;
      gl_PointSize = old >= 1.0 ? 0.0 : (0.10 + 0.24 * aChance.w * aChance.w + 0.40 * old) * uPixels / -e.z;
    }`, 'void main() { float k = max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0); gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.0, 0.7, k)); }');
}
