// Small loose things made of light and dust: the haze round something, a burst that flies apart, steam that rises.
import * as THREE from 'three';
import { AIR, air, GLOWS } from './shade.ts';
import { dice } from './shapes.ts';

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

function points(count: number, uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string, adds: boolean): THREE.Points {
  const { roll } = dice(count), shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  shape.setAttribute('aChance', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, () => roll()), 4));
  const made = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { ...air, ...uniforms }, transparent: true, depthWrite: false, blending: adds ? THREE.AdditiveBlending : THREE.NormalBlending,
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
    }`, 'void main() { gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.5, length(gl_PointCoord - 0.5) * 2.0)); }', false);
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
      }`, 'void main() { float k = max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0); gl_FragColor = vec4(vC.rgb, vC.a * k * k * 2.0); }', false),
  };
}
