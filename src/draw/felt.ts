// What the robin and the mouse are sewn from: soft felt, with fluff at its edges that catches the light.
import * as THREE from 'three';
import { AIR } from './shade.ts';
import { clamp, lerp, paint, vec } from './shapes.ts';

const NECK = 0.1; // the height at which a head that looks round turns on its body

// `uv` says what the shader has to know: x is 1 for the lower beak, which opens, and y how much it shines.
export function part(g: THREE.BufferGeometry, colour: string, gloss = 0, lower = 0): THREE.BufferGeometry {
  const uv = Float32Array.from({ length: g.attributes.position!.count * 2 }, (_, i) => (i % 2 ? gloss : lower));
  return paint(g, colour).setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

type Three = [x: number, y: number, z: number];

/** About how far `p` is outside an egg, less than 0 inside it. */
export const egg = (p: THREE.Vector3, [x, y, z]: Three, [wide, high, long]: Three): number =>
  (Math.hypot((p.x - x) / wide, (p.y - y) / high, (p.z - z) / long) - 1) * Math.min(wide, high, long);

/** Two shapes grown together, with no edge where they meet. `soft`: how far round that place they are mixed. */
export function melted(a: number, b: number, soft: number): number {
  const k = clamp(0.5 + (a - b) / soft, 0, 1);
  return lerp(a, b, k) - 0.5 * soft * k * (1 - k);
}

/** A stuffed body: from its middle outwards in every direction until it ends. */
export function plush(middle: THREE.Vector3, outside: (p: THREE.Vector3) => number, round = 72): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, round, Math.round(round * 0.75)), at = g.attributes.position!, way = vec(), p = vec();
  for (let i = 0; i < at.count; i++) {
    way.fromBufferAttribute(at, i);
    let far = 0;
    for (let k = 0; k < 40; k++) far -= outside(p.copy(way).multiplyScalar(far).add(middle)) * 0.8;
    p.copy(way).multiplyScalar(far).add(middle);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  smoothSeam(g);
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

export const felt = (uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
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
