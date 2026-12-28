// Christmas lights: the string along the way on its candy cane posts, and the bulbs on all the other boughs.
import * as THREE from 'three';
import { beside } from '../rules/ground.ts';
import type { Place } from '../places/place.ts';
import type { Lamps } from './lamps.ts';
import { AIR, air, GLOWS, solid } from './shade.ts';
import { dice, join, lerp, paint, vec } from './shapes.ts';

export type Bulb = { p: THREE.Vector3; colour: string; when: number; size: number };
type Wire = { points: THREE.Vector3[]; aside: boolean }; // from one post to the next. aside: it would hang before the faces of those who celebrate
export type Garland = { bulbs: Bulb[]; posts: THREE.Vector3[]; wires: Wire[]; build(lamps: Lamps): THREE.Group };

const TALL = 2.75, HOOK = 0.52, SAG = 0.76, HANG = 0.34;

export function createGarland(place: Place, colours: string[]): Garland {
  const side = (main: number) => {
    const { p, out } = beside(place.ground, main);
    return { p: vec(p.x, p.y, p.z), out: vec(out.x, 0, out.z) };
  };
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
  const [from, to] = place.oven.aside, wires = posts.slice(1).map((post, i): Wire => (
    { points: Array.from({ length: 15 }, (_, j) => wire(i, j / 14)), aside: posts[i]!.main >= from && post.main <= to }));
  const gap = place.posts[1]! - place.posts[0]!;
  const bulbs = place.bulbs.map((main, i) => {
    const part = (main - place.posts[0]!) / gap, p = wire(Math.floor(part), part % 1);
    return { p: p.add(vec(0, -HANG, 0)), colour: colours[i % colours.length]!, when: main, size: 1 };
  });

  return {
    bulbs,
    posts: posts.map((post) => post.p),
    wires,
    build(lamps) {
      const root = new THREE.Group(), add = (parts: THREE.BufferGeometry[], material: THREE.Material) => root.add(new THREE.Mesh(lamps.bake(join(parts)), material));
      const strung = (some: Wire[], shown?: { value: number }) => { if (some.length) add(some.map(({ points }) => cable(points)), solid('plain', { fades: 'hole', shown })); };
      // In a few pieces, so that what is out of view is not drawn.
      const PIECE = 8;
      for (let i = 0; i < posts.length; i += PIECE) {
        const part = posts.slice(i, i + PIECE);
        add(part.map(({ p, out }) => candyCane().rotateY(Math.atan2(out.z, -out.x)).translate(p.x, p.y, p.z)), solid('candy', { fades: 'hole' }));
        strung(wires.slice(i, i + PIECE).filter(({ aside }) => !aside));
      }
      strung(wires.filter(({ aside }) => aside), air.uStrung);
      return root;
    },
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

/** One bulb of glass with its cap, 0.77 tall. `round`: how many corners it has. */
export function bulbShape(round: number): THREE.BufferGeometry {
  const outline = [[0, -0.42], [0.07, -0.37], [0.15, -0.22], [0.185, -0.05], [0.165, 0.08], [0.105, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = paint(new THREE.LatheGeometry(outline, round), '#fff'), cap = paint(new THREE.CylinderGeometry(0.1, 0.115, 0.2, round, 1, true).translate(0, 0.25, 0), '#000');
  return join([glass, cap]);
}

/** Bulbs that come on when the light has come as far as `when`. */
export function drawBulbs(bulbs: Bulb[], round: number): THREE.InstancedMesh {
  const { roll } = dice(9), shape = bulbShape(round);
  shape.setAttribute('iWhen', new THREE.InstancedBufferAttribute(Float32Array.from(bulbs, (bulb) => bulb.when), 1));
  return instances(bulbs, shape, bulbMaterial(false), () => [roll(-0.12, 0.12), roll(0, 6), roll(-0.12, 0.12)]);
}

/** Bulbs that somebody else switches on, whenever they like. `state` of each: how far it is on, how much it flares up, how much it calls, and how far it swings. */
export function hangBulbs(bulbs: Bulb[], shape: THREE.BufferGeometry, facing: (i: number) => number): { mesh: THREE.InstancedMesh; state: THREE.InstancedBufferAttribute } {
  const state = new THREE.InstancedBufferAttribute(new Float32Array(bulbs.length * 4), 4);
  shape.setAttribute('iState', state);
  return { mesh: instances(bulbs, shape, bulbMaterial(true), (i) => [0, facing(i), 0]), state };
}

function instances(bulbs: Bulb[], shape: THREE.BufferGeometry, material: THREE.Material, turned: (i: number) => [number, number, number]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shape, material, bulbs.length), colours = new Float32Array(bulbs.length * 3), place = new THREE.Matrix4(), turn = new THREE.Quaternion();
  bulbs.forEach((bulb, i) => {
    turn.setFromEuler(new THREE.Euler(...turned(i)));
    mesh.setMatrixAt(i, place.compose(bulb.p, turn, vec(bulb.size, bulb.size, bulb.size)));
    new THREE.Color(bulb.colour).toArray(colours, i * 3);
  });
  shape.setAttribute('iColour', new THREE.InstancedBufferAttribute(colours, 3));
  mesh.frustumCulled = false;
  return mesh;
}

const bulbMaterial = (own: boolean) => new THREE.ShaderMaterial({
  uniforms: air,
  defines: own ? { OWN: 1 } : {},
  transparent: true,
  vertexShader: /* glsl */ `
    ${AIR}
    attribute vec3 color, iColour;
    attribute float iWhen;
    attribute vec4 iState;
    varying vec3 vColour, vN, vP;
    varying float vGlass, vOn, vFlash, vCall;
    void main() {
      vec3 p = position, n = normal;
      vCall = 0.0;
      #ifdef OWN
        // It swings round the place where it hangs.
        float c = cos(iState.w), s = sin(iState.w);
        p = vec3(p.x, c * (p.y - 0.35) - s * p.z + 0.35, s * (p.y - 0.35) + c * p.z);
        n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
        vOn = iState.x;
        vFlash = iState.y;
        vCall = iState.z;
      #else
        p *= strung(iWhen);
        vOn = lit(iWhen);
        vFlash = exp(-max(0.0, since(iWhen)) * 0.35) * step(0.0, since(iWhen));
      #endif
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vP = w.xyz;
      vN = mat3(instanceMatrix) * n;
      vColour = iColour;
      vGlass = color.r;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${AIR}
    varying vec3 vColour, vN, vP;
    varying float vGlass, vOn, vFlash, vCall;
    void main() {
      float alpha = clearOf(vP);
      if (alpha < 0.01) discard;
      vec3 n = normalize(vN), v = normalize(uEye - vP);
      float facing = max(dot(n, v), 0.0);
      vec3 off = vColour * (night(n) * 0.7 + starlight(vP, n, 0.4)) * 0.45 + pow(max(dot(reflect(-v, n), MOON), 0.0), 40.0) * 0.5;
      #ifdef OWN
        off = off * 0.6 + vColour * (0.05 * pow(1.0 - facing, 2.0) + vCall * (0.12 + 1.1 * pow(facing, 3.0)));
      #endif
      vec3 on = mix(vColour * 1.5, vColour * 2.6 + vec3(1.0, 0.72, 0.42) * 0.9, pow(facing, 2.4)) * (1.0 + vFlash * 1.8);
      vec3 c = mix(off, on, vOn);
      if (vGlass < 0.5) c = vec3(0.03, 0.05, 0.035) * (night(n) * 2.0 + vColour * vOn + starlight(vP, n, 0.3));
      gl_FragColor = vec4(mix(throughAir(c, vP), c, 0.35 * vOn), alpha);
    }`,
});

/* ----- the haze round every light ----- */

export type Halo = { p: THREE.Vector3; colour: string; size: number; when: number; power: number };

/** `own`: somebody else says how brightly each shines, in the attribute `aOn`. */
export function drawHalos(halos: Halo[], own = false): THREE.Points {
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
  if (own) shape.setAttribute('aOn', new THREE.BufferAttribute(new Float32Array(count), 1));
  const points = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { ...air },
    defines: own ? { OWN: 1 } : {},
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${AIR}
      attribute vec3 aColour;
      attribute vec2 aMore;
      attribute float aOn;
      varying vec3 vC;
      void main() {
        vec4 e = viewMatrix * vec4(position, 1.0);
        #ifdef OWN
          float on = aOn, flash = 0.0;
        #else
          float on = aMore.y < 0.0 ? 1.0 : lit(aMore.y) * strung(aMore.y);
          float flash = aMore.y < 0.0 ? 0.0 : exp(-max(0.0, since(aMore.y)) * 0.3) * step(0.0, since(aMore.y));
        #endif
        float d = length(position - uEye);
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
  points.renderOrder = GLOWS;
  return points;
}
