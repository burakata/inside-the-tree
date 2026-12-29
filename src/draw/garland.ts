// The garland that the walnut shell slides down: a thick rope of golden tinsel, bulbs on bent wires at both sides of it, and wreaths
// that hold it up and that the ride goes through.
import * as THREE from 'three';
import { onGarland, type Ride, type Riding } from '../rules/ride.ts';
import { baked } from './baking.ts';
import { bulbShape, drawHalos, hangBulbs, type Bulb } from './bulbs.ts';
import type { Lamps } from './lamps.ts';
import { detail, type Needles, type Twig } from './needles.ts';
import { AIR, air, solid } from './shade.ts';
import { branch, clamp, dice, join, lerp, paint, smoothstep, stepsAlong, vec, type Step } from './shapes.ts';

export type Tinsel = {
  root: THREE.Group;
  /** `ever`: the bulbs that some ride has lit. `done`: somebody has been all the way down. */
  show(riding: Riding | null, ever: number[], done: boolean, dt: number): void;
};

const ROPE = 0.24, UNDER = 0.52; // half as thick as the rope in the middle, and how far that is below the shell
const PIECE = 30, DENSE = 130; // points of the line in one piece, and threads of tinsel on one metre
const ASIDE = 2.35, HIGH = 1.35, BULB = 1.45; // where a bulb hangs beside the shell, and its size
const HOOP = 3.05, RAISED = HOOP - UNDER - 0.1, EVERY = 56, FIRST = 26; // half as wide as a wreath, its middle over the line, and metres from one to the next
const SEEN = 60; // metres: from further away the tinsel hides the rope, and the wires are thinner than a point of the picture
const CORD = 15; // metres up into the dark
const ON_HOOP = 11; // small lights on each wreath

export function createTinsel(ride: Ride, colours: string[], lamps: Lamps, needles: Needles): Tinsel {
  const root = new THREE.Group(), { roll } = dice(471), steps = stepsAlong(ride.points), metres = lengths(steps);
  const bulbs: Bulb[] = ride.bulbs.map(({ t, side, note }) => {
    const { p, along } = onGarland(ride, t), right = vec(-along.z, 0, along.x).normalize();
    return { p: vec(p.x, p.y + HIGH, p.z).addScaledVector(right, side * ASIDE), colour: colours[(note * 3 + (side > 0 ? 1 : 0)) % colours.length]!, when: 0, size: BULB };
  });
  const hangsAt = ride.bulbs.map(({ t }) => onGarland(ride, t).far);

  const hoops = Array.from({ length: Math.floor((metres.at(-1)! - 2 * FIRST) / EVERY) + 1 }, (_, i) => metres.findIndex((far) => far >= FIRST + i * EVERY)).map((i) => ({ far: metres[i]!, ...steps[i]! }));
  const small: (Bulb & { far: number })[] = hoops.flatMap(({ p, side, far }) => Array.from({ length: ON_HOOP }, (_, k) => {
    const turn = ((k + 0.5) / ON_HOOP) * Math.PI * 2;
    return { p: onHoop(p, side, turn, 0.42), colour: '#ffcf6a', when: 0, size: 0.62, far };
  }));

  const uLit = { value: new Float32Array(bulbs.length) }, uShell = { value: vec(0, -999, 0) }, uFar = { value: -999 }, uGold = { value: 0 }, uNear = { value: 11 }; // uNear: up to how many metres away every thread is drawn
  const threads = threadMaterial({ uLit, uShell, uFar, uGold, uNear }, bulbs.length), twine = solid('mixed'), thin: THREE.Mesh[] = [];
  for (let from = 0; from < steps.length - 1; from += PIECE) root.add(...piece(from, Math.min(from + PIECE, steps.length - 1)));
  const wreaths = hoops.map(wreath); // all hoops and all bows as one: they are small, and each piece more costs time
  root.add(new THREE.Mesh(lamps.bake(join(wreaths.map(({ hoop }) => hoop))), solid('bark')), new THREE.Mesh(lamps.bake(join(wreaths.flatMap(({ bow }) => bow))), solid('icing', { bothSides: true })), ...wreaths.map(({ fir }) => fir));

  const hung = hangBulbs(bulbs, bulbShape(14), (i) => { const { along } = onGarland(ride, ride.bulbs[i]!.t); return Math.atan2(along.x, along.z); });
  const lights = hangBulbs(small, bulbShape(7), () => 0);
  const halos = drawHalos([...bulbs.map(({ p, colour }) => ({ p, colour, size: 5.2, when: 0, power: 0.5 })), ...small.map(({ p, colour }) => ({ p, colour, size: 1.9, when: 0, power: 0.42 }))], true);
  const shining = halos.geometry.getAttribute('aOn') as THREE.BufferAttribute;
  root.add(hung.mesh, lights.mesh, halos);

  const on = new Float32Array(bulbs.length), since = new Float32Array(bulbs.length).fill(99), glows = new Float32Array(small.length);
  let counted = 0, idle = 0;

  return {
    root,
    show(riding, ever, done, dt) {
      uNear.value = 11 * (0.5 + 0.5 * detail.share);
      for (const mesh of thin) mesh.visible = awayFrom(mesh.geometry.boundingSphere!) < SEEN;
      const time = air.uTime.value, at = riding ? onGarland(ride, riding.t) : null;
      if (at) {
        uShell.value.set(at.p.x, at.p.y, at.p.z);
      } else uShell.value.set(0, -999, 0);
      uGold.value += ((riding ? 1 : 0) - uGold.value) * (1 - Math.exp(-2.5 * dt));
      // While nobody rides, a light runs down it now and then: "come along".
      idle = riding ? 0 : idle + dt;
      uFar.value = at ? at.far : ((idle * 46) % 700) - 60;

      const lit = riding?.lit ?? [];
      if (lit.length < counted) counted = 0;
      for (; counted < lit.length; counted++) since[lit[counted]!] = 0;
      for (let i = 0; i < bulbs.length; i++) {
        since[i]! += dt;
        const is = ever.includes(i) || lit.includes(i), flash = Math.exp(-2.6 * since[i]!), ahead = riding ? ride.bulbs[i]!.t - riding.t : 99;
        on[i]! += ((is ? 1 : 0) - on[i]!) * (1 - Math.exp(-14 * dt));
        // The next ones stir, the nearest most: lean here.
        const call = is ? 0 : ahead > -0.3 && ahead < 2.6 ? 0.35 + 0.65 * smoothstep(-ahead, -1.5, -0.2) : 0.10 + 0.05 * Math.sin(time * 1.4 + i);
        const swing = 0.7 * Math.exp(-1.3 * since[i]!) * Math.sin(since[i]! * 6) + 0.04 * Math.sin(time * 0.9 + i);
        hung.state.setXYZW(i, on[i]!, flash, call, swing);
        shining.setX(i, on[i]! * (0.8 + 2.2 * flash) + 0.3 * call * (riding ? 1 : 0.4));
        uLit.value[i] = on[i]! * (0.8 + 2 * flash);
      }
      // The wreaths wake while the shell comes nearer. Once somebody has been down they stay awake.
      small.forEach(({ far }, i) => {
        const wakes = riding && riding.t > 0 && far - at!.far < 95 - 2.2 * (i % ON_HOOP) ? 1 : 0, through = at ? Math.exp(-Math.abs(far - at.far) * 0.12) : 0;
        glows[i]! += (Math.max(wakes, done ? 0.7 : 0) - glows[i]!) * (1 - Math.exp(-6 * dt));
        lights.state.setXYZW(i, glows[i]!, through * 0.8, 0.06, 0);
        shining.setX(bulbs.length + i, glows[i]! * (0.8 + 0.2 * Math.sin(time * 2.2 + i * 2.4) + through));
      });
      hung.state.needsUpdate = lights.state.needsUpdate = shining.needsUpdate = true;
    },
  };

  function piece(from: number, to: number): THREE.Object3D[] {
    const part = steps.slice(from, to + 1), rope = part.map(({ p, along, side }) => ({ p: p.clone().add(vec(0, -UNDER, 0)), along, side }));
    const mine = bulbs.flatMap((bulb, i) => (hangsAt[i]! >= metres[from]! && hangsAt[i]! < metres[to]! ? [{ bulb, i }] : []));
    const under = baked([{ plain: [paint(branch(rope, () => [ROPE, ROPE], 7, 0), '#6b3f0e')], gold: mine.map(({ bulb, i }) => wire(i, bulb)) }], twine, lamps);
    under.geometry.computeBoundingSphere();
    thin.push(under);
    return [under, tinselOn(rope, from)];
  }

  // From the rope outwards and up, and over the bulb it holds.
  function wire(i: number, { p }: Bulb): THREE.BufferGeometry {
    const { p: on1, along } = onGarland(ride, ride.bulbs[i]!.t), out = vec(-along.z, 0, along.x).normalize().multiplyScalar(ride.bulbs[i]!.side), foot = vec(on1.x, on1.y - UNDER, on1.z), top = p.clone().add(vec(0, 0.36 * BULB, 0));
    const line = new THREE.CatmullRomCurve3([foot, foot.clone().addScaledVector(out, 1.1).add(vec(0, 0.12, 0)), foot.clone().addScaledVector(out, 2.5).add(vec(0, 1.1, 0)), top.clone().addScaledVector(out, 0.42).add(vec(0, 0.12, 0)), top.clone().addScaledVector(out, 0.12).add(vec(0, 0.4, 0)), top]);
    return paint(new THREE.TubeGeometry(line, 18, 0.04, 5), '#fff');
  }

  function tinselOn(rope: Step[], first: number): THREE.Mesh {
    const long = metres[first + rope.length - 1]! - metres[first]!, count = Math.round(long * DENSE), at = new Float32Array(count * 4), way = new Float32Array(count * 4), glow = new Float32Array(count * 4), ball = new THREE.Sphere();
    const p = vec(), out = vec(), up = vec(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const k = roll(0, rope.length - 1.001), a = rope[Math.floor(k)]!, b = rope[Math.floor(k) + 1]!, turn = roll(0, Math.PI * 2);
      p.lerpVectors(a.p, b.p, k % 1);
      up.crossVectors(a.side, a.along);
      out.copy(a.side).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
      p.addScaledVector(out, ROPE * 0.8);
      out.addScaledVector(a.along, roll(-0.65, 0.65)).normalize();
      at.set([p.x, p.y, p.z, lerp(metres[first + Math.floor(k)]!, metres[first + Math.floor(k) + 1]!, k % 1)], i * 4);
      way.set([out.x, out.y, out.z, roll()], i * 4);
      // The bulb that shines on it most.
      let most = 0, by = 0;
      hangsAt.forEach((far, j) => {
        if (Math.abs(far - at[i * 4 + 3]!) > 9) return;
        const square = bulbs[j]!.p.distanceToSquared(p), k1 = Math.max(0.25, (out.x * (bulbs[j]!.p.x - p.x) + out.y * (bulbs[j]!.p.y - p.y) + out.z * (bulbs[j]!.p.z - p.z)) / Math.sqrt(square)) * 9 / (3 + square);
        if (k1 > most) [most, by] = [k1, j];
      });
      if (most) c.set(bulbs[by]!.colour).multiplyScalar(most);
      else c.setRGB(0, 0, 0);
      glow.set([c.r, c.g, c.b, by], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    // One thread: a narrow strip that ends in a point. x across, y along it.
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.9, 0.55, 0, 0.9, 0.55, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    g.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('iWay', new THREE.InstancedBufferAttribute(way, 4));
    g.setAttribute('iGlow', new THREE.InstancedBufferAttribute(glow, 4));
    g.boundingSphere = ball.setFromPoints(rope.map((step) => step.p));
    ball.radius += 1;
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, threads);
    // Further away fewer of them, and wider ones: the shader makes them so.
    mesh.onBeforeRender = () => { g.instanceCount = Math.round(count * clamp(uNear.value / awayFrom(ball), 0.14, 1)); };
    return mesh;
  }

  // A hoop of fir with small lights and a red bow, on a cord.
  function wreath({ p, side, along }: Step): { hoop: THREE.BufferGeometry; bow: THREE.BufferGeometry[]; fir: THREE.Object3D } {
    const ring = Array.from({ length: 41 }, (_, i) => onHoop(p, side, (i / 40) * Math.PI * 2, 0)), top = onHoop(p, side, 0, 0), flat = vec(along.x, 0, along.z).normalize(), turn = Math.atan2(-flat.x, -flat.z);
    const twigs: Twig[] = Array.from({ length: 46 }, (_, i) => {
      const at = (i / 46) * Math.PI * 2, here = onHoop(p, side, at, 0), on1 = onHoop(p, side, at + 0.2, 0).sub(here).normalize(), out = here.clone().sub(p).add(vec(0, -RAISED, 0)).normalize();
      return { p: here, way: on1.addScaledVector(out, roll(-0.12, 0.5)).addScaledVector(flat, roll(-0.5, 0.5)), size: roll(0.95, 1.5), frost: roll(0.1, 0.7) };
    });
    const bow = [
      ...[-1, 1].flatMap((m) => [
        new THREE.TorusGeometry(0.42, 0.15, 7, 18).scale(1.25, 0.8, 1).rotateZ(m * 0.4).translate(m * 0.58, 0.14, 0),
        new THREE.CapsuleGeometry(0.13, 0.95, 3, 7).scale(1, 1, 0.5).rotateZ(m * 0.42).translate(m * 0.34, -0.62, 0),
      ]),
      new THREE.SphereGeometry(0.24, 12, 9),
    ].map((g) => paint(g.rotateY(turn).translate(top.x - flat.x * 0.35, top.y - 0.05, top.z - flat.z * 0.35), '#c23b32'));
    return {
      hoop: paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring.slice(0, -1), true), 60, 0.13, 7, true), '#fff'),
      bow: [...bow, paint(new THREE.CylinderGeometry(0.035, 0.035, CORD, 5).translate(top.x, top.y + CORD / 2, top.z), '#6b5230')],
      fir: needles.plant(twigs, 'close')!,
    };
  }
}

// A place on the wreath whose garland runs through `p`: from the top round to the right, `in1` metres inside its hoop.
function onHoop(p: THREE.Vector3, side: THREE.Vector3, turn: number, in1: number): THREE.Vector3 {
  const r = HOOP - in1;
  return p.clone().addScaledVector(side, Math.sin(turn) * r).add(vec(0, RAISED + Math.cos(turn) * r, 0));
}

const awayFrom = (ball: THREE.Sphere) => Math.max(0.1, ball.center.distanceTo(air.uEye.value) - ball.radius);

function lengths(steps: Step[]): number[] {
  let run = 0;
  return steps.map(({ p }, i) => (run += i ? p.distanceTo(steps[i - 1]!.p) : 0));
}

// Thin strips of gold foil. Each mirrors the night above it and glints when it is turned the right way.
const threadMaterial = (uniforms: Record<string, THREE.IUniform>, bulbs: number) => new THREE.ShaderMaterial({
  uniforms: { ...air, ...uniforms },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    ${AIR}
    attribute vec4 iAt, iWay, iGlow; // where it grows and how far down the garland, its direction and chance, the light of the nearest bulb and which that is
    uniform float uNear, uFar, uGold, uLit[${bulbs}];
    uniform vec3 uShell;
    varying vec3 vC;
    void main() {
      float y = position.y, chance = iWay.w, thin = clearOf(iAt.xyz), away = distance(iAt.xyz, uEye);
      vec3 way = iWay.xyz, any = vec3(sin(chance * 40.0), cos(chance * 57.0), sin(chance * 91.0 + 1.0));
      // Under the shell it parts to both sides, and it springs up again behind it.
      vec3 off = iAt.xyz + way * 0.4 - uShell;
      float under = smoothstep(1.7, 0.6, length(off * vec3(1.0, 1.4, 1.0))) * step(0.0, way.y);
      way = normalize(way + vec3(way.x, -0.9, way.z) * under);
      vec3 across = normalize(cross(way, any)), n = cross(across, way);
      float bend = (chance - 0.5) * 0.9, size = (0.72 + 0.36 * fract(chance * 7.3)) * (1.0 - 0.25 * under);
      vec3 p = iAt.xyz + (way * y + n * bend * y * y * 0.55) * size - vec3(0.0, 0.10 * y * y, 0.0);
      p += across * 0.02 * sin(uTime * 1.6 + chance * 50.0) * y;
      p += across * position.x * max(0.021 * pow(clamp(uNear / away, 0.14, 1.0), -0.6), 0.75 * away / uPixels) * thin;
      n = normalize(n - way * bend * y * 1.4);

      vec3 v = normalize(uEye - p);
      if (dot(n, v) < 0.0) n = -n;
      vec3 r = reflect(-v, n);
      vec3 gold = mix(vec3(0.30, 0.13, 0.022), vec3(1.0, 0.66, 0.24), smoothstep(-0.5, 0.9, r.y));
      vec3 light = night(n) * 2.1 + vec3(0.075, 0.05, 0.028);
      light += starlight(p, n, 0.45) * 1.5 + iGlow.rgb * uLit[int(iGlow.w)] * 1.6;
      // Gold light runs along it, far ahead of the shell and a little behind.
      float ahead = iAt.w - uFar, runs = ahead > 0.0 ? smoothstep(72.0, 3.0, ahead) : exp(ahead * 0.11), idle = exp(-ahead * ahead * 0.012);
      light += vec3(1.0, 0.70, 0.34) * (uGold * runs * 0.85 + (1.0 - uGold) * idle * 0.7);
      vec3 c = gold * light;
      float flicker = pow(max(0.0, sin(chance * 311.0 + uTime * (0.9 + chance) + dot(v, vec3(23.0, 31.0, 17.0)))), 22.0);
      c += vec3(1.0, 0.82, 0.5) * flicker * (light * 3.0 + 0.25) * smoothstep(0.2, 1.0, y);
      vC = throughAir(c * mix(0.35, 1.0, smoothstep(0.0, 0.6, y)), p);
      gl_Position = thin < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }',
});
