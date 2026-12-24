// Everything too far away to walk to: the outermost boughs and the dark living room beyond them.
// It is painted once, while loading, on the inside of a box round the whole world. And the air in between.
import * as THREE from 'three';
import { uPixels } from './bulbs.ts';
import type { Needles, Twig } from './needles.ts';
import { AIR, air } from './shade.ts';
import { dice, UP, vec } from './shapes.ts';
import { round } from './tree.ts';

const MIDDLE = vec(0, 8, 0);

export function createRoom(renderer: THREE.WebGLRenderer, needles: Needles): THREE.Group {
  const root = new THREE.Group(), outside = new THREE.Scene();
  outside.add(livingRoom(), ...outerBoughs(needles));
  root.add(painted(renderer, outside), glitter(), ...moonbeams());
  return root;
}

function outerBoughs(needles: Needles): THREE.Object3D[] {
  const { roll } = dice(31), PARTS = 26, drawn: THREE.Object3D[] = [];
  for (let n = 0; n < 110; n++) {
    const degrees = roll(0, 360), y = roll(-70, 110), long = roll(45, 80), from = roll(130, 175), turn = roll(-22, 22), twigs: Twig[] = [];
    const points = Array.from({ length: PARTS + 1 }, (_, i) => {
      const k = i / PARTS;
      return round(degrees + turn * k, from - long * k * 0.62, y - 9 * k * k + long * 0.16 * k);
    });
    for (let k = 1; k < PARTS; k += 1.15) {
      const i = Math.floor(k), p = points[i]!, along = points[Math.min(PARTS, i + 1)]!.clone().sub(points[i - 1]!).normalize(), side = along.clone().cross(UP).normalize();
      for (const m of [-1, 1]) twigs.push({ p, way: side.clone().multiplyScalar(m).addScaledVector(along, roll(0.5, 1)).add(vec(0, roll(-0.5, 0.2), 0)), size: roll(10, 15) * (1 - k / 34), frost: roll(0, 0.4) });
    }
    drawn.push(needles.plant(twigs, 'far')!);
  }
  return drawn;
}

// The room: the window with the moon, the fireplace with the stockings, a lamp by the armchair.
function livingRoom(): THREE.Mesh {
  return new THREE.Mesh(new THREE.SphereGeometry(330, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: air,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: /* glsl */ `
      ${AIR}
      varying vec3 vWay;
      float box(vec2 q, vec2 half1, float soft) { vec2 a = smoothstep(half1 + soft, half1 - soft, abs(q)); return a.x * a.y; }
      void window(inout vec3 c, float a, float e, float at1, float side) {
        vec2 q = vec2(a - at1, e - 0.24);
        q.x = mod(q.x + 3.14159, 6.28318) - 3.14159;
        vec2 half1 = vec2(0.30, 0.46), bar = abs(fract(q / half1 * vec2(1.0, 1.5) * 0.5 + 0.5) - 0.5);
        float glass = box(q, half1, 0.02) * smoothstep(0.015, 0.05, bar.x) * smoothstep(0.02, 0.07, bar.y);
        vec3 night1 = mix(vec3(0.016, 0.044, 0.105), vec3(0.008, 0.020, 0.058), smoothstep(-0.30, 0.46, q.y));
        float moon = length(q - vec2(0.15 * side, 0.17));
        night1 += vec3(0.85, 0.92, 1.0) * (smoothstep(0.075, 0.062, moon) * 1.5 + 0.022 / (0.10 + moon * 3.0));
        night1 = mix(night1, vec3(0.034, 0.062, 0.122), smoothstep(0.02, -0.02, q.y + 0.24 + 0.05 * sin(q.x * 17.0) + 0.02 * sin(q.x * 41.0)));
        c = mix(c, night1, glass * 0.95) + vec3(0.010, 0.022, 0.050) * exp(-dot(q, q) * 4.0);
      }
      void fireplace(inout vec3 c, float a, float e) {
        vec2 h = vec2(a + 1.45, e + 0.24) * 1.75;
        vec3 was = c;
        float opening = smoothstep(0.27, 0.24, abs(h.x)) * smoothstep(-0.42, -0.38, h.y) * smoothstep(0.14, 0.08, h.y + h.x * h.x * 1.6);
        vec3 fire = mix(vec3(1.6, 0.75, 0.20), vec3(0.45, 0.07, 0.01), smoothstep(-0.40, 0.06, h.y + 0.05 * sin(h.x * 40.0)));
        c = mix(c, vec3(0.050, 0.022, 0.014), box(h - vec2(0.0, -0.08), vec2(0.44, 0.40), 0.02));
        c = mix(c, vec3(0.13, 0.055, 0.025), box(h - vec2(0.0, 0.32), vec2(0.535, 0.04), 0.012));
        c = mix(c, fire, opening);
        for (int i = 0; i < 4; i++) {
          float x = -0.36 + float(i) * 0.24;
          vec2 k = h - vec2(x, 0.17), candle = h - vec2(-0.42 + float(i) * 0.28, 0.41);
          vec3 wool = i == 0 || i == 2 ? vec3(0.34, 0.018, 0.02) : vec3(0.02, 0.13, 0.07);
          c = mix(c, wool, max(box(k, vec2(0.04, 0.10), 0.006), box(k - vec2(0.03, -0.085), vec2(0.065, 0.03), 0.01)));
          c = mix(c, vec3(0.45, 0.38, 0.30), box(k - vec2(0.0, 0.10), vec2(0.045, 0.017), 0.005));
          c += vec3(1.0, 0.62, 0.20) * smoothstep(0.022, 0.008, length(candle * vec2(1.4, 1.0))) * 1.6;
        }
        vec2 g = h + vec2(0.0, 0.15);
        c = mix(was, c + vec3(1.0, 0.36, 0.09) * exp(-dot(g, g) * 3.0) * 0.16, 0.6);
      }
      void main() {
        vec3 d = normalize(vWay), c = airColour(d) * 0.8;
        float a = atan(d.z, d.x), e = d.y / length(d.xz);
        window(c, a, e, -2.50, 1.0);
        window(c, a, e, 0.85, -1.0);
        fireplace(c, a, e);
        vec2 lamp = vec2(a - 2.35, e + 0.10);
        c += vec3(1.0, 0.62, 0.26) * (exp(-dot(lamp, lamp) * 14.0) * 0.09 + smoothstep(0.12, 0.05, length(lamp * vec2(1.0, 1.5))) * 0.55);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
}

// Takes six pictures from the middle of the tree and shows them far behind everything else.
function painted(renderer: THREE.WebGLRenderer, outside: THREE.Scene): THREE.Mesh {
  const picture = new THREE.WebGLCubeRenderTarget(896, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const camera = new THREE.CubeCamera(1, 700, picture);
  camera.position.copy(MIDDLE);
  const was = { eye: air.uEye.value.clone(), star: air.uStar.value.clone() };
  air.uEye.value.copy(MIDDLE);
  air.uStar.value.set(0, -900, 0);
  camera.update(renderer, outside);
  air.uEye.value.copy(was.eye);
  air.uStar.value.copy(was.star);
  outside.traverse((thing) => { if (thing instanceof THREE.InstancedMesh) thing.dispose(); });

  const far = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uFarAway: { value: picture.texture } },
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = (projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0)).xyww; }',
    fragmentShader: 'uniform samplerCube uFarAway; varying vec3 vWay; void main() { gl_FragColor = vec4(textureCube(uFarAway, vec3(-vWay.x, vWay.yz)).rgb, 1.0); }',
  }));
  far.renderOrder = 4; // last of the solid things, so that only what is still empty is filled
  far.frustumCulled = false;
  return far;
}

// Dust that shines in the air round the eye. It always fills the same box, which moves along.
function glitter(): THREE.Points {
  const COUNT = 1200, { roll } = dice(5), shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  shape.setAttribute('aChance', new THREE.BufferAttribute(Float32Array.from({ length: COUNT * 4 }, () => roll()), 4));
  const dust = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { ...air, uPixels },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${AIR}
      attribute vec4 aChance;
      uniform float uPixels;
      varying vec3 vC;
      void main() {
        vec3 box = vec3(38.0, 24.0, 38.0);
        vec3 p = aChance.xyz * box + vec3(sin(uTime * 0.23 + aChance.w * 40.0) * 1.4, -uTime * (0.16 + 0.3 * aChance.w), cos(uTime * 0.19 + aChance.w * 30.0) * 1.4);
        p = uEye + mod(p - uEye, box) - box * 0.5;
        vec4 e = viewMatrix * vec4(p, 1.0);
        vec3 near1 = uStar - p;
        float d = length(p - uEye), twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.0 + aChance.w * 3.0) + aChance.x * 60.0), 3.0);
        vC = mix(vec3(0.30, 0.45, 0.75), vec3(1.0, 0.72, 0.36), step(0.55, aChance.w)) * 0.5 + vec3(1.0, 0.65, 0.3) * 5.0 / (1.0 + dot(near1, near1) * 0.4);
        vC *= twinkle * smoothstep(19.0, 9.0, d) * smoothstep(0.5, 1.6, d);
        gl_Position = projectionMatrix * e;
        gl_PointSize = max(1.4, (0.04 + 0.05 * aChance.w * aChance.w) * uPixels / -e.z);
      }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC * smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0), 1.0); }',
  }));
  dust.frustumCulled = false;
  return dust;
}

function moonbeams(): THREE.Mesh[] {
  const beam = new THREE.ShaderMaterial({
    uniforms: air,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      ${AIR}
      varying vec2 vUv;
      varying vec3 vP;
      void main() {
        float x = 1.0 - abs(vUv.x * 2.0 - 1.0), d = distance(vP, uEye);
        float a = pow(max(x, 0.0), 1.6) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.75, vUv.y) * (0.75 + 0.25 * sin(vUv.x * 19.0 + uTime * 0.11) * sin(vUv.x * 7.0 - uTime * 0.07));
        gl_FragColor = vec4(vec3(0.20, 0.34, 0.62) * a * 0.12 * smoothstep(3.0, 14.0, d) * exp(-d * 0.007), 1.0);
      }`,
  });
  return [[62, 26, 22, 9, 0.3], [44, 27, 4, 7, 1.2], [20, 28, 26, 8, 2.1], [-34, 46, -20, 10, 1.8], [-62, 46, -4, 9, 0.6]].map(([x, y, z, wide, turn]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, 70), beam);
    m.rotation.set(0.34, turn!, 0.36, 'YXZ');
    m.position.set(x!, y!, z!);
    return m;
  });
}
