// The small square at the end of the side way: three houses whose chimneys are full of snow. In front of each window lies a thick
// cushion of snow to bounce on. When a chimney comes free the snow flies off, smoke rises and the window lights up.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Pad, Spot } from '../rules/ground.ts';
import type { Star, StarEvent } from '../rules/star.ts';
import type { Progress } from '../rules/wishes.ts';
import { arch, archLine, box, DOUGH, extrude, flatUv, ICING, pillow, piping, ring, scallops, standing, stepAside, type Free, type Parts } from './baking.ts';
import { blocked, createBubble } from './bubble.ts';
import type { Halo } from './bulbs.ts';
import { calm } from './calm.ts';
import type { Lamps } from './lamps.ts';
import { AIR, air, BY_ROOFS, solid } from './shade.ts';
import { join, paint, vec } from './shapes.ts';
import { burst, steam } from './spark.ts';

export type Roofs = {
  root: THREE.Group;
  mounds: Pad[]; // the snow the houses stand on, where nobody walks
  halos: Halo[];
  build(): void; // when all lamps are in their places
  hide(eye: THREE.Vector3, star: THREE.Vector3): void;
  show(progress: Progress, star: Star, spot: Spot | null, events: StarEvent[], dt: number): void;
};

type Roof = Place['roofs'][number];
type House = {
  id: string; free: Free; cushion: THREE.Mesh; cap: THREE.Mesh; ice: THREE.Mesh; smoke: ReturnType<typeof steam>; on: { value: number };
  top: THREE.Vector3; // the mouth of its chimney
  since: number; // seconds since its chimney came free, less than 0 before
  dent: number; // how far the cushion is pressed down
};

const SHUTTERS = ['#7d2620', '#2f5d49', '#2c4a72'], GLOW = '#ffc074';
const SEEN = 75, ASKS = 26; // metres from which the houses are drawn, and from which the bubble asks
const BESIDE = 2.4; // how far to the left of its chimney the picture bubble stands, so that neither hides the other
const CHIMNEY = { x: 0.78, y: 4.05, z: -2.75 }, WINDOW = { wide: 1.45, high: 1.5, sill: 0.35 };
const FAR = 100; // between the lights of two houses, see BY_ROOFS

/** Where somebody stands who looks out of the window of a house, and which way they look. */
export function atWindow({ at, back }: Roof): { p: THREE.Vector3; turn: number } {
  const turn = Math.atan2(at.x - back.x, at.z - back.z);
  return { p: vec(0, -0.2, -2.42).applyMatrix4(standsAt(at, turn)), turn };
}
const standsAt = (at: Roof['at'], turn: number) => new THREE.Matrix4().makeRotationY(turn).setPosition(at.x, at.y, at.z);

export function createRoofs(place: Place, lamps: Lamps): Roofs {
  const root = new THREE.Group(), houses: House[] = [], bubble = createBubble(blocked, { tail: 0.72 }), puffs = Array.from({ length: 4 }, burst);
  const frames = place.roofs.map((roof) => standsAt(roof.at, atWindow(roof).turn));
  let next = 0, asks: House | null = null;
  // One light in the window, and one further out for the snow in front of it.
  place.roofs.forEach((_, i) => ([[1.2, -1.0, 2], [1.7, 1.6, 2.6]] as const).forEach(([y, z, power]) => lamps.add(vec(0, y, z).applyMatrix4(frames[i]!), GLOW, power, BY_ROOFS + i * FAR)));
  root.add(bubble.mesh, ...puffs.map((puff) => puff.points));
  const puff = (p: THREE.Vector3, colour: string) => puffs[next++ % puffs.length]!.at(p, colour);

  return {
    root,
    mounds: place.roofs.map(({ id, at }, i) => {
      const p = vec(0, -2.3, -1.3).applyMatrix4(frames[i]!);
      return { id: `under ${id}`, at: vec(p.x, at.y - 2.3, p.z), r: 2.9 };
    }),
    // Round the small window under the roof. Before the large one it would lie like fog over whoever stands there.
    halos: place.roofs.map((_, i) => ({ p: vec(0, 2.57, -1.6).applyMatrix4(frames[i]!), colour: GLOW, size: 2.4, when: BY_ROOFS + i * FAR, power: 0.3 })),
    build() {
      place.roofs.forEach((roof, i) => {
        const frame = frames[i]!, move = (g: THREE.BufferGeometry) => g.applyMatrix4(frame), parts = house(i);
        for (const list of Object.values(parts)) for (const g of list) move(g);
        const free = standing(parts, roof.back, 1.7, lamps), on = { value: 0 }, snow = solid('snow', { fades: 'whole', shown: free.shown, bothSides: true });
        // What moves by itself keeps its own place, and is lit where it stands.
        const loose = (g: THREE.BufferGeometry, x: number, y: number, z: number) => {
          const p = vec(x, y, z).applyMatrix4(frame), mesh = new THREE.Mesh(lamps.bake(move(paint(g.translate(x, y, z), '#fff'))).translate(-p.x, -p.y, -p.z), snow);
          mesh.position.copy(p);
          return mesh;
        };
        const cushion = loose(pillowRound(), 0, -0.45, 0), cap = loose(heap(), CHIMNEY.x, CHIMNEY.y - 0.15, CHIMNEY.z), ice = loose(icicles(), 0, 2.02, -1.7);
        free.group.add(cushion, cap, ice, new THREE.Mesh(move(join(panes())), glass(on, free.shown)));
        const top = vec(CHIMNEY.x, CHIMNEY.y, CHIMNEY.z).applyMatrix4(frame), smoke = steam(top);
        smoke.points.visible = false;
        root.add(free.group, smoke.points);
        houses.push({ id: roof.id, free, cushion, cap, ice, smoke, on, top, since: -1, dent: 0 });
      });
    },
    hide(eye, star) {
      stepAside(houses.map(({ free }) => free), eye, star);
      for (const { free, smoke, since } of houses) {
        const near = Math.hypot(eye.x - free.at.x, eye.y - free.at.y, eye.z - free.at.z) < SEEN;
        free.group.visible &&= near;
        smoke.points.visible = near && since > 0;
      }
    },
    show({ open }, star, spot, events, dt) {
      const at = vec(star.p.x, star.p.y, star.p.z), bounced = events.includes('bounce') ? spot?.id : undefined;
      if (asks && open.includes(asks.id)) asks = null;
      // It asks for the house in front of the star, and not for the nearest one: on a phone that may be outside the picture.
      const looks = vec(at.x - air.uEye.value.x, 0, at.z - air.uEye.value.z).normalize(), ahead = ({ cushion: { position: p } }: House) => vec(p.x - at.x, 0, p.z - at.z).normalize().dot(looks);
      houses.forEach((it, i) => {
        const free = open.includes(it.id);
        if (it.id === bounced) {
          it.dent = 1;
          puff(at, '#dfe9f7');
          if (it.since > 0.5) puff(it.top, '#a99a90'); // each bounce blows a cloud out of it
        }
        if (free && it.since < 0) {
          it.since = 0;
          puff(it.top.clone().add(vec(0, 0.2, 0)), '#eef4ff');
          puff(it.top.clone().add(vec(0, 0.7, 0)), '#eef4ff');
        }
        if (it.since >= 0) it.since += dt;
        // The heap jumps off its chimney and falls apart, and the icicles are gone with it.
        const gone = Math.max(it.since, 0) / 0.3;
        it.cap.visible = gone < 1;
        it.cap.position.y = it.top.y - 0.15 + 0.9 * gone;
        it.cap.scale.setScalar(Math.max(1 + 0.4 * gone - 1.2 * gone * gone, 0.001));
        it.ice.visible = it.since < 0;
        it.dent *= Math.exp(-6 * dt);
        const deep = calm.matches ? 0 : it.dent * Math.cos((1 - it.dent) * 9);
        it.cushion.scale.set(1 + 0.07 * deep, 1 - 0.55 * deep, 1 + 0.07 * deep);
        // A light is lit, and the light runs out over the snow.
        it.on.value = it.since < 0 ? 0 : Math.min(1, it.since / 0.7);
        air.uRoofs.value.setComponent(i, it.since < 0 ? 0 : BY_ROOFS + i * FAR - 4 + 10 * Math.min(1, it.since / 0.9));
        it.smoke.power.value = it.since < 0 ? 0 : 1 + 0.5 * it.dent;
        if (!free && (!asks || ahead(it) > ahead(asks) + 0.05)) asks = it; // not to and fro between two that are equally far to the side
      });
      showBubble(asks, at, houses.some(({ id }) => id === spot?.id), dt);
      for (const it of puffs) it.show(dt);
    },
  };

  // Beside the heap of a house that is still cold. Whoever bounces has found out, and is not asked until they are back on the square.
  function showBubble(house: House | null, star: THREE.Vector3, bounces: boolean, dt: number): void {
    if (!house) return bubble.show(vec(), air.uEye.value, [false], false, air.uTime.value, dt);
    const eye = air.uEye.value, { x, y, z } = house.top, left = vec(z - eye.z, 0, eye.x - x).setLength(BESIDE); // as seen from the eye, wherever that is
    bubble.show(vec(x + left.x, y - 0.75, z + left.z), eye, [false], !bounces && star.distanceTo(house.cushion.position) < ASKS, air.uTime.value, dt);
  }
}

/* ----- one house, with the middle of its cushion at 0, 0, 0 and the square in front of it, along z ----- */

function house(which: number): Parts {
  const dough = DOUGH[which % DOUGH.length]!, dark = '#8d4f24', paintwork = SHUTTERS[which % SHUTTERS.length]!;
  const { wide, high, sill } = WINDOW, HALF = 1.3, EAVES = 2.15, PEAK = 1.15, FRONT = -1.85, DEEP = 1.95, FOOT = -2.4;
  const biscuit: THREE.BufferGeometry[] = [], icing: THREE.BufferGeometry[] = [], plain: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [], candy: THREE.BufferGeometry[] = [];
  const outline = () => new THREE.Shape([[-HALF, FOOT], [HALF, FOOT], [HALF, EAVES], [0, EAVES + PEAK], [-HALF, EAVES]].map(([x, y]) => new THREE.Vector2(x, y)));

  // The front with a hole for the window, a room behind it that is deep enough to stand in, and the rest of the house.
  const front = outline(), hole = arch(wide, high).getPoints(10).map((p) => p.add(new THREE.Vector2(0, sill)));
  front.holes.push(new THREE.Path(hole));
  biscuit.push(extrude(front, 0.2, 0.03, dough).translate(0, 0, FRONT - 0.23), extrude(outline(), DEEP - 1.15, 0, dough).translate(0, 0, FRONT - DEEP));
  for (const m of [-1, 1]) biscuit.push(box(0.2, EAVES - FOOT, 1, m * (HALF - 0.1), (EAVES + FOOT) / 2, FRONT - 0.7, dough));
  biscuit.push(box(HALF * 1.8, 0.12, 1, 0, sill - 0.12, FRONT - 0.7, dark), box(HALF * 1.8, 0.12, 1, 0, EAVES - 0.05, FRONT - 0.7, dark));

  // Its window: icing round it, a sill with snow, and open shutters.
  icing.push(piping(archLine(wide + 0.14, high + 0.07).map((p) => p.add(vec(0, sill, 0))), 0.055, FRONT + 0.03));
  biscuit.push(box(wide + 0.45, 0.13, 0.42, 0, sill - 0.08, FRONT + 0.16, dark));
  snow.push(pillow(wide + 0.45, 0.17, 0.4, 0, sill + 0.03, FRONT + 0.17));
  for (const m of [-1, 1]) {
    plain.push(box(0.4, high * 0.86, 0.07, m * (wide / 2 + 0.34), sill + high * 0.44, FRONT + 0.05, paintwork));
    for (const y of [0.3, 0.6]) icing.push(ring(0.085, 0.022, m * (wide / 2 + 0.34), sill + high * y, FRONT + 0.1));
    candy.push(paint(new THREE.CylinderGeometry(0.1, 0.1, EAVES - FOOT, 10).translate(m * HALF, (EAVES + FOOT) / 2, FRONT), '#fff'));
  }
  icing.push(ring(0.27, 0.045, 0, EAVES + 0.42, FRONT + 0.02));

  // The roof, and the chimney that comes through it.
  const lean = Math.atan2(PEAK, HALF), long = Math.hypot(PEAK, HALF) + 0.42;
  for (const m of [-1, 1]) {
    const slope = (g: THREE.BufferGeometry) => g.rotateZ(-m * lean).translate(m * (HALF / 2 + 0.13), EAVES + PEAK / 2 + 0.02, FRONT - DEEP / 2 + 0.1);
    biscuit.push(slope(box(long, 0.12, DEEP + 0.55, 0, 0, 0, dark)));
    snow.push(slope(pillow(long + 0.12, 0.42, DEEP + 0.65, 0, 0.15, 0)));
    icing.push(...scallops(long, 6, 0.16).map((g) => slope(g.translate(0, -0.05, DEEP / 2 + 0.3))));
  }
  const { x, y, z } = CHIMNEY;
  biscuit.push(box(0.62, 1.7, 0.62, x, y - 0.9, z, '#8a4a22'), box(0.8, 0.16, 0.8, x, y - 0.1, z, '#a5602f'), box(0.46, 0.04, 0.46, x, y, z, '#1a0d07'));

  // Under the cushion: a round bay with icing that drips from its edge and sugar buttons on it.
  biscuit.push(flatUv(paint(new THREE.CylinderGeometry(1.72, 1.72, 2.1, 36), dough)).translate(0, -1.4, 0));
  const rim = Array.from({ length: 25 }, (_, i) => vec(Math.sin((i / 24) * Math.PI * 2) * 1.76, -0.42, Math.cos((i / 24) * Math.PI * 2) * 1.76));
  icing.push(piping(rim, 0.09, 0));
  for (let i = 0; i < 18; i++) {
    const turn = (i / 18) * Math.PI * 2;
    icing.push(paint(new THREE.SphereGeometry(0.15, 8, 6).scale(1.5, i % 2 ? 1.5 : 1, 0.4).rotateY(turn).translate(Math.sin(turn) * 1.75, -0.52, Math.cos(turn) * 1.75), ICING));
    if (i % 2) plain.push(paint(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1, 0.5).rotateY(turn).translate(Math.sin(turn) * 1.74, -1.02, Math.cos(turn) * 1.74), ['#d8342b', '#3f9b62', '#f1b53a'][((i - 1) / 2) % 3]!));
  }
  return { biscuit, icing, plain, snow, candy };
}

const lathe = (line: [number, number][], round = 36) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), round);

// The snow on the round bay: as thick as a bed, and soft at its edge. It stands on 0, so that it can be pressed down.
const pillowRound = () => lathe([[1.66, -0.02], [1.98, 0.04], [2.16, 0.18], [2.13, 0.35], [1.94, 0.48], [1.5, 0.55], [0.8, 0.58], [0, 0.6]]);

// The heap that fills the chimney and hangs down over it on all sides.
function heap(): THREE.BufferGeometry {
  const runs = [0.3, 1.5, 2.4, 3.9, 5.2].map((turn, i) => new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.7 + 0.5 * (i % 2), 1).translate(Math.sin(turn) * 0.52, -0.12, Math.cos(turn) * 0.52));
  const all = [lathe([[0.4, -0.12], [0.62, -0.1], [0.8, 0.08], [0.86, 0.34], [0.78, 0.62], [0.56, 0.86], [0.28, 0.98], [0, 1.0]], 28), ...runs].map((g) => paint(g, '#fff'));
  return join(all);
}

// Long and short ones under the edge of the roof over the window.
function icicles(): THREE.BufferGeometry {
  return join([-1.25, -1.0, -0.78, 0.8, 1.02, 1.27].map((x, i) => paint(new THREE.ConeGeometry(0.06, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0).scale(1, 0.4 + 0.3 * ((i * 7) % 3) / 2, 1).translate(x, 0.12, 0.12), '#fff')));
}

// What shines when somebody is at home and warm: the wall behind them, darker than their icing so that their smile is seen, and the small
// round window under the roof.
function panes(): THREE.BufferGeometry[] {
  const small = new THREE.CircleGeometry(0.25, 18), { uv } = small.attributes;
  for (let i = 0; i < uv!.count; i++) uv!.setXY(i, 0.5, uv!.getY(i) * 0.2); // all of it as bright as the foot of the wall
  return [
    paint(new THREE.PlaneGeometry(2.3, 2.1).translate(0, 1.15, -2.68), '#e0701c'),
    paint(small.translate(0, 2.57, -1.84), '#ffb85a'),
  ];
}

const glass = (on: { value: number }, shown: { value: number }) => new THREE.ShaderMaterial({
  uniforms: { ...air, uOn: on, uShown: shown },
  transparent: true,
  vertexShader: 'attribute vec3 color; varying vec3 vColour, vP; varying vec2 vUv; void main() { vColour = color; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    ${AIR}
    uniform float uOn, uShown;
    varying vec3 vColour, vP;
    varying vec2 vUv;
    void main() {
      float flicker = 0.88 + 0.07 * sin(uTime * 2.3 + vP.x) + 0.05 * sin(uTime * 7.9 + vP.z);
      float dark = smoothstep(0.0, 0.6, vUv.y - 1.1 * max(0.0, abs(vUv.x - 0.5) - 0.08)); // behind a head, and not in the corners
      vec3 warm = vColour * flicker * mix(1.7, 0.34, dark), cold = vec3(0.020, 0.036, 0.075) * (0.6 + 0.8 * vUv.y);
      vec3 c = mix(cold, warm, uOn);
      gl_FragColor = vec4(mix(throughAir(c, vP), c, 0.45 * uOn), uShown);
    }`,
});
