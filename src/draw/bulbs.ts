// Christmas lights: the string along the way on its candy cane posts, and the bulbs on all the other boughs.
import * as THREE from 'three';
import { ahead, type Ground, type Spot, type Vec } from '../rules/ground.ts';
import type { Place } from '../places/place.ts';
import type { Lamps } from './lamps.ts';
import { AIR, air, solid } from './shade.ts';
import { dice, join, lerp, paint, vec } from './shapes.ts';

export type Bulb = { p: THREE.Vector3; colour: string; when: number; size: number };
export type Garland = { bulbs: Bulb[]; posts: THREE.Vector3[]; build(lamps: Lamps): THREE.Group };

const TALL = 2.75, HOOK = 0.52, SAG = 0.76, HANG = 0.34;

export function createGarland(place: Place, colours: string[]): Garland {
  const side = sideOf(place.ground);
  const posts = place.posts.map((main) => {
    const { p, out } = side(main);
    return { main, p, out, tip: p.clone().addScaledVector(out, -0.08).add(vec(0, TALL + HOOK - 0.03, 0)) };
  });
  // The wire between two posts, a point of it at `part` from 0 to 1.
  const wire = (i: number, part: number) => {
    const a = posts[i]!, b = posts[i + 1]!, { p, out } = side(lerp(a.main, b.main, part));
    p.addScaledVector(out, -0.08);
    p.y = lerp(a.tip.y, b.tip.y, part) - SAG * 4 * part * (1 - part);
    return p;
  };
  const gap = place.posts[1]! - place.posts[0]!;
  const bulbs = place.bulbs.map((main, i) => {
    const part = (main - place.posts[0]!) / gap, p = wire(Math.floor(part), part % 1);
    return { p: p.add(vec(0, -HANG, 0)), colour: colours[i % colours.length]!, when: main, size: 1 };
  });

  return {
    bulbs,
    posts: posts.map((post) => post.p),
    build(lamps) {
      const root = new THREE.Group(), add = (parts: THREE.BufferGeometry[], material: THREE.Material) => root.add(new THREE.Mesh(lamps.bake(join(parts)), material));
      // In a few pieces, so that what is out of view is not drawn.
      const PIECE = 8;
      for (let i = 0; i < posts.length; i += PIECE) {
        const part = posts.slice(i, i + PIECE);
        add(part.map(({ p, out }) => candyCane().rotateY(Math.atan2(out.z, -out.x)).translate(p.x, p.y, p.z)), solid('candy', { fades: true }));
        add(part.flatMap((_, k) => (posts[i + k + 1] ? [cable(Array.from({ length: 15 }, (_, j) => wire(i + k, j / 14)))] : [])), solid('plain', { fades: true }));
      }
      return root;
    },
  };
}

// The outer edge of the main way: on the left, away from the trunk where the way winds round it.
function sideOf(ground: Ground) {
  const pieces = ground.ways.filter((way) => way.main !== undefined).sort((a, b) => a.main! - b.main!);
  return (main: number): { p: THREE.Vector3; out: THREE.Vector3 } => {
    const way = pieces.findLast((piece) => piece.main! <= main) ?? pieces[0]!;
    const spot = { id: way.id, s: main - way.main! } as Spot, at = (d: number): Vec => ahead(ground, spot, d);
    const p = at(0), a = at(-0.7), b = at(0.7), out = vec(b.z - a.z, 0, a.x - b.x).normalize();
    return { p: vec(p.x, p.y, p.z).addScaledVector(out, way.half[0]! + 0.05), out };
  };
}

function candyCane(): THREE.BufferGeometry {
  const hook = Array.from({ length: 13 }, (_, i) => {
    const turn = Math.PI - (i / 12) * Math.PI * 1.12;
    return vec(HOOK + Math.cos(turn) * HOOK, TALL + Math.sin(turn) * HOOK, 0);
  });
  const line = new THREE.CatmullRomCurve3([vec(0, -0.6, 0), vec(0, 0.4, 0), vec(0, 1.4, 0), vec(0, 2.3, 0), ...hook]);
  return paint(new THREE.TubeGeometry(line, 40, 0.15, 12), '#fff');
}

const cable = (points: THREE.Vector3[]) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.03, 5), '#143528');

/* ----- the glass bulbs themselves ----- */

export function drawBulbs(bulbs: Bulb[], round: number): THREE.InstancedMesh {
  const { roll } = dice(9), count = bulbs.length;
  const outline = [[0, -0.42], [0.07, -0.37], [0.15, -0.22], [0.185, -0.05], [0.165, 0.08], [0.105, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = paint(new THREE.LatheGeometry(outline, round), '#fff'), cap = paint(new THREE.CylinderGeometry(0.1, 0.115, 0.2, round, 1, true).translate(0, 0.25, 0), '#000');
  const shape = join([glass, cap]), mesh = new THREE.InstancedMesh(shape, bulbMaterial, count);
  const colours = new Float32Array(count * 3), when = new Float32Array(count), place = new THREE.Matrix4(), turn = new THREE.Quaternion();
  bulbs.forEach((bulb, i) => {
    turn.setFromEuler(new THREE.Euler(roll(-0.12, 0.12), roll(0, 6), roll(-0.12, 0.12)));
    mesh.setMatrixAt(i, place.compose(bulb.p, turn, vec(bulb.size, bulb.size, bulb.size)));
    new THREE.Color(bulb.colour).toArray(colours, i * 3);
    when[i] = bulb.when;
  });
  shape.setAttribute('iColour', new THREE.InstancedBufferAttribute(colours, 3));
  shape.setAttribute('iWhen', new THREE.InstancedBufferAttribute(when, 1));
  mesh.frustumCulled = false;
  return mesh;
}

const bulbMaterial = new THREE.ShaderMaterial({
  uniforms: air,
  transparent: true,
  vertexShader: /* glsl */ `
    ${AIR}
    attribute vec3 color, iColour;
    attribute float iWhen;
    varying vec3 vColour, vN, vP;
    varying float vGlass, vOn, vFlash;
    void main() {
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vP = w.xyz;
      vN = mat3(instanceMatrix) * normal;
      vColour = iColour;
      vGlass = color.r;
      vOn = lit(iWhen);
      vFlash = exp(-max(0.0, uFront - iWhen) * 0.35) * step(iWhen, uFront);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${AIR}
    varying vec3 vColour, vN, vP;
    varying float vGlass, vOn, vFlash;
    void main() {
      float alpha = clearOf(vP);
      if (alpha < 0.01) discard;
      vec3 n = normalize(vN), v = normalize(uEye - vP);
      float facing = max(dot(n, v), 0.0);
      vec3 off = vColour * (night(n) * 0.7 + starlight(vP, n, 0.4)) * 0.45 + pow(max(dot(reflect(-v, n), MOON), 0.0), 40.0) * 0.5;
      vec3 on = mix(vColour * 1.5, vColour * 2.6 + vec3(1.0, 0.72, 0.42) * 0.9, pow(facing, 2.4)) * (1.0 + vFlash * 1.8);
      vec3 c = mix(off, on, vOn);
      if (vGlass < 0.5) c = vec3(0.03, 0.05, 0.035) * (night(n) * 2.0 + vColour * vOn + starlight(vP, n, 0.3));
      gl_FragColor = vec4(mix(throughAir(c, vP), c, 0.35 * vOn), alpha);
    }`,
});

/* ----- the haze round every light ----- */

export type Halo = { p: THREE.Vector3; colour: string; size: number; when: number; power: number };
export const uPixels = { value: 800 }; // how many pixels high something one metre away and one metre tall is

export function drawHalos(halos: Halo[]): THREE.Points {
  const shape = new THREE.BufferGeometry(), count = halos.length;
  const position = new Float32Array(count * 3), colour = new Float32Array(count * 3), more = new Float32Array(count * 2);
  halos.forEach((halo, i) => {
    halo.p.toArray(position, i * 3);
    new THREE.Color(halo.colour).multiplyScalar(halo.power).toArray(colour, i * 3);
    more.set([halo.size, halo.when], i * 2);
  });
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('aColour', new THREE.BufferAttribute(colour, 3));
  shape.setAttribute('aMore', new THREE.BufferAttribute(more, 2));
  const points = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { ...air, uPixels },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${AIR}
      attribute vec3 aColour;
      attribute vec2 aMore;
      uniform float uPixels;
      varying vec3 vC;
      void main() {
        vec4 e = viewMatrix * vec4(position, 1.0);
        float on = aMore.y < 0.0 ? 1.0 : lit(aMore.y), d = length(position - uEye);
        float flash = aMore.y < 0.0 ? 0.0 : exp(-max(0.0, uFront - aMore.y) * 0.3) * step(aMore.y, uFront);
        vC = aColour * on * (1.0 + flash * 1.5) * exp(-d * 0.009) * smoothstep(0.8, 5.0, d) * clearOf(position);
        gl_Position = projectionMatrix * e;
        gl_PointSize = on < 0.01 ? 0.0 : min(aMore.x * uPixels / -e.z, 700.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main() {
        float a = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
        gl_FragColor = vec4(vC * a * a * a, 1.0);
      }`,
  }));
  points.frustumCulled = false;
  return points;
}
