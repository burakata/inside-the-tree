// The second player's robin as it is drawn, with the paper beside it, and the bubbles of the child and the mouse. Only the canvas is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Lamps } from '../src/draw/lamps.ts';
import { HIGH, WIDE } from '../src/draw/note.ts';
import { air } from '../src/draw/shade.ts';
import { landing } from '../src/draw/things.ts';
import { createView, follow, onPicture, resize, settle } from '../src/draw/view.ts';
import type { World } from '../src/draw/world.ts';
import { ASKS, newDare, stepDare } from '../src/rules/dare.ts';
import type { Hand } from '../src/hands.ts';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { errand } from '../src/rules/errand.ts';
import { createGoal } from '../src/rules/goal.ts';
import { beside, spotAt, type Vec } from '../src/rules/ground.ts';
import { paths } from '../src/rules/path.ts';
import type { Box } from '../src/rules/robin.ts';
import { newStar } from '../src/rules/star.ts';
import { fresh, lying } from '../src/rules/wishes.ts';
import type { Sound } from '../src/sound/notes.ts';

const anything: unknown = new Proxy(() => anything, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : anything), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => anything }) }, window: { matchMedia: () => ({ matches: false }) } });
const [{ createCompanion }, { createKeeper }, { createFlight }, { createLife }, { createSledge }] = await Promise.all([import('../src/companion.ts'), import('../src/doors.ts'), import('../src/draw/flight.ts'), import('../src/draw/life.ts'), import('../src/draw/sledge.ts')]);

const { ground, mainLength, oven, residents: [child] } = cookieBough, trip = errand(ground, mainLength, child!.at, oven.at), place = { ...cookieBough, things: lying(cookieBough.things, 2) }, wayTo = paths(ground);
const lamps = { add: () => {}, now: (_: unknown, into?: THREE.Vector3) => into?.set(0, 0, 0) } as unknown as Lamps;
const sound = anything as Sound, STEP = 1 / 30;
const STILL: Hand = { walk: { x: 0, y: 0 }, jump: false, floats: false, act: false, pad: false };
const PHONE = [390, 844], ACROSS = [736, 414], DESKTOP = [1280, 720], SIZES = [PHONE, ACROSS, DESKTOP] as const;

function begin([wide, high]: readonly number[], p: Vec, players: 1 | 2 = 2, face = 0) {
  const star = { ...newStar(p), face }, progress = fresh(), view = createView([], child!.at), robin = createFlight(lamps), life = createLife(place, trip, lamps), sledge = createSledge(place.ride, lamps), dare = newDare(), shell = place.ride.points[0]!;
  resize(view, wide!, high!);
  settle(view, ground, star);
  const { camera } = view, world = { robin, hat: new THREE.Vector3(), asks: (at: THREE.PerspectiveCamera) => life.asks(at) ?? sledge.asks(at) } as unknown as World;
  const goal = createGoal(place, wayTo), doors = createKeeper({ place, star, progress, view, sound }), companion = createCompanion({ place, star, progress, view, world, sound, doors, wayTo, goal }, players);
  // Where the map's button is: 48 large, 16 from the upper right corner.
  const button: Box = { left: (wide! - 128) / high!, right: (wide! - 32) / high!, low: 1 - 128 / high!, high: 1 - 32 / high! };
  companion.corner = { ...button, right: wide! / high!, high: 1 };
  const step = (hand: Partial<Hand> = {}) => {
    follow(view, ground, star, STEP);
    camera.updateMatrixWorld();
    air.uEye.value.copy(camera.position);
    life.show(progress, -1, star, camera.position, false, STEP);
    stepDare(dare, Math.hypot(star.p.x - shell.x, star.p.y - shell.y, star.p.z - shell.z), STEP);
    sledge.show({ riding: null, foot: false, dare, asks: false, pad: false }, star, camera.position, STEP);
    companion.step({ star: STILL, robin: { ...STILL, ...hand }, lit: false, watching: false, rides: false, child: null }, STEP);
  };
  return { star, goal, doors, flight: robin, robin: companion.robin!, progress, view, camera, button, bird: robin.root.children[0]!, dare, bubble: life.root.children.at(-1) as THREE.Mesh, mouse: sledge.root.children[1] as THREE.Mesh, paper: robin.root.getObjectByName('arrows')!, step, during: (seconds: number, hand?: Partial<Hand>) => { for (let t = 0; t < seconds; t += STEP) step(hand); } };
}

// In half heights of the picture, from its middle: all that is drawn of the bird, and a paper that faces the eye.
function drawn(camera: THREE.PerspectiveCamera, bird: THREE.Object3D): Box {
  const box = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity }, p = new THREE.Vector3();
  bird.traverse((it) => {
    if (!(it instanceof THREE.Mesh)) return;
    const at = it.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i += 3) {
      const { x, y } = p.fromBufferAttribute(at, i).applyMatrix4(it.matrixWorld).project(camera);
      Object.assign(box, { left: Math.min(box.left, x * camera.aspect), right: Math.max(box.right, x * camera.aspect), low: Math.min(box.low, y), high: Math.max(box.high, y) });
    }
  });
  return box;
}
function note(camera: THREE.PerspectiveCamera, { position, scale }: THREE.Object3D): Box {
  const { x, y, deep } = onPicture(camera, position), wide = scale.x / (deep * Math.tan((camera.fov * Math.PI) / 360));
  return { left: x * camera.aspect - wide / 2, right: x * camera.aspect + wide / 2, low: y, high: y + (wide * HIGH) / WIDE };
}
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.high, b.high) - Math.max(a.low, b.low));

for (const size of SIZES) {
  test(`the whole robin stays in the picture and clear of the map's button, wherever it is flown, ${size.join(' by ')}`, () => {
    const { robin, camera, button, bird, during, step } = begin(size, beside(ground, 90, 0).p);
    let nearest = Infinity;
    for (const [x, y] of [[1, 1], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, 1], [1, 1]] as const) {
      for (let t = 0; t < 1.6; t += STEP) {
        step({ walk: { x, y } });
        const box = drawn(camera, bird), where = `at ${robin.x.toFixed(2)}, ${robin.y.toFixed(2)}`;
        assert.ok(Math.max(-box.left, box.right) <= camera.aspect && Math.max(-box.low, box.high) <= 1, `outside ${where}: ${JSON.stringify(box)}`);
        assert.equal(over(box, button), 0, `behind the button ${where}`);
        nearest = Math.min(nearest, Math.hypot(Math.max(0, button.left - box.right), Math.max(0, button.low - box.high)));
      }
    }
    during(1);
    assert.ok(nearest < 0.3, `it is kept ${nearest.toFixed(2)} away from the corner`);
  });
}

// Seen while playing: it hovered in front of the number while it showed the key.
test('with one player the robin leaves the door free while it shows the key that opens it', () => {
  const stood = new Set<number>();
  for (const size of SIZES) for (const { n, at, faces, high } of place.doors) {
    if (high) continue;
    const by = (across: number, up: number, out: number): Vec => ({ x: at.x + Math.sin(faces) * out + Math.cos(faces) * across, y: at.y + up, z: at.z + Math.cos(faces) * out - Math.sin(faces) * across });
    for (const across of [-1.5, 0, 1.5]) for (const turned of [-0.8, 0.8]) {
      const spot = by(across, 0, 3.6), snow = spotAt(ground, spot);
      if (!snow) continue;
      stood.add(n);
      const { robin, view, camera, bird, during } = begin(size, { ...spot, y: snow.y }, 1, Math.atan2(at.x - spot.x, at.z - spot.z) + turned);
      during(4);
      assert.equal(robin, null);
      const corners = [by(-0.6, 0.1, 0.9), by(0.6, 0.1, 0.9), by(-0.6, 1.9, 0.9), by(0.6, 1.9, 0.9)].map((p) => onPicture(camera, p)), xs = corners.map(({ x }) => x * view.camera.aspect), ys = corners.map(({ y }) => y);
      const door = { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) }, hides = over(drawn(camera, bird), door) / ((door.right - door.left) * (door.high - door.low));
      assert.ok(hides < 0.1, `it hides ${(hides * 100).toFixed(0)} % of door ${n}, ${size.join(' by ')}, ${across} m to the side, turned by ${turned}`);
    }
  }
  assert.equal(stood.size, 4);
});

// Found in review: the picture of the key took the place of the way after a single step.
test('whoever stands at a shut door for long is still shown the way to go on', () => {
  const { at, faces } = place.doors.find(({ n }) => n === 3)!, spot = { x: at.x + Math.sin(faces) * 3.6, y: at.y, z: at.z + Math.cos(faces) * 3.6 };
  const { flight, step } = begin(DESKTOP, { ...spot, y: spotAt(ground, spot)!.y }, 1);
  let asks = 0, leads = 0;
  for (let t = 0; t < 30; t += STEP) {
    step();
    asks += flight.asks ? STEP : 0;
    leads += flight.leads ? STEP : 0;
  }
  assert.ok(leads > 4.5, `the way for ${leads.toFixed(1)} s`);
  assert.ok(asks > 15, `the key for ${asks.toFixed(1)} s`);
});

test('the high door opens when the robin is flown into it, and not when it only hovers there', () => {
  const door = place.doors.find(({ high }) => high)!, twig = ground.ways.find(({ id }) => id === 'roof-twig')!.points.at(-10)!;
  const { robin, progress, camera, step, during } = begin(DESKTOP, twig, 2, Math.atan2(door.at.x - twig.x, door.at.z - twig.z));
  during(1);
  const there = () => {
    const { x, y } = onPicture(camera, { ...door.at, y: door.at.y + 1.2 });
    assert.ok(Math.abs(x) < 0.8 && Math.abs(y) < 0.8, 'the door is in the picture');
    Object.assign(robin, { x, y });
  };
  for (let t = 0; t < 1; t += STEP) {
    there();
    step();
  }
  assert.deepEqual(progress.doors, [], 'it only hovers');
  there();
  step({ walk: { x: 0, y: 0.1 } });
  assert.deepEqual(progress.doors, [door.n]);
});

// Seen while playing with two: the robin and the paper with its keys stood before the room, and the beetles could not be seen.
for (const size of [[1920, 1080], PHONE]) for (const { n, at, faces, high } of place.doors) {
  test(`with two players nothing stands before what is behind door ${n}, ${size.join(' by ')}`, () => {
    const by = (across: number, up: number, out: number): Vec => ({ x: at.x + Math.sin(faces) * out + Math.cos(faces) * across, y: at.y + up, z: at.z + Math.cos(faces) * out - Math.sin(faces) * across });
    const twig = ground.ways.find(({ id }) => id === 'roof-twig')!.points.at(-10)!, spots = high ? [twig] : [-1.5, 0, 1.5].flatMap((across) => { const p = by(across, 0, 3.4), snow = spotAt(ground, p); return snow ? [{ ...p, y: snow.y }] : []; });
    assert.ok(spots.length, 'nowhere to stand');
    // Never flown, and flown to different places before it is let go: in front of the opening, over the star and beside both.
    for (const spot of spots) for (const flown of [null, [0, 0], [0.1, 0.35], [-0.2, -0.3], [0.6, 0.1], [0.4, 0.5]] as const) {
      const { doors, view, star, robin, camera, bird, paper, step, during } = begin(size, spot, 2, Math.atan2(at.x - spot.x, at.z - spot.z)), say = flown ? `flown to ${flown} and let go` : 'never flown';
      const looks = (seconds: number, hand?: Partial<Hand>) => {
        for (let t = 0; t < seconds; t += STEP) {
          doors.step({ walks: false, busy: false }, STEP);
          step(hand);
        }
      };
      during(0.5);
      assert.equal(paper.visible, true, 'its keys are shown until it has been flown');
      doors.open(n);
      looks(0.4);
      assert.equal(paper.visible, false, 'its keys stay before the room');
      if (flown) {
        looks(1, { walk: { x: 0.01, y: 0 } });
        [robin.x, robin.y] = flown;
      }
      looks(3);
      assert.equal(view.looksIn, true);
      assert.equal(paper.visible, false);
      const box = (points: Vec[]): Box => { const all = points.map((p) => onPicture(camera, p)); return { left: Math.min(...all.map(({ x }) => x)) * camera.aspect, right: Math.max(...all.map(({ x }) => x)) * camera.aspect, low: Math.min(...all.map(({ y }) => y)), high: Math.max(...all.map(({ y }) => y)) }; };
      const share = (it: Box, of: Box) => over(it, of) / ((of.right - of.left) * (of.high - of.low)), own = drawn(camera, bird);
      // As far as its wings reach in a whole second.
      for (let t = 0; t < 1; t += STEP) {
        looks(STEP / 2);
        const next = drawn(camera, bird);
        Object.assign(own, { left: Math.min(own.left, next.left), right: Math.max(own.right, next.right), low: Math.min(own.low, next.low), high: Math.max(own.high, next.high) });
      }
      const opening = box([by(-0.65, 0.28, 0.9), by(0.65, 0.28, 0.9), by(-0.65, 1.88, 0.9), by(0.65, 1.88, 0.9)]);
      assert.ok(share(own, opening) < 0.01, `it hides ${(share(own, opening) * 100).toFixed(0)} % of the room, ${say}, at ${robin.x.toFixed(2)}, ${robin.y.toFixed(2)}`);
      const feet = onPicture(camera, star.p), hat = onPicture(camera, { ...star.p, y: star.p.y + 2.4 }), arm = (hat.y - feet.y) * 0.27, body = { left: feet.x * camera.aspect - arm, right: feet.x * camera.aspect + arm, low: feet.y, high: hat.y };
      if (feet.deep > 1) assert.ok(share(own, body) < 0.05, `it hides ${(share(own, body) * 100).toFixed(0)} % of the star, ${say}`);
      assert.ok(own.left > -camera.aspect && own.right < camera.aspect && own.low > -1 && own.high < 1, `it is not all in the picture, ${say}`);
      // Whoever flies it is free to.
      const middle = { x: (opening.left + opening.right) / 2 / camera.aspect, y: (opening.low + opening.high) / 2 };
      for (let t = 0; t < 2; t += STEP) looks(STEP / 2, { walk: { x: Math.sign(middle.x - robin.x) * Math.min(1, Math.abs(middle.x - robin.x) * 8) || 0.001, y: Math.sign(middle.y - robin.y) * Math.min(1, Math.abs(middle.y - robin.y) * 8) } });
      assert.ok(Math.hypot(robin.x - middle.x, robin.y - middle.y) < 0.15, `it cannot be flown there, ${say}`);
    }
  });
}

// Seen while playing: with every bounce it changed its mind, and hung about before the ladybird.
test('beside a star that goes on bouncing at the high door the robin makes up its mind once', () => {
  const { n, at, faces } = place.doors.find(({ high }) => high)!, { at: cushion } = place.roofs![2]!, side = { x: (cushion.x + at.x) / 2, y: cushion.y, z: (cushion.z + at.z) / 2 };
  for (const size of [DESKTOP, PHONE]) for (const [x, y] of [[-0.38, 0.54], [-0.5, 0.1], [-0.3, 0.3], [0.4, 0]] as const) {
    const { doors, star, robin, camera, step } = begin(size, side, 2);
    let time = 0, before = 0, moving = 0, last = x as number;
    const looks = (seconds: number, each = () => {}) => {
      for (const end = time + seconds; time < end; time += STEP) {
        star.p.y = side.y + 3.3 * Math.abs(Math.sin(time * 2.6));
        doors.step({ walks: false, busy: false }, STEP);
        step();
        each();
      }
    };
    doors.open(n);
    looks(2);
    Object.assign(robin, { x, y });
    looks(6, () => {
      const middle = onPicture(camera, { x: at.x + Math.sin(faces) * 0.9, y: at.y + 1.08, z: at.z + Math.cos(faces) * 0.9 }), half = 0.65 / (middle.deep * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      if (Math.abs(robin.x - middle.x) < half && Math.abs(robin.y - middle.y) < half * camera.aspect * 1.2) before += STEP;
      if (Math.abs(robin.x - last) > 1e-4) moving += STEP;
      last = robin.x;
    });
    assert.ok(before < 1.4, `${before.toFixed(1)} s before the room, from ${x}, ${y}, ${size.join(' by ')}`);
    assert.ok(moving < 2.4, `under way for ${moving.toFixed(1)} s, from ${x}, ${y}, ${size.join(' by ')}`);
  }
});

test('sent to a button it brings it, also when the view is turned away meanwhile', () => {
  const thing = place.things.find(({ high }) => high)!, side = beside(ground, 288, 0).p;
  for (const turn of [-1.2, 1.2, -1.8, 1.8, -2.4, 2.4, Math.PI, -Math.PI]) for (const takes of [0.4, 0.8]) {
    const { robin, progress, view, camera, step } = begin(DESKTOP, side);
    for (let t = 0; t < 1; t += STEP) step();
    const seen = onPicture(camera, thing.at);
    [robin.x, robin.y] = [seen.x, seen.y];
    step({ act: true });
    assert.equal(robin.errand, thing.id, 'it has not been sent');
    let turned = 0;
    for (let t = 0; t < 8 && !progress.found.length; t += STEP) {
      if (Math.abs(turned) < Math.abs(turn)) view.look.x += (turn / takes) * STEP;
      turned += (turn / takes) * STEP;
      const had = robin.carries;
      step();
      assert.ok(Number.isFinite(robin.x + robin.y));
      const { x, deep } = onPicture(camera, thing.at);
      if (robin.carries && !had && (deep < 0 || Math.abs(x) > 1)) assert.ok(Math.abs(robin.x) > 0.7, `it has taken it out of the air at ${robin.x.toFixed(2)}, ${robin.y.toFixed(2)}`);
    }
    assert.deepEqual(progress.found, [thing.id], `turned by ${turn.toFixed(1)} in ${takes} s`);
  }
});

// Found in review: whoever had asked the way before was led away from the dark cone that the robin had just been sent to.
test('sent to the pine cone while it is dark, the robin calls the star there, whatever the goal was before', () => {
  const cone = place.things.find(({ cover }) => cover === 'dark')!, way = ground.ways.filter(({ id }) => id === 'hollow' || id === 'main-bough').flatMap(({ points }) => points); // from the bough above it is near, but a long way round
  let sent = 0;
  for (const p of way) {
    const far = Math.hypot(p.x - cone.at.x, p.y - cone.at.y, p.z - cone.at.z);
    if (far < 6 || far > 15) continue;
    const { star, robin, goal, progress, camera, step, during } = begin(DESKTOP, p);
    const before = goal(progress, beside(ground, 10, 0).p).id;
    during(0.5);
    const seen = onPicture(camera, landing(cone, progress));
    if (seen.deep < 1 || Math.abs(seen.x) > 0.8 || seen.y < -0.6 || seen.y > 0.75) continue;
    [robin.x, robin.y] = [seen.x, seen.y];
    step({ act: true });
    if (robin.errand !== cone.id) continue;
    sent++;
    during(1.5);
    assert.notEqual(before, cone.id);
    assert.equal(goal(progress, star.p).id, cone.id, `${far.toFixed(0)} m away`);
  }
  assert.ok(sent > 2, `only sent ${sent} times`);
});

for (const size of [DESKTOP, PHONE]) for (const back of [false, true]) {
  test(`the child, its bubble and the paper with the robin's keys can all be read, ${size.join(' by ')}, the star on its way ${back ? 'down' : 'up'}`, () => {
    const { star, robin, view, camera, bird, bubble, paper, during } = begin(size, beside(ground, 12, 0).p), { x, y } = robin, bad: string[] = [];
    let both = 0;
    for (let s = 12; s <= 44; s++) for (const side of [-1.2, 0.6]) {
      Object.assign(star.p, beside(ground, s, side).p);
      settle(view, ground, star);
      if (back) [view.yaw, view.back] = [view.yaw + Math.PI, true];
      Object.assign(robin, { x, y }); // each time as at the beginning, when nobody has flown it
      during(1.5);
      const asks = note(camera, bubble), all = (asks.right - asks.left) * (asks.high - asks.low);
      if (!bubble.visible || onPicture(camera, bubble.position).deep < 1 || over(asks, { left: -camera.aspect, right: camera.aspect, low: -1, high: 1 }) < all / 2) continue;
      assert.ok(paper.visible);
      both++;
      const [keys, own] = [note(camera, paper), drawn(camera, bird)].map((it) => over(it, asks) / all);
      if (keys! > 0.01 || own! > 0.01) bad.push(`${s} along, ${side} beside: ${(keys! * 100).toFixed(0)}% under the paper, ${(own! * 100).toFixed(0)}% under the robin`);
    }
    assert.ok(both > 12, `only ${both} times`);
    assert.deepEqual(bad, []);
  });
}

for (const size of [DESKTOP, PHONE]) {
  test(`the mouse's bubble and the paper with the robin's keys can both be read when nobody has flown the robin yet, ${size.join(' by ')}`, () => {
    const { star, robin, view, camera, bird, mouse, paper, dare, during } = begin(size, beside(ground, 12, 0).p), own = { x: robin.x, y: robin.y }, bad: string[] = [];
    let both = 0;
    const shell = place.ride.points[0]!, { at } = ground.pads.find(({ id }) => id === 'clearing')!, from = Math.atan2(at.x - shell.x, at.z - shell.z);
    for (const far of [2.5, 3.5, 4.5, 5.5, 6]) for (const round of [-0.5, 0, 0.5]) for (const turned of [-0.3, 0, 0.3]) for (const [x, y] of [[own.x, own.y], [0.1, 0.4], [0.5, 0.5], [-0.3, 0.3]] as const) {
      const p = { x: shell.x + Math.sin(from + round) * far, y: at.y, z: shell.z + Math.cos(from + round) * far };
      Object.assign(star.p, { ...p, y: spotAt(ground, p)?.y ?? at.y });
      settle(view, ground, star);
      view.yaw = Math.atan2(shell.x - p.x, shell.z - p.z) + turned;
      Object.assign(robin, { x, y }); // where it began, or where it has gone to make room for the child before
      Object.assign(dare, newDare());
      during(ASKS + 1);
      const asks = note(camera, mouse), all = (asks.right - asks.left) * (asks.high - asks.low);
      if (!mouse.visible || onPicture(camera, mouse.position).deep < 1 || over(asks, { left: -camera.aspect, right: camera.aspect, low: -1, high: 1 }) < all / 2) continue;
      assert.ok(paper.visible);
      both++;
      const [keys, itself] = [note(camera, paper), drawn(camera, bird)].map((it) => over(it, asks) / all);
      if (keys! > 0.01 || itself! > 0.01) bad.push(`${far} m away, ${round} round it, turned ${turned}, robin from ${x.toFixed(1)}, ${y.toFixed(1)}: ${(keys! * 100).toFixed(0)}% under the paper, ${(itself! * 100).toFixed(0)}% under the robin`);
    }
    assert.ok(both > 5, `only ${both} times`);
    assert.deepEqual(bad, []);
  });
}
