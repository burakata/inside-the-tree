// Glass baubles that mirror the tree, and the star in them. The large ones hang still. The small ones swing when they are touched.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Vec } from '../rules/ground.ts';
import type { Bauble as Hung, Swing } from '../rules/touch.ts';
import type { Lamps } from './lamps.ts';
import { detail } from './needles.ts';
import { AIR, air, FREE, solid } from './shade.ts';
import { dice, join, paint, UP, vec } from './shapes.ts';
import { trunkRadius, type Tree } from './tree.ts';

type Large = { p: THREE.Vector3; r: number; colour: string; cord: number };
type Small = Hung & { colour: string; turn: number };
export type Baubles = {
  small: Hung[]; // those that hang from `place.branches` first, in the same order, and then those on the tree
  /** Puts one of the small ones where it swings to. hook: where it hangs from just now. */
  hang(i: number, swing: Pick<Swing, 'x' | 'z'>, hook: Vec): void;
  build(lamps: Lamps): THREE.Group;
  glow(glows: number[]): void;
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, without: THREE.Object3D[]): void;
};

const COLOURS = ['#ff1c22', '#ffb02e', '#2f8cff', '#19b88a', '#ff5a8a', '#e8e4ff', '#ff6a1c'];
export const LARGE = ['#ff1c22', '#19b88a', '#ffb02e', '#ff5a8a', '#2f8cff', '#ff1c22', '#ffb02e', '#ff1c22']; // the colours of the large ones, in the order of the place
const NEAR = ['#2f8cff', '#ff2a3c', '#e8e4ff', '#9a5cff', '#ff5a8a', '#3fc6e8']; // of those the star can touch: neither green nor yellow, like two of the child's buttons
const MIRROR = 256, REST = 10; // one side of the mirror picture is renewed every REST frames, because that frame takes longer
const RING = 1.36; // the cord begins so far above the middle, for a bauble of size 1

export function createBaubles({ ground, high, ride, branches }: Place, tree: Tree): Baubles {
  const { roll, pick } = dice(55), way = ground.ways.flatMap((w) => w.points).concat(ground.pads.map((pad) => pad.at), ride.points);
  const own = high.flatMap(({ string }, i) => (string === undefined ? [i] : [])); // which of `high` they are
  const large: Large[] = own.map((i, k) => ({ p: vec(high[i]!.at.x, high[i]!.at.y, high[i]!.at.z), r: high[i]!.r, colour: LARGE[k]!, cord: high[i]!.r > 4 ? 24 : 18 }));
  const small: Small[] = [], middle = ({ hook, long }: Small) => vec(hook.x, hook.y - long, hook.z);
  for (let tries = 0; tries < 500 && small.length < 44; tries++) {
    const step = pick(pick(tree.boughs).steps.slice(8, 25)), r = roll(0.9, 2.3), cord = roll(0.8, 2.2), p = step.p.clone().add(vec(0, -r * RING - cord, 0));
    const free = way.every((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > r + 4) && large.every((b) => b.p.distanceTo(p) > r + b.r + 1) && small.every((b) => middle(b).distanceTo(p) > r + b.r + 1);
    if (free && Math.hypot(p.x, p.z) > trunkRadius(p.y) + r + 1) small.push({ hook: step.p, long: r * RING + cord, r, colour: pick(COLOURS), turn: 0 });
  }
  small.unshift(...branches.flatMap(({ to, bauble }) => (bauble ? [{ hook: to, ...bauble }] : [])).map((bauble, i) => ({ ...bauble, colour: NEAR[i % NEAR.length]!, turn: 0 })));
  for (const bauble of small) bauble.turn = roll(0, 6);

  const picture = new THREE.WebGLCubeRenderTarget(MIRROR, { type: THREE.HalfFloatType }), cube = new THREE.CubeCamera(0.3, 260, picture);
  const hidden: THREE.Object3D[] = [], inside = new THREE.InstancedBufferAttribute(new Float32Array(large.length), 1);
  let nearest: Large | null = null, side = 0, frame = 0, swinging: THREE.InstancedMesh | null = null;
  const down = vec(), unit = vec(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), place = new THREE.Matrix4();
  cube.matrixAutoUpdate = true;

  const hang: Baubles['hang'] = (i, { x, z }, hook) => {
    const { long, r, turn: own1 } = small[i]!;
    down.set(x, -Math.sqrt(Math.max(long * long - x * x - z * z, 0)), z);
    turn.setFromUnitVectors(DOWN, unit.copy(down).divideScalar(long)).multiply(spin.setFromAxisAngle(UP, own1));
    swinging!.setMatrixAt(i, place.compose(down.add(unit.set(hook.x, hook.y, hook.z)), turn, unit.setScalar(r)));
    swinging!.instanceMatrix.needsUpdate = true;
  };

  return {
    small,
    hang,
    build(lamps) {
      const root = new THREE.Group(), metal = new THREE.Mesh(lamps.bake(join(large.flatMap(fittings))), solid('gold'));
      // The small ones are one piece each with their ring and their cord, because these swing with them.
      const ball = paint(new THREE.SphereGeometry(1, 24, 17), GLASS), cord = paint(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, RING + 0.5, 0), CORD);
      swinging = drawGlass(small, join([ball, ...ringOf(1), cord]), glassMaterial(picture.texture, true));
      swinging.geometry.setAttribute('iCord', new THREE.InstancedBufferAttribute(Float32Array.from(small.flatMap(({ long, r }) => [long / r - RING, 0.025 / r])), 2));
      swinging.frustumCulled = false;
      swinging.renderOrder = FREE; // they fade
      const still = drawGlass(large, paint(new THREE.SphereGeometry(1, 56, 39), GLASS), glassMaterial(picture.texture, false));
      still.geometry.setAttribute('iGlow', inside);
      large.forEach(({ p, r }, i) => still.setMatrixAt(i, place.compose(p, turn.setFromEuler(new THREE.Euler(roll(-0.15, 0.15), roll(0, 6), roll(-0.15, 0.15))), vec(r, r, r))));
      still.computeBoundingSphere();
      small.forEach(({ hook }, i) => hang(i, { x: 0, z: 0 }, hook));
      hidden.push(still, swinging, metal);
      root.add(...hidden);
      return root;
    },
    // How brightly each of `high` shines. The large ones shine from inside.
    glow(glows) {
      own.forEach((i, k) => inside.setX(k, glows[i]!));
      inside.needsUpdate = true;
    },
    // Looks round from the nearest large bauble in view, one side of six at a time.
    reflect(renderer, scene, camera, without) {
      const eye = camera.position, ahead1 = camera.getWorldDirection(vec()), inView = large.filter(({ p, r }) => vec().subVectors(p, eye).dot(ahead1) > -r);
      if (!inView.length) return;
      const now = inView.reduce((a, b) => (a.p.distanceToSquared(eye) < b.p.distanceToSquared(eye) ? a : b));
      const all = now !== nearest && !nearest;
      nearest = now;
      if (!all && frame++ % REST) return;
      if (cube.coordinateSystem !== renderer.coordinateSystem) { // points the six cameras, once
        cube.coordinateSystem = renderer.coordinateSystem;
        cube.updateCoordinateSystem();
      }
      const target = renderer.getRenderTarget(), share = detail.share, away = [...hidden, ...without]; // the glass draws the star itself
      cube.position.copy(now.p);
      cube.updateMatrixWorld(true);
      air.uEye.value.copy(now.p);
      detail.share = 0.12;
      for (const thing of away) thing.visible = false;
      for (let i = 0; i < (all ? 6 : 1); i++) {
        renderer.setRenderTarget(picture, side);
        renderer.render(scene, cube.children[side] as THREE.PerspectiveCamera);
        side = (side + 1) % 6;
      }
      for (const thing of away) thing.visible = true;
      detail.share = share;
      air.uEye.value.copy(eye);
      renderer.setRenderTarget(target);
    },
  };

  function drawGlass(list: { colour: string }[], shape: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
    const colours = new Float32Array(list.length * 3);
    list.forEach(({ colour }, i) => new THREE.Color(colour).toArray(colours, i * 3));
    shape.setAttribute('iColour', new THREE.InstancedBufferAttribute(colours, 3));
    return new THREE.InstancedMesh(shape, material, list.length);
  }
}

// What a corner is of, told by its colour.
const GLASS = '#f00', METAL = '#000', CORD = '#0f0';
const DOWN = vec(0, -1, 0);

const ringOf = (r: number): THREE.BufferGeometry[] => [new THREE.CylinderGeometry(0.195, 0.215, 0.2, 16).scale(r, r, r).translate(0, r * 1.05, 0), new THREE.TorusGeometry(0.13 * r, 0.03 * r, 8, 18).translate(0, r * 1.26, 0)].map((g) => paint(g, METAL));
const fittings = ({ p, r, cord }: Large): THREE.BufferGeometry[] =>
  [...ringOf(r), new THREE.CylinderGeometry(0.025, 0.025, cord, 5).translate(0, r * RING + cord / 2, 0)].map((g) => paint(g.translate(p.x, p.y, p.z), '#fff'));

/** `fades`: whether one that hangs between the eye and the star is not to be seen. */
const glassMaterial = (picture: THREE.CubeTexture, fades: boolean) => new THREE.ShaderMaterial({
  transparent: fades,
  uniforms: { ...air, uMirror: { value: picture }, uFades: { value: fades ? 1 : 0 } },
  vertexShader: /* glsl */ `
    ${AIR}
    attribute vec3 color, iColour;
    attribute vec2 iCord; // how long it is and how thick, for a bauble of size 1
    attribute float iGlow;
    uniform float uFades;
    varying vec3 vN, vP, vColour;
    varying vec2 vUv;
    varying float vSize, vGlow, vGlass, vShown;
    void main() {
      vGlow = iGlow;
      vGlass = color.r;
      vShown = mix(1.0, clearOfLeaning(instanceMatrix[3].xyz), uFades);
      vec3 at = color.g > 0.5 ? vec3(position.x * iCord.y, ${RING} + (position.y - ${RING}) * iCord.x, position.z * iCord.y) : position;
      vec4 w = modelMatrix * instanceMatrix * vec4(at, 1.0);
      vP = w.xyz;
      vN = mat3(instanceMatrix) * normal;
      vColour = iColour;
      vUv = uv;
      vSize = length(instanceMatrix[0].xyz);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform samplerCube uMirror;
    varying vec3 vN, vP, vColour;
    varying vec2 vUv;
    varying float vSize, vGlow, vGlass, vShown;
    // The star as it is mirrored: found by following the ray, so it is always sharp.
    vec2 star(vec3 r, vec3 to) {
      float far = length(to);
      vec3 z = to / far, x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x);
      float ahead = dot(r, z);
      if (ahead <= 0.0) return vec2(0.0);
      vec2 h = vec2(dot(r, x), dot(r, y)) / max(ahead, 0.01) * far * 1.25;
      float away = length(h), outline = 0.62 + 0.24 * cos(atan(h.x, h.y) * 5.0);
      return vec2(smoothstep(0.10, -0.10, away - outline), 0.55 / (1.0 + away * away * 2.2));
    }
    void main() {
      if (vShown < 0.01) discard;
      vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n);
      if (vGlass < 0.5) { // brass, in the light of the bulbs round about
        vec3 brass = mix(vec3(0.30, 0.10, 0.015), vec3(1.0, 0.62, 0.20), smoothstep(-0.25, 0.75, r.y + 0.25 * sin(r.x * 5.0 + r.z * 3.0))) * 1.5;
        gl_FragColor = vec4(throughAir(brass * (vec3(0.16, 0.11, 0.07) + night(n) + starlight(vP, n, 0.4)), vP), vShown);
        return;
      }
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 seen = min(textureCube(uMirror, r).rgb, vec3(9.0)), tint = mix(vColour, vec3(1.0), 0.10 + rim * 0.65);
      vec3 c = vColour * (0.035 + night(n) * 0.40 + starlight(vP, n, 0.15) * 0.22) + seen * tint * (0.95 + rim * 0.6);
      vec2 me = star(r, uStar + vec3(0.0, 0.2, 0.0) - vP);
      c = mix(c, vec3(1.0, 0.62, 0.20) * 1.7 * mix(vColour, vec3(1.0), 0.55), me.x) + vec3(1.0, 0.6, 0.25) * tint * me.y * uPower;
      c += tint * pow(max(dot(r, MOON), 0.0), 60.0) * 1.6;
      // The light the robin has woken in it: hot in the middle, deep in colour towards the rim.
      float deep = max(dot(n, v), 0.0);
      c = c * (1.0 - 0.45 * min(vGlow, 1.0)) + vGlow * (vColour * (0.35 + 1.5 * deep * deep) + vec3(1.0, 0.62, 0.28) * 1.5 * pow(deep, 7.0));
      // Two rings and a wave of gold glitter round the middle.
      float y = vUv.y, line = smoothstep(0.012, 0.004, abs(y - 0.60)) + smoothstep(0.012, 0.004, abs(y - 0.40)) + smoothstep(0.018, 0.006, abs(y - 0.5 - 0.06 * sin(vUv.x * 75.4)));
      // Grains of the same size on every bauble, and round, or a large one looks like a mosaic.
      vec2 grains = vUv * vec2(240.0, 120.0) * vSize, cell = floor(grains);
      float grain = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5), round1 = smoothstep(0.5, 0.25, length(grains - cell - 0.5));
      vec3 gold = vec3(1.0, 0.72, 0.30) * (night(n) * 1.6 + starlight(vP, n, 0.4) + round1 * pow(max(0.0, sin(grain * 90.0 + dot(v, vec3(19.0, 27.0, 13.0)))), 16.0) * (0.9 + seen * 2.0));
      gl_FragColor = vec4(throughAir(mix(c, gold, min(line, 1.0) * 0.85), vP), vShown);
    }`,
});
