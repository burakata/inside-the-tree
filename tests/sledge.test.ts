// The ride as the game puts it together, without a picture and without sound: stepping in, coming down, and doing it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, follow, inTheWorld, lookAround, onPicture, settle } from '../src/draw/view.ts';
import type { World } from '../src/draw/world.ts';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { ASKS, HEARD, NEAR } from '../src/rules/dare.ts';
import { newStar, stepStar } from '../src/rules/star.ts';
import { fresh, type Progress } from '../src/rules/wishes.ts';
import type { Sound } from '../src/sound/notes.ts';

Object.assign(globalThis, { window: { matchMedia: () => ({ matches: false }) } });
const { createSledge } = await import('../src/sledge.ts');

const { ground, ride } = cookieBough, [top] = ride.points, STEP = 1 / 30, CLEARING = ground.pads.find(({ id }) => id === 'clearing')!.at;
const STILL = { walk: { x: 0, y: 0 }, jump: false, floats: false, act: false, pad: false };

const FORWARD = { ...STILL, walk: { x: 0, y: 1 } }, BACK = { ...STILL, walk: { x: 0, y: -1 } };

function begin(progress: Progress = fresh(), place = cookieBough, from = top!) {
  const star = newStar(from), view = createView(), world = { roll: () => 0, rush: { value: 0 } } as unknown as World;
  const sledge = createSledge({ place, star, progress, view, world, sound: new Proxy({}, { get: () => () => {} }) as Sound });
  settle(view, ground, star);
  const step = (hand = STILL) => {
    if (!sledge.step(hand, null, STEP)) stepStar(star, { ...inTheWorld(view, ground, star, hand.walk), jump: false }, ground, STEP);
    if (!sledge.now.riding) follow(view, ground, star, STEP);
    sledge.look(STEP);
  };
  // Seconds until something has happened, with these keys held.
  const until = (there: () => boolean, hand = STILL) => {
    for (let time = 0; time < 40; time += STEP) {
      if (there()) return time;
      step(hand);
    }
    throw new Error('it does not happen');
  };
  const away = () => Math.hypot(star.p.x - top!.x, star.p.z - top!.z), rides = () => sledge.now.riding !== null;
  const down = () => {
    until(rides, FORWARD);
    until(() => !rides());
  };
  return { star, view, sledge, progress, step, until, away, rides, down };
}

test('the first ride makes the wish of the mouse come true, also when there are other small wishes', () => {
  const { down, progress } = begin(fresh(), { ...cookieBough, wishes: [{ id: 'another', from: 'mouse', needs: [], small: true }, ...cookieBough.wishes] });
  down();
  assert.deepEqual(progress.granted, ['mouse']);
});

test('the shell waits at the foot while the star is near, and can be ridden again from the top', () => {
  const { star, sledge, step, rides, down, progress } = begin();
  down();
  step();
  assert.ok(sledge.now.foot && !sledge.now.riding, 'it is still at the foot');
  for (let again = 0; again < 2; again++) {
    Object.assign(star.p, CLEARING); // up at the clearing, not yet at the shell
    step();
    assert.ok(!sledge.now.foot && !sledge.now.riding, 'the mouse is back at the top, and nobody has stepped in');
    Object.assign(star.p, top);
    step();
    assert.ok(rides(), 'stepping in starts it');
    down();
  }
  assert.deepEqual(progress.granted, ['mouse']);
});

// Burak rode it and asked what the mouse was for: whoever only walks on was in the shell before they had looked at it.
test('before the first ride the star stops at the shell until the mouse has shown its fear and asked', () => {
  const { sledge, until, away, rides } = begin(fresh(), cookieBough, CLEARING);
  until(() => away() < 4, FORWARD);
  assert.ok(!sledge.now.dare!.heard && !rides());
  const waited = until(rides, FORWARD);
  assert.ok(sledge.now.dare!.heard, 'it had not asked yet');
  assert.ok(waited > 1.5 && waited < 5, `the star stood there for ${waited.toFixed(1)} s`);
});

// Found by the review: the view comes round, so a key held aslant led there and away again, over and over.
for (const [keys, walk] of [['forward and right', { x: 0.7, y: 0.7 }], ['forward and left', { x: -0.7, y: 0.7 }], ['a stick tilted 30 degrees to the right', { x: 0.5, y: 0.87 }], ['a stick tilted 30 degrees to the left', { x: -0.5, y: 0.87 }]] as const) {
  test(`${keys}: once at the shell the star stays there until the mouse has asked`, () => {
    const { until, away, rides, step } = begin(fresh(), cookieBough, CLEARING), hand = { ...STILL, walk };
    until(() => away() < 5.5, FORWARD);
    until(() => away() < 3.2, hand);
    for (let time = 0; time < 7 && !rides(); time += STEP) {
      step(hand);
      assert.ok(away() < 3.6, `after ${time.toFixed(1)} s it has been led ${away().toFixed(1)} m away again`);
    }
    assert.ok(rides(), 'it does not get in');
  });
}

test('whoever turns the view away from the mouse walks where they look, though forward stays held', () => {
  const { view, step, until, away, rides } = begin(fresh(), cookieBough, CLEARING);
  until(() => away() < 3.2, FORWARD);
  for (let time = 0; time < 2; time += STEP) {
    if (time < 1.2) lookAround(view, -375 * STEP, 0); // the mouse is on the right by now, and this turns to the left
    step(FORWARD);
  }
  assert.ok(away() > 6 && !rides(), `it is ${away().toFixed(1)} m away`);
});

// Found by an outside review: whoever pressed E on the way there was in the shell 0.9 seconds after coming near, and saw nothing of the fear.
for (const [when, near] of [['as soon as the mouse can be made out', NEAR - 0.1], ['on the way there', 4], ['beside the shell', 2.9]] as const) {
  test(`E pressed ${when} is kept: the star waits with the mouse, and climbs in as soon as it has asked`, () => {
    const { sledge, view, until, away, rides } = begin(fresh(), cookieBough, CLEARING);
    until(() => away() < near, FORWARD);
    assert.equal(sledge.climbs(), false, 'the star has to shine, or nothing would say that the key has been heard');
    const waited = until(rides), shown = sledge.now.dare!.t; // and nobody holds a key
    assert.ok(shown >= ASKS && waited < HEARD, `aboard after ${waited.toFixed(1)} s, when the mouse was ${shown.toFixed(1)} s into it`);
    assert.ok(Math.abs(onPicture(view.camera, top!).x) < 0.8, 'the mouse is not in the picture');
  });
}

test('whoever has seen it ask is in the shell at once with E', () => {
  const { sledge, until, away } = begin(fresh(), cookieBough, CLEARING);
  until(() => away() < 5, FORWARD);
  until(() => sledge.now.dare!.heard);
  assert.ok(away() > 2.2 && sledge.climbs());
});

test('back leads away, also after E, and then the press is forgotten', () => {
  for (const pressed of [false, true]) {
    const { star, sledge, step, until, away, rides } = begin(fresh(), cookieBough, CLEARING);
    until(() => away() < 4, FORWARD);
    if (pressed) sledge.climbs();
    assert.ok(until(() => away() > NEAR + 1, BACK) < 3);
    const { p } = star, part = 5 / away();
    Object.assign(p, { x: top!.x + (p.x - top!.x) * part, z: top!.z + (p.z - top!.z) * part }); // near again, but nobody presses anything
    for (let time = 0; time < 8; time += STEP) step();
    assert.ok(sledge.now.dare!.heard && !rides(), `aboard although nobody asks for it any more, ${pressed ? 'after' : 'without'} E`);
  }
});

test('a step away from the mouse is enough to forget E, a step across is not', () => {
  const kept: string[] = [];
  for (const [name, x, y] of [['back', 0, -1], ['left', -1, 0], ['right', 1, 0], ['forward', 0, 1]] as const) for (const from of [3.2, 4.5, 6]) {
    const { sledge, step, until, away, rides } = begin(fresh(), cookieBough, CLEARING);
    until(() => away() < from, FORWARD);
    sledge.climbs();
    step(); // the star sets off by itself
    const before = away();
    for (let time = 0; time < 0.4; time += STEP) step({ ...STILL, walk: { x, y } });
    const further = away() - before;
    for (let time = 0; time < 8; time += STEP) step();
    assert.equal(rides(), further < 0.7, `${name} from ${from} m, ${further.toFixed(1)} m further away`);
    if (rides()) kept.push(name);
    else assert.notEqual(name, 'forward');
  }
  assert.ok(!kept.includes('back') && kept.includes('right') && kept.includes('forward'), kept.join());
});

test('the fear ends with the first ride and does not come back', () => {
  const { star, view, sledge, step, until, away, rides, down } = begin(fresh(), cookieBough, CLEARING);
  assert.ok(sledge.now.dare);
  down();
  assert.equal(sledge.now.dare, null);
  for (let time = 0; time < 1; time += STEP) {
    step();
    assert.ok(Math.abs(onPicture(view.camera, star.p).x) < 0.3, `the view is not with the star ${time.toFixed(1)} s after the landing, but on its way to where the mouse was`);
  }
  Object.assign(star.p, CLEARING);
  until(() => away() < 4, FORWARD);
  assert.ok(until(rides, FORWARD) < 0.5, 'the next ride starts without waiting');
  assert.equal(sledge.now.dare, null);
  assert.equal(begin({ ...fresh(), granted: ['mouse'] }).sledge.now.dare, null, 'nor after opening the game again');
});
