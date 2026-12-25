// The small things to be found: how they hide, wait, fly to the star, go along with it and are given back.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Vec } from '../rules/ground.ts';
import type { Progress, Thing } from '../rules/wishes.ts';
import type { Star } from '../rules/star.ts';
import { SUGAR } from './folk.ts';
import type { Lamps } from './lamps.ts';
import { AIR, air, solid } from './shade.ts';
import { join, noise3, paint, vec } from './shapes.ts';
import { burst, haze } from './spark.ts';

const SNOW = '#dfeaf6', TOP_OF_CONE = 2.05;

type Button = { root: THREE.Group; glow: ReturnType<typeof haze>; at: THREE.Vector3; cover?: 'snow' | 'dark'; id: string; was: string; size: number };
// What the robin has to do with them: which one it would fly to now, which one it carries, which of `place.high` it is about to touch, where and how large.
export type Helper = { reaches: string | null; carries: string | null; wakes: number | null; beak: THREE.Vector3; near: number };
export type Things = { root: THREE.Group; show(progress: Progress, star: Star, helper: Helper, to: THREE.Vector3, since: number, dt: number): void };

/** Where a bird lands to get at it: on the snow, on the cone, or beside it when it lies open. */
export function landing({ id, at, cover }: Thing, { open }: Progress): Vec {
  const high = open.includes(id) || !cover ? (cover === 'dark' ? TOP_OF_CONE + 0.5 : 1.15) : cover === 'dark' ? TOP_OF_CONE + 0.2 : 1.15;
  return { x: at.x, y: at.y + high, z: at.z };
}

export function createThings(place: Place, lamps: Lamps): Things {
  const root = new THREE.Group(), puffs = burst(), heaps = new Map<string, THREE.Object3D>(), shape = sugarButton();
  const buttons: Button[] = place.things.map(({ id, at, cover }, i) => {
    const p = vec(at.x, at.y, at.z), figure = new THREE.Group(), glow = haze(SUGAR[i % SUGAR.length]!);
    figure.add(new THREE.Mesh(shape, sugar(SUGAR[i % SUGAR.length]!)));
    root.add(figure, glow.mesh);
    if (cover === 'snow') {
      // Lit where it lies, and then moved to its own middle, so that it shrinks where it is.
      const heap = new THREE.Mesh(lamps.bake(heapOfSnow(p)).translate(-p.x, -p.y, -p.z), solid('snow'));
      heap.position.copy(p);
      heaps.set(id, heap);
      root.add(heap);
    }
    if (cover === 'dark') root.add(new THREE.Mesh(lamps.bake(pineCone(p)), solid('plain')));
    return { root: figure, glow, at: p, cover, id, was: '', size: 0 };
  });
  root.add(puffs.points);
  const target = vec();

  return {
    root,
    show({ open, found, granted }, star, helper, to, since, dt) {
      const time = air.uTime.value;
      buttons.forEach((it, i) => {
        const wish = place.wishes.find((w) => w.needs.includes(it.id));
        const now = wish && granted.includes(wish.id) ? 'given' : helper.carries === it.id ? 'fetched' : found.includes(it.id) ? 'carried' : !it.cover || open.includes(it.id) ? 'free' : 'hidden';
        const first = !it.was;
        if (now !== it.was && !first && now !== 'given') puffs.at(it.root.position.clone(), now === 'free' && it.cover === 'snow' ? SNOW : '#ffd98a');
        it.was = now;

        let size = 1, power = 0.5, turn = time * 1.1 + i;
        if (now === 'hidden') {
          // An edge looks out of the snow. In the cone there is only a glimmer.
          const snow = it.cover === 'snow';
          target.copy(it.at).add(snow ? vec(0.18, 0.62, 0.1) : vec(0, 0.95, 0));
          [size, power, turn] = snow ? [0.8, 0.16, 0.6] : [0, 0.22 + 0.2 * Math.sin(time * 1.8), 0];
        } else if (now === 'free') {
          target.copy(it.at).add(vec(0, (it.cover === 'dark' ? TOP_OF_CONE + 0.35 : 1) + Math.sin(time * 2 + i) * 0.09, 0));
        } else if (now === 'fetched') {
          target.copy(helper.beak);
          [size, power, turn] = [0.55 * helper.near, 0.3 * helper.near, it.root.rotation.y];
        } else if (now === 'carried') {
          const round = time * 1.3 + (found.indexOf(it.id) * Math.PI * 2) / 3;
          target.set(star.p.x + Math.cos(round) * 0.95, star.p.y + 1.15 + Math.sin(round * 1.7) * 0.12, star.p.z + Math.sin(round) * 0.95);
          [size, power] = [0.4, 0.2];
        } else {
          target.copy(to);
          [size, power] = since > 0.75 ? [0, 0] : [0.25, 0.4];
        }
        if (helper.reaches === it.id) { // it calls: "send me the robin"
          power += 0.55 + 0.35 * Math.sin(time * 9);
          size *= 1.15;
        }
        const part = first || now === 'fetched' ? 1 : 1 - Math.exp(-(now === 'carried' ? 9 : 6) * dt);
        it.root.position.lerp(target, part);
        it.size += (size - it.size) * part;
        it.root.visible = it.size > 0.02;
        it.root.scale.setScalar(Math.max(it.size, 0.001));
        it.root.rotation.set(now === 'hidden' ? 0.35 : 0, turn, now === 'hidden' ? 0.5 : 0);
        it.glow.mesh.position.copy(it.root.position);
        it.glow.mesh.scale.setScalar(now === 'hidden' ? 3.4 : 1 + 2.6 * it.size);
        it.glow.power.value += (power - it.glow.power.value) * part;
        it.glow.mesh.visible = it.glow.power.value > 0.01;
      });
      for (const [id, heap] of heaps) {
        const gone = open.includes(id);
        heap.scale.setScalar(Math.max(0, heap.scale.x - (gone ? dt * 5 : 0)));
        heap.visible = heap.scale.x > 0.01;
      }
      puffs.show(dt);
    },
  };
}

// A round sweet with a rim and four holes, standing on its edge.
function sugarButton(): THREE.BufferGeometry {
  const half = [[0, 0.05], [0.24, 0.05], [0.28, 0.07], [0.33, 0.105], [0.39, 0.105], [0.43, 0.07], [0.445, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const side = (m: number) => paint(new THREE.LatheGeometry(half, 40).rotateX(Math.PI / 2).rotateY(m < 0 ? Math.PI : 0), '#fff');
  const holes = [-1, 1].flatMap((m) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => paint(new THREE.CircleGeometry(0.043, 12).rotateY(m < 0 ? Math.PI : 0).translate(x! * 0.088, y! * 0.088, m * 0.054), '#000')));
  return join([side(1), side(-1), ...holes]);
}

const sugar = (colour: string) => new THREE.ShaderMaterial({
  uniforms: { ...air, uColour: { value: new THREE.Color(colour) } },
  side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 color; varying vec3 vP, vN; varying float vWhite; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vWhite = color.r; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform vec3 uColour;
    varying vec3 vP, vN;
    varying float vWhite;
    void main() {
      vec3 n = normalize(vN), v = normalize(uEye - vP);
      n *= sign(dot(n, v));
      float edge = pow(1.0 - max(dot(n, v), 0.0), 2.0), glint = pow(max(dot(reflect(-v, n), normalize(vec3(-0.35, 0.85, 0.35))), 0.0), 18.0);
      vec3 c = uColour * (0.42 + 0.2 * n.y + 0.6 * edge) + starlight(vP, n, 0.4) * uColour * 0.5 + vec3(1.0, 0.95, 0.88) * glint * 0.7;
      gl_FragColor = vec4(throughAir(mix(uColour * 0.12, c, vWhite), vP), 1.0);
    }`,
});

// A soft heap where the snow has slid off a bough.
function heapOfSnow(p: THREE.Vector3): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 40, 24), at = g.attributes.position!, q = vec();
  for (let i = 0; i < at.count; i++) {
    q.fromBufferAttribute(at, i);
    q.multiplyScalar(0.78 + 0.5 * noise3(q.x * 1.6 + 5, q.y * 1.6, q.z * 1.6 + 2));
    at.setXYZ(i, q.x * 1.12, q.y * 0.72, q.z * 1.05);
  }
  g.computeVertexNormals();
  return paint(g.translate(p.x, p.y - 0.1, p.z), '#fff');
}

// Rows of scales that open a little, with snow on the upper ones.
function pineCone(p: THREE.Vector3): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [paint(new THREE.SphereGeometry(1, 14, 12).scale(0.32, 0.86, 0.32).translate(0, 0.88, 0), '#2c1a0e')], ROWS = 10;
  for (let row = 0; row < ROWS; row++) {
    const part = row / (ROWS - 1), wide = 0.16 + 0.36 * Math.sin(Math.PI * (0.18 + 0.74 * part)) , count = 9 - Math.round(part * 3);
    for (let k = 0; k < count; k++) {
      const turn = ((k + (row % 2) / 2) / count) * Math.PI * 2, y = 0.14 + part * 1.52;
      const put = (g: THREE.BufferGeometry) => g.rotateZ(0.5 - part * 0.9).translate(wide * 0.8, y, 0).rotateY(turn);
      parts.push(paint(put(new THREE.SphereGeometry(1, 9, 6).scale(0.19, 0.05, 0.15)), row % 2 ? '#7a4d2b' : '#694023'));
      if (part > 0.45) parts.push(paint(put(new THREE.SphereGeometry(1, 8, 5).scale(0.13, 0.045, 0.11).translate(0.05, 0.03, 0)), '#dfe9f4'));
    }
  }
  return join(parts).rotateZ(0.1).translate(p.x, p.y, p.z);
}
