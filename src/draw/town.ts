// The town in the trunk: doors and windows cut into the bark, the bakery, and gingerbread houses on its square.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Pad } from '../rules/ground.ts';
import { arch, archLine, baked, box, DOUGH, extrude, ICING, oven, pillow, piping, ring, scallops, standing, stepAside, type Free, type Parts } from './baking.ts';
import type { Halo } from './bulbs.ts';
import { ALWAYS, type Lamps } from './lamps.ts';
import { AIR, air, FIRE } from './shade.ts';
import { dice, paint, UP, vec } from './shapes.ts';
import { round, trunkRadius } from './tree.ts';

const GLOW = ['#ffc074', '#ffcd8a', '#ffb060', '#ffdca4'], DOORS = ['#7d2620', '#2f5d49', '#2c4a72'];

type Made = { parts: Parts; lamps: { p: THREE.Vector3; colour: string; power: number; when?: number }[] }; // when: only once the light has come so far
type House = Made & { at: THREE.Vector3; r: number }; // r: how wide a house is that stands free, 0 for one in the trunk
export type Town = {
  halos: Halo[];
  chimney: THREE.Vector3; // of the bakery
  mounds: Pad[]; // the snow the free houses stand on, outside where the star walks
  build(): THREE.Group;
  // Leaves out what is behind the trunk, and fades a free house that hides the star.
  hide(eye: THREE.Vector3, star: THREE.Vector3): void;
};

const SIDES = 6, STOREY = 22; // the town is drawn in blocks: so many round the trunk, each so high

export function createTown(place: Place, lamps: Lamps): Town {
  const { ground } = place, bakery = ground.pads.find((pad) => pad.id === 'bakery')!;
  const chance = dice(12), { roll, pick } = chance;
  const blocks: { group: THREE.Object3D; out: THREE.Vector3 }[] = [], free: Free[] = [];
  const houses: House[] = [], mounds: Pad[] = [], taken: [number, number][] = [], chimney = vec(-1.75, 5.35, 0.35), fire = new THREE.ShapeGeometry(arch(3.1, 2.5, 0.9), 10).translate(-0.95, 0.75, 0.15);

  const put = (house: Made, p: THREE.Vector3, turn: number, size: number, r = 0) => {
    const move = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(UP, turn), vec(size, size, size));
    for (const list of Object.values(house.parts)) for (const g of list) g.applyMatrix4(move);
    for (const lamp of house.lamps) {
      lamp.p.applyMatrix4(move);
      lamp.power *= size;
    }
    houses.push({ ...house, at: p.clone(), r });
  };
  // Set into the bark, looking straight out of the trunk.
  const intoTrunk = (house: Made, degrees: number, y: number, size: number) => {
    put(house, round(degrees, trunkRadius(y) + 0.42, y), Math.PI / 2 - (degrees * Math.PI) / 180, size);
    taken.push([degrees, y]);
  };

  alongTheWay();
  elsewhereOnTheTrunk();
  square();
  const lit = houses.flatMap((house) => house.lamps);
  // What a window throws on the biscuits is paler than the window, or everything round it turns orange.
  for (const { p, colour, power, when = ALWAYS } of lit) lamps.add(p, new THREE.Color(colour).lerp(new THREE.Color('#fff'), 0.4), power * 0.42, when);

  return {
    chimney,
    mounds,
    halos: lit.map(({ p, colour, power, when = ALWAYS }) => ({ p, colour, size: 3.1 * Math.max(power, 0.7), when, power: 0.26 })),
    build() {
      const root = new THREE.Group(), material = oven();
      const sideOf = (p: THREE.Vector3) => Math.round((Math.atan2(p.z, p.x) / (Math.PI * 2)) * SIDES + SIDES) % SIDES;
      const byBlock = new Map<string, House[]>();
      for (const house of houses) {
        if (house.r) {
          free.push(standing(house.parts, house.at, house.r, lamps));
          continue;
        }
        const name = `${sideOf(house.at)} ${Math.floor(house.at.y / STOREY)}`;
        byBlock.set(name, [...(byBlock.get(name) ?? []), house]);
      }
      for (const block of byBlock.values()) {
        const group = baked(block.map((house) => house.parts), material, lamps), turn = (sideOf(block[0]!.at) / SIDES) * Math.PI * 2;
        blocks.push({ group, out: vec(Math.cos(turn), 0, Math.sin(turn)) });
        root.add(group);
      }
      for (const { group } of free) root.add(group);
      const flames = new THREE.Mesh(fire, ovenFire(place.oven.from));
      flames.renderOrder = FIRE;
      root.add(flames);
      return root;
    },
    hide(eye, star) {
      // How far round the trunk one can see from here, and half a block more.
      const far = Math.hypot(eye.x, eye.z), seen = Math.acos(Math.min(1, trunkRadius(eye.y) / far)) + Math.PI / SIDES + 0.15;
      for (const { group, out } of blocks) group.visible = (out.x * eye.x + out.z * eye.z) / far > Math.cos(Math.min(seen, Math.PI));
      stepAside(free, eye, star);
    },
  };

  // Doors and windows at eye level all the way round the ledge and up the stair.
  function alongTheWay() {
    for (const way of ground.ways.filter((w) => w.kind !== 'bough')) {
      const GAP = way.kind === 'ledge' ? 3.1 : 2.9;
      let run = 0, next = 1.6, count = 0;
      way.points.forEach((p, i) => {
        if (i) run += Math.hypot(p.x - way.points[i - 1]!.x, p.z - way.points[i - 1]!.z);
        if (run < next) return;
        next += GAP;
        const degrees = (Math.atan2(p.z, p.x) * 180) / Math.PI, door = count++ % 3 === 1;
        if (way.kind === 'ledge' && Math.hypot(p.x - bakery.at.x, p.z - bakery.at.z) < 9.2) return taken.push([degrees, p.y + 2]), undefined;
        intoTrunk(front(door, true, true), degrees, p.y + (door ? 0.1 : 1.1), door ? 1.12 : 1);
      });
    }
  }

  // The rest of the town. Further up everyone is asleep.
  function elsewhereOnTheTrunk() {
    const nearWay = (p: THREE.Vector3) => ground.ways.some((way) => way.points.some((q) => p.y > q.y - 2.8 && p.y < q.y + 3.6 && Math.hypot(p.x - q.x, p.z - q.z) < 4.4));
    for (let i = 0; i < 2500 && taken.length < 170; i++) {
      const degrees = roll(-180, 180), y = roll(-42, 84);
      const crowded = taken.some(([d, z]) => Math.abs(z - y) < 3.1 && Math.abs(((d - degrees + 540) % 360) - 180) * (Math.PI / 180) * trunkRadius(y) < 2.7);
      if (crowded || nearWay(round(degrees, trunkRadius(y) + 1, y))) continue;
      intoTrunk(front(chance.chance(0.12), roll(30, 62) > y, false), degrees, y, roll(0.85, 1.35));
    }
  }

  // The bakery in the trunk, and three small houses round the square in front of it, with their doors at its edge.
  function square() {
    const degrees = (Math.atan2(bakery.at.z, bakery.at.x) * 180) / Math.PI;
    const at = round(degrees, trunkRadius(bakery.at.y) + 0.45, bakery.at.y + 0.1), turn = Math.PI / 2 - (degrees * Math.PI) / 180;
    put(bakeryFront(), at, turn, 1);
    for (const it of [fire, chimney] as const) it.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(at));
    for (const { at, size, tall } of place.houses) {
      const p = vec(at.x, at.y + 0.02, at.z), middle = round(degrees, Math.hypot(bakery.at.x, bakery.at.z) - 2, 0);
      put(cottage(tall), p, Math.atan2(middle.x - p.x, middle.z - p.z), size, 1.75 * size);
      mounds.push({ id: `house ${mounds.length}`, at: vec(p.x, at.y - 0.04, p.z), r: 2.2 * size });
    }
  }

  /* ----- houses, each at 0, 0 looking along z ----- */

  // A door or a window in the bark, with a gingerbread frame and a small snowy roof. `close`: the star comes right up to it.
  function front(door: boolean, awake: boolean, close: boolean): Made {
    const wide = door ? 1.15 : 0.95, high = door ? 2 : 1.35, dough = pick(DOUGH), glow = awake ? pick(GLOW) : '#1d2c52';
    const frame = arch(wide + 0.36, high + 0.2);
    frame.holes.push(arch(wide, high));
    const round1 = close ? 8 : 4;
    const biscuit = [extrude(frame, 0.36, close ? 0.04 : 0, dough, round1), extrude(arch(wide + 0.34, high + 0.2), 0.8, 0, dough, round1).translate(0, 0, -0.8)];
    const icing = close ? [piping(archLine(wide + 0.18, high + 0.1), 0.045, 0.4)] : [], pane: THREE.BufferGeometry[] = [], plain: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [];
    if (door) {
      plain.push(extrude(arch(wide, high), 0.1, 0, pick(DOORS)));
      pane.push(paint(new THREE.CircleGeometry(0.24, 14).translate(0, high - wide / 2, 0.12), glow));
      gold.push(paint(new THREE.SphereGeometry(0.06, 8, 6).translate(wide * 0.34, high * 0.45, 0.16), '#fff'));
      if (close) icing.push(ring(0.27, 0.03, 0, high - wide / 2, 0.12));
    } else {
      pane.push(paint(new THREE.ShapeGeometry(arch(wide, high), 9).translate(0, 0, 0.05), glow));
      biscuit.push(box(0.07, high, 0.07, 0, high / 2, 0.12, dough), box(wide, 0.07, 0.07, 0, high * 0.45, 0.12, dough), box(wide + 0.5, 0.12, 0.5, 0, -0.08, 0.2, dough));
      snow.push(pillow(wide + 0.5, 0.2, 0.46, 0, 0.02, 0.24, close));
    }
    for (const m of [-1, 1]) {
      const slope = (g: THREE.BufferGeometry) => g.rotateZ(-m * 0.62).translate(m * wide * 0.33, high + 0.38, 0.3);
      biscuit.push(slope(box((wide + 0.9) * 0.58, 0.1, 0.85, 0, 0, 0, dough)));
      snow.push(slope(pillow((wide + 0.95) * 0.6, 0.24, 0.92, 0, 0.09, 0.02, close)));
    }
    return { parts: { biscuit, icing, pane, plain, gold, snow }, lamps: awake ? [{ p: vec(0, high * 0.45, 0.95), colour: glow, power: door ? 0.8 : 1 }] : [] };
  }

  // One wide shop window and a door under a striped awning.
  function bakeryFront(): Made {
    const dough = '#b06a33', biscuit: THREE.BufferGeometry[] = [], icing: THREE.BufferGeometry[] = [], pane: THREE.BufferGeometry[] = [], plain: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [];
    const shop = arch(3.1, 2.5, 0.9), wall = new THREE.Shape([[-3.1, 0], [3.1, 0], [3.1, 3.3], [0, 4.9], [-3.1, 3.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    const hole = arch(3.1, 2.5, 0.9), way = arch(1.25, 2.3);
    const shift = (s: THREE.Shape, x: number, y: number) => new THREE.Path(s.getPoints(10).map((p) => new THREE.Vector2(p.x + x, p.y + y)));
    wall.holes.push(shift(hole, -0.95, 0.75), shift(way, 1.9, 0));
    biscuit.push(extrude(wall, 0.5, 0.05, dough), extrude(new THREE.Shape(wall.getPoints()), 1.4, 0, dough).translate(0, 0, -1.4));
    pane.push(paint(new THREE.ShapeGeometry(shop, 10).translate(-0.95, 0.75, 0.12), '#8a4a1c'), paint(new THREE.CircleGeometry(0.42, 18).translate(0, 3.85, 0.56), '#ffc978'));
    icing.push(piping(archLine(3.3, 2.6, 0.95).map((p) => p.add(vec(-0.95, 0.72, 0))), 0.07, 0.56), piping(archLine(1.42, 2.4).map((p) => p.add(vec(1.9, 0, 0))), 0.06, 0.56), ring(0.47, 0.06, 0, 3.85, 0.56));
    plain.push(extrude(arch(1.25, 2.3), 0.12, 0, '#7d2620').translate(1.9, 0, 0.1));
    pane.push(paint(new THREE.CircleGeometry(0.3, 16).translate(1.9, 1.62, 0.24), '#ffb85a'));
    gold.push(paint(new THREE.SphereGeometry(0.075, 10, 8).translate(2.32, 1.02, 0.3), '#fff'));
    for (const y of [1.55, 2.2]) biscuit.push(box(2.9, 0.07, 0.3, -0.95, y, 0.28, '#7a4320'));
    // Loaves and buns on the shelves, dark against the light.
    for (let i = 0; i < 13; i++) {
      const row = i % 2, bun = new THREE.SphereGeometry(roll(0.12, 0.19), 9, 7).scale(roll(1, 1.7), 0.75, 1);
      biscuit.push(paint(bun.translate(-2.2 + i * 0.205, (row ? 2.24 : 1.59) + 0.1, 0.32), pick(['#c98238', '#b8692f', '#8a4a1f'])));
    }
    // The awning: stripes of red and white, one biscuit deep.
    for (let i = 0; i < 9; i++) {
      const strip = box(0.4, 0.07, 1.15, 0, 0, 0.55, '#fff').rotateX(0.5).translate(-2.55 + i * 0.4, 3.32, 0.45);
      plain.push(paint(strip, i % 2 ? ICING : '#a8231c'));
      plain.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 12, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateZ(-Math.PI / 2).translate(-2.55 + i * 0.4, 2.77, 1.5), i % 2 ? ICING : '#a8231c'));
    }
    for (const m of [-1, 1]) {
      const slope = (g: THREE.BufferGeometry) => g.rotateZ(-m * 0.476).translate(m * 1.62, 4.18, 0.28);
      biscuit.push(slope(box(3.75, 0.16, 1.5, 0, 0, 0, '#8d4f24')));
      snow.push(slope(pillow(3.85, 0.42, 1.6, 0, 0.16, 0.03)));
      icing.push(...scallops(3.6, 8, 0.21).map((g) => slope(g.translate(0, -0.1, 0.78))));
    }
    biscuit.push(box(0.62, 1.5, 0.62, -1.75, 4.55, 0.35, '#8a4a22'), box(0.8, 0.16, 0.8, -1.75, 5.25, 0.35, '#a5602f'));
    snow.push(pillow(0.86, 0.26, 0.86, -1.75, 5.36, 0.35));
    return { parts: { biscuit, icing, pane, plain, gold, snow }, lamps: [{ p: vec(-0.95, 1.6, 1.7), colour: '#ffb24e', power: 2.4, when: place.oven.from }, { p: vec(1.9, 1.7, 1.3), colour: '#ffb24e', power: 1.4 }] };
  }

  // A gingerbread house that stands on its own.
  function cottage(tall: number): Made {
    const W = 1.25, D = 1.15, dough = pick(DOUGH), glow = pick(GLOW), PEAK = 1.35;
    const gable = new THREE.Shape([[-W, 0], [W, 0], [W, tall], [0, tall + PEAK], [-W, tall]].map(([x, y]) => new THREE.Vector2(x, y)));
    const biscuit = [extrude(gable, D * 2 - 0.1, 0.05, dough).translate(0, 0, -D + 0.05)], icing: THREE.BufferGeometry[] = [], pane: THREE.BufferGeometry[] = [], plain: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [], candy: THREE.BufferGeometry[] = [];
    const face = D + 0.06;
    plain.push(extrude(arch(0.72, 1.25), 0.06, 0, pick(DOORS)).translate(-0.42, 0, face - 0.02));
    icing.push(piping(archLine(0.8, 1.3).map((p) => p.add(vec(-0.42, 0, 0))), 0.045, face));
    gold.push(paint(new THREE.SphereGeometry(0.045, 8, 6).translate(-0.18, 0.6, face + 0.08), '#fff'));
    const window = (x: number, y: number, size: number, z: number, turn: number) => {
      const place = (g: THREE.BufferGeometry) => g.translate(0, 0, z).rotateY(turn);
      pane.push(place(paint(new THREE.PlaneGeometry(size, size).translate(x, y, 0.01), glow)));
      const s = size / 2 + 0.02;
      icing.push(place(piping([vec(x - s, y - s, 0), vec(x + s, y - s, 0), vec(x + s, y + s, 0), vec(x - s, y + s, 0), vec(x - s, y - s, 0)], 0.04, 0, false)),
        place(box(0.035, size, 0.04, x, y, 0.02, ICING)), place(box(size, 0.035, 0.04, x, y, 0.02, ICING)));
    };
    window(0.6, 0.95, 0.52, face, 0);
    window(0, tall + 0.25, 0.44, face, 0);
    window(0, 1.05, 0.6, W + 0.06, Math.PI / 2);
    window(0, 1.05, 0.6, W + 0.06, -Math.PI / 2);
    const lean = Math.atan2(PEAK, W), long = Math.hypot(PEAK, W) + 0.3;
    for (const m of [-1, 1]) {
      const slope = (g: THREE.BufferGeometry) => g.rotateZ(-m * lean).translate(m * (W / 2 + 0.1), tall + PEAK / 2 + 0.03, 0);
      biscuit.push(slope(box(long, 0.12, D * 2 + 0.5, 0, 0, 0, '#8d4f24')));
      snow.push(slope(pillow(long + 0.1, 0.4, D * 2 + 0.6, 0, 0.15, 0)));
      icing.push(...scallops(long, 5, 0.17).map((g) => slope(g.translate(0, -0.05, D + 0.27))));
      candy.push(paint(new THREE.CylinderGeometry(0.1, 0.1, tall, 10).translate(m * (W + 0.02), tall / 2, face), '#fff'));
      for (let i = 0; i < 3; i++) plain.push(paint(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1, 0.6).translate(m * (0.28 + i * 0.3), tall + PEAK - 0.42 - i * 0.33, face + 0.02), pick(['#d8342b', '#3f9b62', '#f1b53a', '#e77fa0'])));
    }
    biscuit.push(box(0.46, 1.1, 0.46, 0.55, tall + 1.15, -0.2, '#8a4a22'));
    snow.push(pillow(0.62, 0.3, 0.62, 0.55, tall + 1.74, -0.2));
    return { parts: { biscuit, icing, pane, plain, snow, gold, candy }, lamps: [{ p: vec(0.5, 0.9, D + 1), colour: glow, power: 1.5 }, { p: vec(1.95, 1, 0), colour: glow, power: 0.8 }, { p: vec(-1.95, 1, 0), colour: glow, power: 0.8 }] };
  }
}

// The fire in the bakery's oven, seen through the window, with the baker's shadow going to and fro in front of it.
const ovenFire = (when: number) => new THREE.ShaderMaterial({
  uniforms: air,
  transparent: true,
  depthWrite: false,
  vertexShader: 'varying vec2 vHere; varying vec3 vP; void main() { vHere = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    ${AIR}
    varying vec2 vHere; // x from -1.55 to 1.55, y from 0 to 2.5
    varying vec3 vP;
    void main() {
      float on = lit(${when.toFixed(1)}) * clearOf(vP);
      if (on < 0.01) discard;
      float flicker = 0.9 + 0.07 * sin(uTime * 8.3) + 0.06 * sin(uTime * 13.7 + 1.0);
      float fire = exp(-dot((vHere - vec2(0.0, 0.35)) * vec2(0.75, 1.0), (vHere - vec2(0.0, 0.35)) * vec2(0.75, 1.0)));
      vec3 c = mix(vec3(0.95, 0.30, 0.06), vec3(2.0, 1.0, 0.36), fire) * flicker;
      float x = vHere.x - 1.15 * sin(uTime * 0.45) - 0.1 * sin(uTime * 2.1);
      float body = min(length(vec2(x, (vHere.y - 0.55) * 0.62)) - 0.34, length(vec2(x, vHere.y - 1.32)) - 0.3);
      body = min(body, length(vec2(x, (vHere.y - 1.72) * 1.3)) - 0.24);
      c *= mix(0.2, 1.0, smoothstep(-0.03, 0.07, body));
      gl_FragColor = vec4(c, on);
    }`,
});
