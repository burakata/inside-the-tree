// What a player gets for a door: the key opens it, and then the view looks in over the star's shoulder until somebody walks on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeeper } from '../src/doors.ts';
import { createView, follow, inTheWorld, lookAround, onPicture, rejoin, resize, settle } from '../src/draw/view.ts';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { doorAt } from '../src/rules/doors.ts';
import { spotAt, type Vec } from '../src/rules/ground.ts';
import { newStar, stepStar } from '../src/rules/star.ts';
import { fresh } from '../src/rules/wishes.ts';
import type { Sound } from '../src/sound/notes.ts';

const { ground, doors } = cookieBough, STEP = 1 / 30, SIZES = [[1920, 1080], [768, 1024], [390, 844]] as const;
const NOWHERE = { x: 0, y: 0 }, FORWARD = { x: 0, y: 1 };
const door = (n: number) => doors.find((it) => it.n === n)!;

// From a door's own place: `across` to its right as one looks at it, `out` in front of it.
function by({ at, faces }: (typeof doors)[number], across: number, up: number, out: number): Vec {
  return { x: at.x + Math.sin(faces) * out + Math.cos(faces) * across, y: at.y + up, z: at.z + Math.cos(faces) * out - Math.sin(faces) * across };
}
// Everywhere on the snow from where the key opens it, half a metre apart.
const places = (n: number) => Array.from({ length: 23 * 12 }, (_, i) => by(door(n), (i % 23) * 0.5 - 5.5, 1, Math.floor(i / 23) * 0.5))
  .flatMap((p) => { const spot = spotAt(ground, p); return spot && Math.abs(spot.y - door(n).at.y) < 2 && doorAt(doors, { ...p, y: spot.y })?.n === n ? [{ ...p, y: spot.y }] : []; });

function begin(p: Vec, [wide, high]: readonly [number, number] = SIZES[0]) {
  const star = newStar(p), progress = fresh(), view = createView(), heard: string[] = [];
  const sound = new Proxy({}, { get: (_, name) => (...told: unknown[]) => heard.push([name, ...told].join(' ')) }) as Sound;
  resize(view, wide, high);
  settle(view, ground, star);
  const keeper = createKeeper({ place: cookieBough, star, progress, view, sound });
  const during = (seconds: number, walk = NOWHERE, busy = false) => {
    for (let time = 0; time < seconds; time += STEP) {
      stepStar(star, { ...((!walk.y && keeper.backs()) || inTheWorld(view, ground, star, walk)), jump: false }, ground, STEP);
      keeper.step({ walks: walk.y !== 0, busy }, STEP);
      if (!busy) follow(view, ground, star, STEP);
    }
  };
  return { star, progress, view, keeper, heard, during };
}

for (const size of SIZES) {
  test(`wherever the star opens a door, what is behind it can be seen, ${size.join(' by ')}`, () => {
    for (const { n } of doors.filter(({ high }) => !high)) {
      const all = places(n);
      assert.ok(all.length > 8, `only ${all.length} places at door ${n}`);
      for (const p of all) {
        const { star, view, keeper, during } = begin(p, size);
        assert.ok(keeper.unlock());
        during(3);
        const { camera } = view, say = `door ${n} from ${Math.hypot(p.x - door(n).at.x, p.z - door(n).at.z).toFixed(1)} m`;
        const low = onPicture(camera, by(door(n), 0, 0.3, 0.9)), high = onPicture(camera, by(door(n), 0, 1.85, 0.9));
        assert.ok(high.y - low.y > (size[0] > size[1] ? 0.8 : 0.45), `only ${((high.y - low.y) / 2).toFixed(2)} of the picture high, ${say}`);
        // The middle of the room and what is on both sides of it. The star is 1.8 wide.
        const feet = onPicture(camera, star.p), half = 0.9 / (feet.deep * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
        for (const across of [-0.3, 0, 0.3]) {
          const seen = onPicture(camera, by(door(n), across, 0.8, 0.3));
          assert.ok(seen.deep > 1 && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.8, `out of the picture, ${say}`);
          assert.ok(Math.abs(seen.x - feet.x) > half, `the star stands before it, ${say}`);
        }
      }
    }
  });
}

test('the high door is seen from in front, wherever the star is', () => {
  for (const size of SIZES) {
    const { view, keeper, during } = begin(cookieBough.roofs[2]!.at, size);
    keeper.open(21);
    during(3);
    const { x, y } = onPicture(view.camera, by(door(21), 0, 1, 0.5));
    assert.ok(Math.abs(x) < 0.1 && Math.abs(y) < 0.2);
  }
});

test('a door opens once, and then the key is free again', () => {
  const { keeper, progress, heard, during } = begin(places(8)[0]!);
  assert.ok(keeper.closed());
  assert.equal(keeper.unlock(), true);
  assert.equal(keeper.closed(), null);
  assert.equal(keeper.unlock(), false);
  keeper.open(8);
  during(1);
  assert.deepEqual(progress, { ...fresh(), doors: [8] });
  assert.deepEqual(heard, ['door 8']);
  const elsewhere = begin(cookieBough.start);
  assert.equal(elsewhere.keeper.closed() || elsewhere.keeper.unlock(), false);
});

test('whoever walks on has the usual view back, and whoever turns to the door again looks in again', () => {
  const { view, keeper, star, during } = begin(places(3)[0]!), usual = view.camera.fov;
  keeper.unlock();
  during(2);
  assert.ok(view.into > 0.95 && view.camera.fov < usual - 5);
  const before = { ...star.p };
  during(3, FORWARD);
  assert.ok(Math.hypot(star.p.x - before.x, star.p.z - before.z) > 5, 'the star walks');
  assert.equal(view.into, 0);
  assert.equal(view.camera.fov, usual);
  Object.assign(star.p, before);
  star.face = Math.atan2(before.x - door(3).at.x, before.z - door(3).at.z); // its back to the door
  during(2);
  assert.equal(view.looksIn, false, 'it looks elsewhere');
  star.face += Math.PI;
  during(2);
  assert.equal(view.looksIn, true);
});

test('a door that is opened on the way is looked into only when the star stands still', () => {
  const all = places(17), { star, view, keeper, during } = begin(all[Math.floor(all.length / 2)]!);
  keeper.unlock();
  during(0.4, FORWARD);
  assert.equal(doorAt(doors, star.p)?.n, 17, 'it is still there');
  assert.equal(view.looksIn, false);
  during(0.1);
  assert.equal(view.looksIn, true);
});

// Found in review: for three seconds after it had opened, the view flew back to a door that the star had left.
test('whoever has walked on from a door is not called back to it, however soon they stop', () => {
  for (const { n } of doors.filter(({ high }) => !high)) for (const waits of [0, 0.7]) for (const walks of [1, 1.5, 2, 2.5]) for (const size of SIZES) {
    const { view, keeper, star, during } = begin(places(n)[0]!, size);
    keeper.unlock();
    if (waits) during(waits);
    during(walks, FORWARD);
    const left = doorAt(doors, star.p)?.n !== n;
    during(0.3);
    if (left || waits) assert.equal(view.looksIn, false, `door ${n}, ${walks} s on after ${waits} s`);
  }
});

test('whoever has walked on from the high door is not called back to it either', () => {
  const high = doors.find((it) => it.high)!, { view, keeper, during } = begin(cookieBough.ground.ways.find(({ id }) => id === 'roof-twig')!.points.at(-10)!);
  keeper.open(high.n);
  during(0.5);
  assert.equal(view.looksIn, true);
  during(0.5, FORWARD);
  during(0.5);
  assert.equal(view.looksIn, false);
});

// Found in review: it did nothing that could be seen, and then the star walked off to where the view had been turned.
test('looking round by hand while the view looks in changes nothing for later', () => {
  const { view, keeper, during } = begin(places(3)[0]!), before = { ...view.look };
  keeper.unlock();
  during(1);
  lookAround(view, 500, 120);
  assert.deepEqual(view.look, before);
  during(1, FORWARD);
  lookAround(view, 500, 0);
  assert.notDeepEqual(view.look, before);
});

// Found in review: it turned its back on the door while it stepped away from it.
test('the star keeps its eyes on the door while it steps back', () => {
  for (const { n, at } of doors.filter(({ high }) => !high)) {
    const near = by(door(n), 0, 0, 1.6), far = (p: Vec) => Math.hypot(p.x - near.x, p.z - near.z), p = places(n).sort((a, b) => far(a) - far(b))[0]!, { star, keeper, during } = begin(p);
    star.face = Math.atan2(at.x - p.x, at.z - p.z);
    keeper.unlock();
    for (let i = 0; i < 60; i++) {
      during(STEP);
      const off = Math.atan2(at.x - star.p.x, at.z - star.p.z) - star.face;
      assert.ok(Math.cos(off) > 0.8, `door ${n}: turned ${((Math.acos(Math.cos(off)) * 180) / Math.PI).toFixed(0)} degrees away`);
    }
    assert.ok(Math.hypot(star.p.x - p.x, star.p.z - p.z) > 0.5, 'it steps back');
  }
});

test('the view leaves the door at once when it is needed elsewhere, and a new size of the window does no harm', () => {
  const { view, keeper, star, during } = begin(places(12)[0]!), usual = view.camera.fov;
  keeper.unlock();
  during(2);
  resize(view, 1280, 720);
  assert.ok(view.camera.fov > 10 && view.camera.fov < usual);
  during(STEP, NOWHERE, true);
  assert.equal(view.looksIn, false);
  rejoin(view, star);
  assert.equal(view.camera.fov, usual);
  assert.equal(view.into, 0);
});

test('only the choir is heard, a note at a time, and only while somebody looks in', () => {
  const choir = begin(places(12)[0]!), cards = begin(places(3)[0]!);
  for (const { keeper, during } of [choir, cards]) {
    keeper.unlock();
    during(3.2);
  }
  assert.deepEqual(cards.heard, ['door 3']);
  assert.deepEqual(choir.heard.slice(0, 4), ['door 12', 'sings 0', 'sings 1', 'sings 2']);
  const many = choir.heard.length;
  assert.ok(many < 9, `${many} notes`);
  choir.during(1, FORWARD);
  assert.equal(choir.heard.length, many);
});
