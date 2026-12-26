// The star: a soft, glowing biscuit of a star with a red hat, two feet and a small face.
import * as THREE from 'three';
import { WALK, type Star, type StarEvent } from '../rules/star.ts';
import { AIR, air } from './shade.ts';
import { lerp } from './shapes.ts';
import { haze } from './spark.ts';

export type StarFigure = { root: THREE.Group; hat: THREE.Object3D; show(star: Star, events: StarEvent[], points: number, seat: Seat | null, dt: number): void }; // points: how many of its points glow. seat: while it rides
export type Seat = { pitch: number; roll: number; low: number }; // how far what it sits in is tilted forwards and to its right, and how low it has sat down, from 0 to 1

const POINTS = 5, AROUND = 120, RINGS = 16, WAIST = 0.56, THICK = 0.4;
const TIP = Math.PI / 2 - (Math.PI * 2) / POINTS; // where the first point to glow is: the one on the right, seen from the front

export function createStar(): StarFigure {
  const root = new THREE.Group(), body = new THREE.Group(), tip = haze('#ffd27a');
  root.rotation.order = 'YXZ';
  const glow = glowing();
  const star = new THREE.Mesh(starShape(), glow);
  star.scale.setScalar(0.66);
  star.position.y = 0.94;
  const face = createFace(), legs = createLegs();
  tip.mesh.position.set(Math.cos(TIP) * 0.86, Math.sin(TIP) * 0.86, 0);
  tip.mesh.scale.setScalar(1.7);
  const hat = new THREE.Object3D(); // the top of it, where a bird can sit
  hat.position.set(0.16, 1.32, -0.13);
  star.add(face.root, createHat(), tip.mesh, hat);
  body.add(star, ...legs);
  root.add(body);
  let squash = 0, still = 0, lit = 0;
  return {
    root,
    hat,
    show({ p, v, air: flying, face: turn, stride, shine }, events, points, seat, dt) {
      const time = air.uTime.value, speed = Math.hypot(v.x, v.z), move = Math.min(speed / WALK, 1), swing = Math.sin(stride);
      if (events.includes('jump') || events.includes('bounce')) squash = -0.2;
      if (events.includes('land')) squash = 0.3;
      squash *= Math.exp(-7 * dt);
      still = move > 0.1 || flying ? 0 : still + dt;
      root.position.set(p.x, p.y, p.z);
      root.rotation.set(seat ? seat.pitch : 0, turn, seat ? seat.roll : 0);
      body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      body.position.y = flying ? 0 : Math.abs(swing) * 0.13 * move + Math.sin(time * 2.2) * 0.02 * Math.min(still, 1);
      body.rotation.set(move * 0.13, 0, swing * 0.07 * move + Math.sin(time * 1.1) * 0.03 * Math.min(still, 1));
      legs.forEach((leg, i) => {
        const side = i ? -1 : 1;
        leg.rotation.x = flying ? side * 0.45 + Math.sin(time * 9 + i * 2) * 0.15 : side * swing * 0.85 * move;
      });
      if (seat) { // leaning back, its feet in front
        body.position.y += 0.06 * seat.low; // so high that it is seen over the mouse behind it
        body.rotation.x -= 0.3 * seat.low;
        for (const leg of legs) leg.rotation.x = lerp(leg.rotation.x, -1.3 + 0.05 * Math.sin(time * 11), seat.low);
      }
      face.blink(time % 3.7 < 0.12);
      glow.uniforms.uHot!.value = Math.min(shine, 1);
      lit += (points - lit) * (1 - Math.exp(-1.5 * dt));
      glow.uniforms.uPoints!.value = lit;
      tip.power.value = Math.min(lit, 1) * (1.1 + 0.15 * Math.sin(time * 2.6));
    },
  };
}

// How far the outline is from the middle at each step round, with the points rounded off.
function outline(): number[] {
  const half = Math.PI / POINTS;
  const sharp = Array.from({ length: AROUND }, (_, i) => {
    const turn = (i / AROUND) * Math.PI * 2 % (2 * half);
    const from = turn > half ? 2 * half - turn : turn;
    return (WAIST * Math.sin(half)) / (Math.sin(from) + WAIST * Math.sin(half - from));
  });
  return sharp.map((_, i) => {
    let sum = 0, weight = 0;
    for (let j = -7; j <= 7; j++) {
      const w = Math.exp((-j * j) / 14);
      sum += sharp[(i + j + AROUND) % AROUND]! * w;
      weight += w;
    }
    return (sum / weight) * 1.04;
  });
}

// A front and a back cushion that share the outline.
function starShape(): THREE.BufferGeometry {
  const radius = outline(), position: number[] = [], index: number[] = [];
  for (const side of [1, -1]) {
    const first = position.length / 3;
    for (let ring = 0; ring <= RINGS; ring++) {
      const angle = (ring / RINGS) * (Math.PI / 2);
      for (let i = 0; i < AROUND; i++) {
        const turn = (i / AROUND) * Math.PI * 2 + Math.PI / 2, r = radius[i]! * Math.sin(angle);
        const flatter = 1 - 0.18 * (1 - radius[i]!) * Math.sin(angle); // between the points
        position.push(Math.cos(turn) * r, Math.sin(turn) * r, side * THICK * Math.cos(angle) * flatter);
        if (ring === RINGS) continue;
        const a = first + ring * AROUND + i, b = first + ring * AROUND + ((i + 1) % AROUND);
        if (side > 0) index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
        else index.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // The middle of a cushion is one spot made of many corners. Left alone, each faces its own way and it creases.
  const normal = shape.attributes.normal!;
  for (let i = 0; i < AROUND; i++) {
    normal.setXYZ(i, 0, 0, 1);
    normal.setXYZ(AROUND * (RINGS + 1) + i, 0, 0, -1);
  }
  return shape;
}

const VERTEX = /* glsl */ `
  varying vec3 vNormal, vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// Lit from within: deep orange in the middle, a bright rim, one soft highlight.
function glowing(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uHot: { value: 0 }, uPoints: { value: 0 } },
    vertexShader: VERTEX.replace('void main() {', 'varying vec2 vHere;\n  void main() {\n    vHere = position.xy;'),
    fragmentShader: /* glsl */ `
      uniform float uTime, uHot, uPoints;
      varying vec3 vNormal, vWorld;
      varying vec2 vHere;
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        float facing = max(dot(n, v), 0.0);
        vec3 c = mix(vec3(1.02, 0.36, 0.025), vec3(1.30, 0.80, 0.17), pow(facing, 0.8)) * (0.66 + 0.40 * smoothstep(-0.7, 0.9, n.y));
        c += vec3(1.0, 0.55, 0.16) * pow(1.0 - facing, 2.6) * 0.55;
        float shine = max(dot(reflect(-v, n), normalize(vec3(-0.35, 0.85, 0.35))), 0.0);
        c += vec3(1.0, 0.94, 0.8) * pow(shine, 26.0) * 0.35;
        // Which point this is, counted from the top to the left. They come on in turn, and the one under the hat is the last.
        float point = floor(mod((atan(vHere.y, vHere.x) - 1.5708 + 0.6283) / 1.2566, 5.0));
        float turn = point < 0.5 ? 4.0 : point < 1.5 ? 1.0 : point < 2.5 ? 2.0 : point < 3.5 ? 3.0 : 0.0;
        float on = clamp(uPoints - turn, 0.0, 1.0) * smoothstep(0.38, 0.8, length(vHere));
        c = mix(c, vec3(4.2, 3.5, 2.3) * (1.0 + 0.12 * sin(uTime * 2.6)), on);
        c *= 0.95 + 0.05 * sin(uTime * 3.0) + uHot * 0.9;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// Felt and wool, for the hat and the feet: soft all over, lighter at the edge where the fluff catches the light.
function cloth(colour: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uColour: { value: new THREE.Color(colour) } },
    side: THREE.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      ${AIR}
      uniform vec3 uColour;
      varying vec3 vNormal, vWorld;
      void main() {
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
        float edge = pow(1.0 - abs(dot(n, v)), 2.0);
        gl_FragColor = vec4(uColour * (night(n) * 1.8 + vec3(1.0, 0.68, 0.40) * (0.36 + 0.30 * n.y + 0.5 * edge)), 1.0);
      }`,
  });
}

function createHat(): THREE.Group {
  const hat = new THREE.Group(), wool = cloth('#fff4e6');
  const bend = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.24, -0.02), new THREE.Vector3(0.05, 0.44, -0.08),
    new THREE.Vector3(0.2, 0.55, -0.16), new THREE.Vector3(0.34, 0.5, -0.22),
  ]);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 12, 28).rotateX(Math.PI / 2), wool);
  brim.scale.y = 1.15;
  const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), wool);
  bobble.position.set(0.36, 0.47, -0.23);
  hat.add(new THREE.Mesh(narrowing(bend, 0.33), cloth('#c23b32')), brim, bobble);
  hat.position.set(0.02, 0.76, -0.01);
  hat.rotation.z = -0.1;
  return hat;
}

// A tube along a line that gets thinner towards its end.
function narrowing(line: THREE.CatmullRomCurve3, width: number): THREE.BufferGeometry {
  const LONG = 28, ROUND = 20;
  const tube = new THREE.TubeGeometry(line, LONG, 1, ROUND), at = tube.attributes.position!;
  const middle = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= LONG; i++) {
    line.getPointAt(i / LONG, middle);
    const r = (width - 0.03) * (1 - i / LONG) ** 0.75 + 0.03;
    for (let j = 0; j <= ROUND; j++) {
      const k = i * (ROUND + 1) + j;
      p.fromBufferAttribute(at, k).sub(middle).multiplyScalar(r).add(middle);
      at.setXYZ(k, p.x, p.y, p.z);
    }
  }
  tube.computeVertexNormals();
  return tube;
}

function createFace(): { root: THREE.Group; blink(shut: boolean): void } {
  const root = new THREE.Group();
  const ink = new THREE.MeshBasicMaterial({ color: '#2a1408' });
  const light = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blush = new THREE.MeshBasicMaterial({ color: '#ff7a3c' });
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), ink);
    eye.position.set(side * 0.2, 0.06, 0.375);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), light);
    glint.position.set(-0.02, 0.035, 0.07);
    eye.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), blush);
    cheek.scale.set(1.2, 0.75, 0.25);
    cheek.position.set(side * 0.36, -0.08, 0.33);
    root.add(eye, cheek);
    return eye;
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18, Math.PI * 0.8), ink);
  smile.rotation.z = Math.PI * 1.1;
  smile.position.set(0, -0.05, 0.395);
  root.add(smile);
  return { root, blink: (shut) => eyes.forEach((eye) => eye.scale.set(0.8, shut ? 0.12 : 1.25, 0.45)) };
}

function createLegs(): THREE.Group[] {
  const skin = cloth('#ffc04d');
  return [-1, 1].map((side) => {
    const leg = new THREE.Group();
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 10), skin);
    shin.position.y = -0.16;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 8), skin);
    foot.scale.set(0.9, 0.62, 1.35);
    foot.position.set(0, -0.35, 0.05);
    leg.add(shin, foot);
    leg.position.set(side * 0.19, 0.42, 0);
    return leg;
  });
}
