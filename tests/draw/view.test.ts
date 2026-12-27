// The view turns the keys into directions, so it decides whether a child who only holds "forward" gets anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, follow, inTheWorld, lookAround, onPicture, row, settle, type View } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside, hidden, spotAt, spotsAt, type Vec } from '../../src/rules/ground.ts';
import { STEP_IN } from '../../src/rules/ride.ts';
import { newStar, stepStar, type Star } from '../../src/rules/star.ts';

const { ground, start, ride, residents, mainLength } = cookieBough, STEP = 1 / 60;
const FORWARD = { x: 0, y: 1 }, BACK = { x: 0, y: -1 };

// Holds one direction until the star is in `goal`, and gives the seconds it took.
function walkTo(goal: string, from: Vec, keys: { x: number; y: number }, limit: number) {
  const star = newStar(from), view = createView(), visited = new Set<string>(), pad = ground.pads.find(({ id }) => id === goal)!;
  settle(view, ground, star);
  for (let time = 0; time < limit; time += STEP) {
    stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
    follow(view, ground, star, STEP);
    visited.add(view.on?.id ?? '');
    if (Math.hypot(star.p.x - pad.at.x, star.p.y - pad.at.y, star.p.z - pad.at.z) < pad.r) return { time, visited, view, star };
  }
  return assert.fail(`${goal} not reached in ${limit} s; stopped at ${JSON.stringify(star.p)} on ${view.on?.id}`);
}

test('holding only forward leads from the landing to the clearing, by the main way', () => {
  const { time, visited } = walkTo('clearing', start, FORWARD, 90);
  assert.ok(time > 45 && time < 65, `${time} s`);
  for (const piece of ['main-bough', 'ledge', 'stair', 'upper-bough']) assert.ok(visited.has(piece), piece);
});

// The gingerbread child, whom everybody has to see and to understand. Its three buttons belong on its chest.
const child = residents[0]!.at, chest = [0.63, 0.79, 0.95].map((up) => ({ ...child, y: child.y + up }));
// How much of the picture lies between the star and a place on the chest, to the side. `tall`: up to the top of its hat, or of the robin that sits
// on it when it stands still.
function apart(view: View, star: Star, p: Vec, tall: number): number {
  const at = onPicture(view.camera, p), feet = onPicture(view.camera, star.p), hat = onPicture(view.camera, { ...star.p, y: star.p.y + tall });
  if (at.deep < feet.deep || at.y > hat.y) return 9;
  const half = (0.9 * (hat.y - feet.y)) / tall / view.camera.aspect; // the star is 1.8 wide
  return Math.abs(at.x - feet.x) - half;
}
const inPicture = (view: View, p: Vec, edge = 0.9) => { const { x, y, deep } = onPicture(view.camera, p); return deep > 1 && Math.abs(x) < edge && Math.abs(y) < edge; };

test('whoever walks on from the gate has the gingerbread child in the picture, and nothing stands before it', () => {
  const star = newStar(start), view = createView([], child);
  view.camera.aspect = 16 / 9;
  view.camera.updateProjectionMatrix();
  settle(view, ground, star);
  let seen = 0, walked = 0;
  for (let time = 0; time < 12 && !(view.on?.id === 'main-bough' && Math.hypot(star.p.x - child.x, star.p.z - child.z) < 4); time += STEP) {
    stepStar(star, { ...inTheWorld(view, ground, star, FORWARD), jump: false }, ground, STEP);
    follow(view, ground, star, STEP);
    if (view.on?.id !== 'main-bough' || view.on.s < cookieBough.gate.main + 3) continue;
    walked += STEP;
    if (inPicture(view, chest[1]!) && !hidden(ground.solids!, view.camera.position, chest[1]!) && apart(view, star, chest[1]!, 2.2) > 0) seen += STEP;
  }
  assert.ok(walked > 1.2, `only ${walked.toFixed(1)} s from the gate to the child`);
  assert.ok(seen / walked > 0.9, `seen for ${seen.toFixed(1)} of ${walked.toFixed(1)} s`);
});

test('wherever the star comes to stand near the gingerbread child, the places of all three buttons can be seen', () => {
  const away = (main: number) => { const { p } = beside(ground, main, 0); return Math.hypot(p.x - child.x, p.y - child.y, p.z - child.z); };
  const middle = Array.from({ length: Math.floor(mainLength * 2) }, (_, i) => i / 2).reduce((a, b) => (away(b) < away(a) ? b : a));
  for (const back of [false, true]) {
    for (let main = middle - 3; main <= middle + 3; main += 1) {
      for (const left of [-2.4, -1.2, 0, 1.2, 2.4]) {
        const star = newStar(beside(ground, main, left).p), view = createView([], child), say = `${main} m along, ${left} to the left, ${back ? 'on the way back' : 'on the way there'}`;
        view.camera.aspect = 16 / 9;
        view.camera.updateProjectionMatrix();
        settle(view, ground, star);
        if (back) Object.assign(view, { back, yaw: view.yaw + Math.PI });
        for (let time = 0; time < 5; time += STEP) {
          stepStar(star, { x: 0, z: 0, jump: false }, ground, STEP);
          follow(view, ground, star, STEP);
        }
        for (const p of chest) {
          assert.ok(inPicture(view, p), `out of the picture, ${say}`);
          // On the rim under the lights a cane may stand between them. One step is enough then.
          if (left < 2) assert.ok(!hidden(ground.solids!, view.camera.position, p), `something stands before it, ${say}`);
          assert.ok(apart(view, star, p, 2.6) > 0, `the star stands before it, ${say}`);
        }
      }
    }
  }
});

// Somebody who holds forward, there or back, and lets go at `stop` metres along the way.
function stopsAt(stop: number, back: boolean, aspect: number): { view: View; star: Star } {
  const from = back ? stop + 14 : stop - 14, star = newStar(beside(ground, from, 0).p), view = createView([], child), ahead = back ? -1 : 1;
  view.camera.aspect = aspect;
  view.camera.updateProjectionMatrix();
  settle(view, ground, star);
  if (back) Object.assign(view, { back, yaw: view.yaw + Math.PI });
  for (let time = 0, stands = 0; stands < 4 && time < 12; time += STEP) {
    if (stands || (view.on!.s - stop) * ahead >= 0) stands += STEP;
    stepStar(star, stands ? { x: 0, z: 0, jump: false } : { ...inTheWorld(view, ground, star, FORWARD), jump: false }, ground, STEP);
    follow(view, ground, star, STEP);
  }
  return { view, star };
}

test('whoever stops near the gingerbread child, before it or past it, has the star well in the picture, on a phone too', () => {
  for (const aspect of [16 / 9, 390 / 844]) {
    for (const back of [false, true]) {
      for (let stop = 20; stop <= 34; stop += 0.5) {
        const { view, star } = stopsAt(stop, back, aspect), { x } = onPicture(view.camera, { ...star.p, y: star.p.y + 1 });
        assert.ok(Math.abs(x) < 0.75, `${x.toFixed(2)} to the side at ${stop} m, ${back ? 'on the way back' : 'on the way there'}, ${aspect.toFixed(2)}`);
      }
    }
  }
});

test('once the gingerbread child is behind the star, the view leads on along the way', () => {
  for (const back of [false, true]) {
    for (const past of [2, 3, 4, 5, 6, 8, 10]) {
      for (const left of [-2, -1, 0, 1, 2]) {
        const main = 27 + (back ? -past : past), star = newStar(beside(ground, main, left).p), bare = createView([]), view = createView([], child), say = `${past} m past it, ${left} to the left, ${back ? 'on the way back' : 'on the way there'}`;
        for (const one of [bare, view]) {
          settle(one, ground, star);
          if (back) Object.assign(one, { back, yaw: one.yaw + Math.PI });
          for (let time = 0; time < 5; time += STEP) follow(one, ground, star, STEP);
        }
        const off = Math.abs(Math.atan2(Math.sin(view.yaw - bare.yaw), Math.cos(view.yaw - bare.yaw)));
        assert.ok(off < 0.45, `the view is ${off.toFixed(2)} away from the way, ${say}`);
      }
    }
  }
});

test('a stick that is not tilted exactly forward follows the way too', () => {
  for (const off of [-15, -6, 6, 15]) {
    const turn = (off * Math.PI) / 180, { time, visited } = walkTo('clearing', start, { x: Math.sin(turn), y: Math.cos(turn) }, 90);
    assert.ok(time < 75 && visited.has('stair') && visited.has('upper-bough'), `${off} degrees: ${time} s by ${[...visited]}`);
  }
});

test('forward and to the side at once goes there on the picture, and does not follow the way', () => {
  const star = newStar(start), view = createView();
  settle(view, ground, star);
  view.yaw += 0.4; // so that the way and the view do not point alike
  const { x, z } = inTheWorld(view, ground, star, { x: Math.SQRT1_2, y: Math.SQRT1_2 }), to = view.yaw - Math.PI / 4;
  assert.ok(Math.hypot(x - Math.sin(to), z - Math.cos(to)) < 1e-9, `${x}, ${z}`);
});

test('holding only back leads home again, and the view comes round behind the star', () => {
  const upper = ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-20)!;
  const { view, star } = walkTo('landing', upper, BACK, 100);
  const looking = { x: Math.sin(view.yaw), z: Math.cos(view.yaw) }, speed = Math.hypot(star.v.x, star.v.z);
  assert.ok((looking.x * star.v.x + looking.z * star.v.z) / speed > 0.7, 'the view still looks at the face of the star');
});

test('whoever turns round in the clearing walks straight out of it again', () => {
  const { view, star } = walkTo('clearing', ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-20)!, FORWARD, 20);
  const walk = (keys: { x: number; y: number }, seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) {
      stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
    }
  };
  walk(FORWARD, 2);
  assert.equal(view.on?.id, 'clearing');
  walk(BACK, 5);
  assert.equal(view.on?.id, 'upper-bough');
});

test('holding only forward leads out of a side way at both ends', () => {
  const hollow = ground.ways.find(({ id }) => id === 'hollow')!.points;
  for (const [back, goal] of [[false, 'ledge'], [true, 'main-bough']] as const) {
    const star = newStar(hollow[hollow.length >> 1]!), view = createView();
    settle(view, ground, star);
    view.back = back;
    let time = 0;
    for (; time < 25 && view.on?.id !== goal; time += STEP) {
      stepStar(star, { ...inTheWorld(view, ground, star, FORWARD), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
    }
    assert.equal(view.on?.id, goal, `stopped at ${JSON.stringify(star.p)}`);
  }
});

test('whoever holds forward at the end of a twig comes to rest there, and the view with them', () => {
  for (const id of ['snow-twig', 'roof-twig', 'quiet-twig']) for (const back of [false, true]) {
    const points = ground.ways.find((way) => way.id === id)!.points, star = newStar(points[points.length >> 1]!), view = createView();
    settle(view, ground, star);
    view.back = back;
    let turned = 0;
    for (let time = 0; time < 20 && view.on?.id === id; time += STEP) {
      const yaw = view.yaw;
      stepStar(star, { ...inTheWorld(view, ground, star, FORWARD), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
      if (time > 17) turned += Math.abs(Math.atan2(Math.sin(view.yaw - yaw), Math.cos(view.yaw - yaw)));
    }
    assert.ok(turned < 0.5, `${id}: the view shook by ${turned} in three seconds`);
  }
});

// From the front of the ledge to its end, holding one direction. Gives how squarely the bakery was looked at, at best and at the end.
function passTheBakery(sights: Vec[]) {
  const ledge = ground.ways.find(({ id }) => id === 'ledge')!.points, star = newStar(ledge[2]!), view = createView(sights), bakery = cookieBough.sights[0]!, far = Math.hypot(bakery.x, bakery.z);
  settle(view, ground, star);
  let best = -1, fastest = 0;
  for (let time = 0; time < 12 && view.on?.id === 'ledge'; time += STEP) {
    const yaw = view.yaw;
    stepStar(star, { ...inTheWorld(view, ground, star, FORWARD), jump: false }, ground, STEP);
    follow(view, ground, star, STEP);
    fastest = Math.max(fastest, Math.abs(Math.atan2(Math.sin(view.yaw - yaw), Math.cos(view.yaw - yaw))) / STEP);
    if (Math.hypot(star.p.x - bakery.x, star.p.z - bakery.z) < 6) best = Math.max(best, -(Math.sin(view.yaw) * bakery.x + Math.cos(view.yaw) * bakery.z) / far);
  }
  return { best, fastest, on: view.on?.id };
}

test('whoever only holds forward gets to see the bakery from the front, without a jerk', () => {
  assert.ok(passTheBakery([]).best < 0.6, 'the way alone shows it already');
  const { best, fastest, on } = passTheBakery(cookieBough.sights);
  assert.ok(best > 0.75, `${best}`);
  assert.ok(fastest < 1.9, `the view turned ${fastest} in a second`);
  assert.equal(on, 'stair');
});

// A star on the upper bough with the view behind it, and hands on the keys and the mouse.
function onTheBough() {
  const star = newStar(ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-60)!), view = createView();
  settle(view, ground, star);
  const hold = (x: number, y: number, seconds: number, drag = 0) => {
    const length = Math.hypot(x, y) || 1;
    for (let time = 0; time < seconds; time += STEP) {
      if (drag) lookAround(view, drag * STEP, 0);
      stepStar(star, { ...inTheWorld(view, ground, star, { x: x / length, y: y / length }), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
    }
  };
  // How the star moves as seen on the screen: x to the right, y into the picture.
  const onScreen = () => {
    const yaw = view.yaw + view.look.x, speed = Math.hypot(star.v.x, star.v.z), f = { x: Math.sin(yaw), z: Math.cos(yaw) };
    return { x: (-star.v.x * f.z + star.v.z * f.x) / speed, y: (star.v.x * f.x + star.v.z * f.z) / speed };
  };
  return { star, view, hold, onScreen };
}

test('after walking back, rolling from key to key never leaves them the wrong way round', () => {
  const right = onTheBough();
  right.hold(0, -1, 2.5);
  right.hold(1, -1, 0.3);
  right.hold(1, 0, 0.3);
  assert.ok(right.onScreen().x > 0.7, `right walks ${right.onScreen().x}`);

  const forward = onTheBough();
  forward.hold(0, -1, 2.5);
  forward.hold(1, -1, 0.2);
  forward.hold(1, 0, 0.2);
  forward.hold(1, 1, 0.2);
  forward.hold(0, 1, 1);
  assert.ok(forward.onScreen().y > 0.7, `forward walks ${forward.onScreen().y}`);
});

test('looking round while walking forward does not turn the star back', () => {
  const { view, hold } = onTheBough();
  hold(0, 1, 3, 560); // looks over its shoulder and stays like that
  assert.equal(view.back, false);
});

test('a long drag is not wound back turn by turn', () => {
  const { view, hold } = onTheBough();
  lookAround(view, 1800, 0);
  assert.ok(Math.abs(view.look.x) <= Math.PI, `${view.look.x}`);
  hold(0, 1, 0.1);
});

test('dragging never puts the eye under the snow', () => {
  for (const way of ground.ways) {
    for (const part of [0.15, 0.5, 0.85]) {
      const star = newStar(way.points[Math.floor(way.points.length * part)]!), view = createView();
      settle(view, ground, star);
      lookAround(view, 0, -900);
      for (let time = 0; time < 3; time += STEP) {
        stepStar(star, { x: 0, z: 0, jump: false }, ground, STEP);
        follow(view, ground, star, STEP);
      }
      const eye = view.camera.position, under = spotsAt(ground, { x: eye.x, y: eye.y + 2.5, z: eye.z }).filter((spot) => Math.abs(spot.y - star.p.y) < 3);
      for (const spot of under) assert.ok(eye.y > spot.y + 0.25, `${way.id} ${part}: the eye is ${(spot.y - eye.y).toFixed(2)} under ${spot.id}`);
    }
  }
});

// Found by playing: forward led past the mouse to the far edge of the clearing, and back from the mouse to another one.
for (const near of [9, 6, 4, STEP_IN]) {
  test(`in the clearing forward leads to the mouse, and back leads out again from ${near} m before it`, () => {
    const star = newStar(ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-40)!), view = createView(), at = ride.points[0]!, far = () => Math.hypot(star.p.x - at.x, star.p.z - at.z);
    view.waits = [{ at, out: beside(ground, mainLength - 5, 0).p }];
    settle(view, ground, star);
    const hold = (keys: { x: number; y: number }, there: () => boolean) => {
      for (let time = 0; time < 12; time += STEP) {
        stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
        follow(view, ground, star, STEP);
        if (there()) return true;
      }
      return false;
    };
    assert.ok(hold(FORWARD, () => far() < near), `it stopped ${far().toFixed(1)} m away`);
    assert.ok(hold(BACK, () => far() > 25), `it is still ${far().toFixed(1)} m away`);
  });
}

// Found by playing: the view turned towards the house in the middle, so "left" on the right roof led out of the square and not to the left roof.
test('on the roofs left and right lead from one to the next, and back leads out of the square again', () => {
  const twig = ground.ways.find(({ id }) => id === 'roof-twig')!.points, star = newStar(twig.at(-16)!), view = createView();
  view.waits = [row(cookieBough.roofs[1]!, twig.at(-10)!)];
  settle(view, ground, star);
  const hold = (keys: { x: number; y: number }, there: (roof: string | undefined) => boolean, jumps = false) => {
    const roofs: string[] = [];
    for (let time = 0; time < 6; time += STEP) {
      const events = stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: jumps && time % 0.6 < 0.2 }, ground, STEP);
      follow(view, ground, star, STEP);
      const on = spotAt(ground, star.p)?.id;
      if (events.includes('bounce')) roofs.push(on!);
      if (there(events.includes('bounce') ? on : undefined)) return;
    }
    assert.fail(`after bouncing on ${roofs} the star is at ${JSON.stringify(star.p)}`);
  };
  const LEFT = { x: -1, y: 0 }, RIGHT = { x: 1, y: 0 };
  hold(FORWARD, (roof) => roof === 'roof-middle', true);
  for (const [keys, to] of [[RIGHT, 'roof-right'], [LEFT, 'roof-left'], [RIGHT, 'roof-right'], [LEFT, 'roof-left']] as const) {
    hold(keys, (roof) => roof === to);
    hold({ x: 0, y: 0 }, (roof) => roof === to); // it goes on bouncing there
  }
  hold(BACK, () => view.on?.id === 'roof-twig' && Math.hypot(star.p.x - twig.at(-1)!.x, star.p.z - twig.at(-1)!.z) > 5);
});

// Found in review: the square lies above the one before the bakery, and the view turned towards the chimneys down there too.
test('before the bakery the view does not turn to the houses high above it', () => {
  const bakery = ground.pads.find(({ id }) => id === 'bakery')!, twig = ground.ways.find(({ id }) => id === 'roof-twig')!.points;
  const walk = (waits: ReturnType<typeof createView>['waits'], from: number, keys: { x: number; y: number }) => {
    const star = newStar({ x: bakery.at.x + Math.sin(from) * 5, y: bakery.at.y + 0.3, z: bakery.at.z + Math.cos(from) * 5 }), view = createView();
    view.waits = waits;
    settle(view, ground, star);
    for (let time = 0; time < 4; time += STEP) {
      stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
    }
    return { ...star.p, yaw: view.yaw };
  };
  for (let from = 0; from < 6; from++) for (const keys of [FORWARD, BACK, { x: -1, y: 0 }]) assert.deepEqual(walk([row(cookieBough.roofs[1]!, twig.at(-10)!)], from, keys), walk([], from, keys));
});
