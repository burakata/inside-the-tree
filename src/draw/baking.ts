// What the houses, the gate and the way are baked from: biscuit, icing, snow that lies on it, windows with a light behind.
import * as THREE from 'three';
import type { Vec } from '../rules/ground.ts';
import type { Lamps } from './lamps.ts';
import { AIR, air, FREE, type Material, solid } from './shade.ts';
import { join, paint, smoothstep, vec } from './shapes.ts';

export const DOUGH = ['#a9622c', '#9c5827', '#b56d35'], BISCUIT = ['#c98545', '#c07a3a', '#d08f50', '#b9733c'], ICING = '#fbf1e6';

const KINDS = ['biscuit', 'icing', 'plain', 'gold', 'snow', 'candy', 'pane'] as const;
export type Parts = Partial<Record<(typeof KINDS)[number] & (Material | 'pane'), THREE.BufferGeometry[]>>;

// The materials for all kinds of parts. With `shown` everything made with them can be faded as one.
export const oven = (shown?: { value: number }) =>
  KINDS.map((kind) => (kind === 'pane' ? paneMaterial(shown) : solid(kind, { fades: shown ? 'whole' : 'hole', bothSides: kind === 'snow', shown })));

// Joins the parts of one or many things into one mesh for each kind.
export function baked(things: Parts[], materials: THREE.ShaderMaterial[], lamps: Lamps): THREE.Group {
  const group = new THREE.Group();
  KINDS.forEach((kind, i) => {
    const list = things.flatMap((parts) => parts[kind] ?? []);
    if (list.length) group.add(new THREE.Mesh(kind === 'pane' ? join(list) : lamps.bake(join(list)), materials[i]!));
  });
  return group;
}

// Something that stands free, r wide. It fades as one, because a hole in it would show its inside.
export type Free = { group: THREE.Group; at: Vec; r: number; shown: { value: number } };

export function standing(parts: Parts, at: Vec, r: number, lamps: Lamps): Free {
  const shown = { value: 1 }, group = baked([parts], oven(shown), lamps);
  for (const mesh of group.children) mesh.renderOrder = FREE;
  return { group, at, r, shown };
}

const GHOST = 0.4; // how much is left of what hides the star
const SPECK = 110; // so many times further away than it is wide, a thing is only a few dots and is not drawn

/** Leaves out what is too far to be made out. Fades what is between the eye and the star to a ghost, and leaves it out when it is so close that it would fill the picture. */
export function stepAside(free: Free[], eye: Vec, star: Vec): void {
  // The last part of the line to the star, a little more than r, does not count: the star may stand at the door.
  const x = star.x - eye.x, z = star.z - eye.z, long = x * x + z * z + 0.01, far = Math.sqrt(long);
  for (const { group, at, r, shown } of free) {
    const t = Math.min(Math.max(((at.x - eye.x) * x + (at.z - eye.z) * z) / long, 0), 1 - (1.2 * r) / far), clear = (off: number) => smoothstep(off, r, r * 1.75);
    const away = Math.hypot(eye.x - at.x, eye.z - at.z), least = GHOST * smoothstep(away, r * 1.75, r * 3);
    shown.value = Math.abs(eye.y - at.y) > 9 ? 1 : least + (1 - least) * clear(Math.hypot(eye.x + x * t - at.x, eye.z + z * t - at.z));
    group.visible = shown.value > 0.01 && away < r * SPECK;
  }
}

// A biscuit with a wavy edge, lying flat. uv runs from -1 to 1 across it.
export function biscuit(wide: number, long: number, thick: number): THREE.BufferGeometry {
  const outline: THREE.Vector2[] = [], TEETH = 5, r = 0.055;
  const edge = (from: THREE.Vector2, to: THREE.Vector2) => {
    const n = Math.max(3, Math.round((from.distanceTo(to) / 0.7) * TEETH * 0.5)), out = new THREE.Vector2(to.y - from.y, from.x - to.x).normalize();
    for (let i = 0; i < n; i++) for (const k of [0, 0.5]) outline.push(from.clone().lerp(to, (i + k) / n).addScaledVector(out, k ? r : -r * 0.4));
  };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x! * wide) / 2, (y! * long) / 2));
  corners.forEach((c, i) => edge(c, corners[(i + 1) % 4]!));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: thick - 0.06, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 1 });
  const at = g.attributes.position!, uv = g.attributes.uv!;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / (wide / 2), at.getY(i) / (long / 2));
  // Lying down, with its top at 0.
  return g.rotateX(-Math.PI / 2).translate(0, -thick + 0.03, 0);
}

export function arch(wide: number, high: number, r = wide / 2): THREE.Shape {
  const s = new THREE.Shape(), w = wide / 2;
  s.moveTo(-w, 0).lineTo(w, 0).lineTo(w, high - r);
  s.absarc(w - r, high - r, r, 0, Math.PI / 2, false);
  s.absarc(r - w, high - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w, 0);
  return s;
}

export const archLine = (wide: number, high: number, r = wide / 2) => arch(wide, high, r).getPoints(8).slice(1, -1).map((p) => vec(p.x, p.y, 0));

export const extrude = (s: THREE.Shape, depth: number, bevel: number, colour: string, curveSegments = 8) =>
  flatUv(paint(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments }), colour));

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string) => flatUv(paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour));

// Walls have no baked edge of their own: 0.5 is where a biscuit is evenly golden.
export function flatUv(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.5);
  return g;
}

// Icing pressed out in a line.
export const piping = (points: THREE.Vector3[], r: number, z: number, smooth = true) => {
  const path = new THREE.CurvePath<THREE.Vector3>();
  if (smooth) path.add(new THREE.CatmullRomCurve3(points));
  else for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1]!, points[i]!));
  return paint(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, smooth ? 26 : 16, r, 6).translate(0, 0, z), ICING);
};

export const ring = (r: number, thick: number, x: number, y: number, z: number) => paint(new THREE.TorusGeometry(r, thick, 7, 22).translate(x, y, z), ICING);

// A row of half drops of icing under the edge of a roof.
export const scallops = (long: number, count: number, r: number) => Array.from({ length: count }, (_, i) =>
  paint(new THREE.SphereGeometry(r, 10, 6).scale(1, 0.8, 0.3).translate(((i + 0.5) / count - 0.5) * long, 0, 0), ICING));

// Snow that lies on something: soft at the edges.
export function pillow(w: number, h: number, d: number, x: number, y: number, z: number, fine = true): THREE.BufferGeometry {
  const g = fine ? new THREE.BoxGeometry(w, h, d, 6, 2, 4) : new THREE.BoxGeometry(w, h, d, 3, 1, 2), at = g.attributes.position!, normal = g.attributes.normal!, p = vec(), n = vec();
  for (let i = 0; i < at.count; i++) {
    const u = (at.getX(i) / w) * 2, v = (at.getZ(i) / d) * 2, up = at.getY(i) / h + 0.5, edge = Math.max(Math.abs(u) ** 6, Math.abs(v) ** 6);
    p.set(at.getX(i) * (1 + 0.05 * up * (1 - edge)), up * h * (1 - 0.62 * edge), at.getZ(i));
    n.set(u ** 5, 1.1, v ** 5).normalize();
    at.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, up > 0.3 ? n.y : 0.2, n.z);
  }
  return paint(g.translate(x, y - h * 0.2, z), '#fff');
}

// A window with a light behind it.
const paneMaterial = (shown?: { value: number }) => new THREE.ShaderMaterial({
  uniforms: { ...air, uShown: shown ?? { value: 1 } },
  transparent: !!shown,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 color;
    varying vec3 vColour, vP;
    varying vec2 vUv;
    void main() {
      vColour = color;
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vP = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  // Candlelight: brightest low down, and never quite still.
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform float uShown;
    varying vec3 vColour, vP;
    varying vec2 vUv;
    void main() {
      float awake = step(0.5, vColour.r), house = floor(vP.y * 0.4) + floor(atan(vP.z, vP.x) * 7.0);
      float flicker = 0.86 + 0.08 * sin(uTime * 2.1 + house * 2.7) + 0.06 * sin(uTime * 7.3 + house * 5.1);
      vec3 c = vColour * mix(0.5, flicker * mix(2.5, 1.15, smoothstep(0.1, 1.3, vUv.y)), awake);
      gl_FragColor = vec4(mix(throughAir(c, vP), c, 0.45 * awake), uShown);
    }`,
});
