import test from 'node:test';
import assert from 'node:assert/strict';
import { giveWay, newHint, newLinger, newRobin, reach, ring, shows, stepErrand, stepHint, stepLinger, stepRobin, touches, type Box, type Hint, type Linger, type Robin, type RobinEvent, type Seen, type SeenHigh } from '../../src/rules/robin.ts';
import { fresh, lying, type Thing } from '../../src/rules/wishes.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { ahead, lengthOf, spotAt, type Spot, type Vec } from '../../src/rules/ground.ts';
import { keyHelps } from '../../src/rules/goal.ts';

const FRAME = 1 / 50, STILL = { x: 0, y: 0 };
const at = { x: 0, y: 0, z: 0 };
const things: Thing[] = [{ id: 'open', at }, { id: 'snowy', at, cover: 'snow' }, { id: 'dark', at, cover: 'dark' }];
const seeing = (id: string, x = -0.5, y = 0.5): Seen[] => [{ id, x, y, far: 5 }];
const star = { x: 0, y: -0.2 };

const near = (r: Robin, x: number, y: number) =>
  assert.ok(Math.abs(r.x - x) < 1e-6 && Math.abs(r.y - y) < 1e-6, `at ${r.x}, ${r.y}, not ${x}, ${y}`);

// Frames go by until something happens or the time is up. No frame may take the robin far.
function fly(r: Robin, seen: Seen[], seconds: number, p = fresh(), keys = STILL): RobinEvent | null {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const { x, y } = r;
    stepRobin(r, keys, FRAME);
    const event = stepErrand(r, p, things, seen, star, FRAME);
    assert.ok(Math.hypot(r.x - x, r.y - y) < 0.1, `jumped from ${x}, ${y} to ${r.x}, ${r.y}`);
    if (event) return event;
  }
  return null;
}

test('the keys cannot take it past a limit, in any corner, and it does not keep pushing', () => {
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const r = newRobin();
      for (let i = 0; i < 200; i++) stepRobin(r, { x, y }, FRAME);
      near(r, x * 0.85, y < 0 ? -0.6 : 0.8);
      assert.deepEqual([r.vx, r.vy], [0, 0]);
    }
  }
});

test('the keys fly it, up is up, and it coasts to a stop', () => {
  const r = newRobin();
  for (let i = 0; i < 10; i++) stepRobin(r, { x: -1, y: 1 }, FRAME);
  assert.ok(r.x < 0.15 && r.y > 0.4, `at ${r.x}, ${r.y}`);
  const let_go = r.x;
  for (let i = 0; i < 100; i++) stepRobin(r, STILL, FRAME);
  assert.ok(r.x < let_go && r.x > let_go - 0.3 && Math.abs(r.vx) < 1e-4, `at ${r.x}, still going ${r.vx}`);
});

test('it is sent to the nearest thing on the picture that is within reach', () => {
  const r = newRobin(); // at 0.3, 0.25
  const seen = (id: string, x: number, far = 5): Seen => ({ id, x, y: 0.25, far });
  assert.equal(reach(r, [seen('further', 0.5), seen('nearer', 0.2)]), 'nearer');
  assert.equal(reach(r, [seen('just', 0.54)]), 'just');
  assert.equal(reach(r, [seen('off', 0.56)]), null);
  assert.equal(reach(r, [seen('deep', 0.3, 16.1), seen('close', 0.4, 16)]), 'close');
  assert.equal(reach(r, []), null);
});

test('it fetches what lies in the open, and it counts as found only when it is back', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  assert.deepEqual(fly(r, seeing('open'), 2, p), { id: 'open', did: 'took' });
  near(r, -0.5, 0.5);
  assert.deepEqual([r.errand, r.carries, r.out], [null, 'open', 1]);
  assert.equal(fly(r, [], 0.5, p), null);
  assert.deepEqual(p.found, []);
  assert.deepEqual(fly(r, [], 0.6, p), { id: 'open', did: 'brought' });
  near(r, star.x, star.y);
  assert.deepEqual([r.carries, r.out, p.found], [null, 0, ['open']]);
});

test('what the star picks up while the robin carries it is found once', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  fly(r, seeing('open'), 2, p);
  p.found.push('open');
  assert.deepEqual(fly(r, [], 2, p), { id: 'open', did: 'brought' });
  assert.deepEqual(p.found, ['open']);
});

test('a star beyond the limits is met at the limit', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  fly(r, seeing('open'), 2, p);
  for (let i = 0; i < 60; i++) stepErrand(r, p, things, [], { x: -1.6, y: -1.2 }, FRAME);
  near(r, -0.85, -0.6);
  assert.deepEqual(p.found, ['open']);
});

test('it knocks the snow off and brings nothing', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'snowy';
  assert.deepEqual(fly(r, seeing('snowy'), 2, p), { id: 'snowy', did: 'snow' });
  assert.deepEqual([p.open, p.found, r.errand, r.carries], [['snowy'], [], null, null]);
  r.errand = 'snowy';
  assert.deepEqual(fly(r, seeing('snowy'), 2, p), { id: 'snowy', did: 'took' });
});

test('in the dark it can do nothing', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'dark';
  assert.deepEqual(fly(r, seeing('dark'), 2, p), { id: 'dark', did: 'dark' });
  assert.deepEqual([p.open, p.found, r.errand, r.carries], [[], [], null, null]);
});

test('the keys do nothing while it is away', () => {
  const r = newRobin(), p = fresh(), keys = { x: 1, y: -1 };
  r.vx = 1;
  r.errand = 'open';
  assert.equal(fly(r, seeing('open'), 2, p, keys)?.did, 'took');
  near(r, -0.5, 0.5);
  assert.equal(fly(r, [], 2, p, keys)?.did, 'brought');
  near(r, star.x, star.y);
  assert.deepEqual([r.vx, r.vy], [0, 0]);
});

test('a thing that moves on the picture is still reached in 0.9 seconds', () => {
  const r = newRobin(), seen = seeing('open', -0.8, 0.6);
  r.errand = 'open';
  let time = 0, event: RobinEvent | null = null;
  while (!event && time < 3) {
    seen[0]!.x += 1.5 * FRAME;
    seen[0]!.y -= 0.8 * FRAME;
    event = stepErrand(r, fresh(), things, seen, star, FRAME);
    time += FRAME;
  }
  assert.ok(Math.abs(time - 0.9) < 0.001, `after ${time}`);
  near(r, seen[0]!.x, seen[0]!.y);
});

test('it gives up where it is when the star finds the thing', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  fly(r, seeing('open'), 0.4, p);
  const { x, y } = r;
  p.found.push('open');
  assert.equal(fly(r, seeing('open'), 2, p), null);
  near(r, x, y);
  assert.deepEqual([r.errand, r.carries, r.out], [null, null, 0]);
});

test('it finishes its errand although the thing leaves the picture, at the limit', () => {
  for (const [id, did] of [['open', 'took'], ['snowy', 'snow']] as const) {
    const r = newRobin(), p = fresh();
    r.errand = id;
    fly(r, seeing(id), 0.4, p);
    let time = 0.4, event: RobinEvent | null = null;
    while (!event && time < 2) { // not fly(): the thing is off the picture from one frame to the next
      event = stepErrand(r, p, things, seeing(id, 30), star, FRAME);
      time += FRAME;
    }
    assert.deepEqual(event, { id, did });
    assert.ok(time < 0.9 + 1e-6, `after ${time}`);
    near(r, 0.85, 0.5);
    if (did === 'took') assert.deepEqual(fly(r, [], 2, p), { id, did: 'brought' });
  }
});

test('a new errand right after a broken off one begins where the robin is', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  fly(r, seeing('open'), 0.5, p);
  p.found.push('open');
  fly(r, seeing('open'), FRAME, p);
  assert.ok(r.out > 0.4, `out is ${r.out}`);
  r.errand = 'snowy';
  assert.equal(fly(r, seeing('snowy', 0.8, -0.5), 2, p)?.did, 'snow'); // fly() sees to it that it does not jump
});

// One frame in which something happens. True if it gave a hint.
function step(h: Hint, what: Partial<Parameters<typeof stepHint>[1]> = {}, dt = 0.05): boolean {
  return stepHint(h, { forward: false, finished: false, busy: false, ...what }, dt);
}

// The times of the frames that gave a hint.
function hints(h: Hint, seconds: number, frame = 0.05, what: Parameters<typeof step>[1] = {}): number[] {
  const given: number[] = [];
  for (let i = 1; i <= Math.round(seconds / frame); i++) if (step(h, what, frame)) given.push(i * frame);
  return given.map((time) => Math.round(time * 100) / 100);
}

test('a hint after 20 quiet seconds, and the next 20 seconds later', () => {
  for (const frame of [0.05, 0.02]) {
    assert.deepEqual(hints(newHint(), 19.9, frame), []);
    assert.deepEqual(hints(newHint(), 45, frame), [20, 40]);
  }
});

test('progress starts the count again', () => {
  const h = newHint();
  hints(h, 15);
  assert.equal(step(h, { forward: true }), false);
  assert.deepEqual(hints(h, 25), [20]);
});

test('one frame of ten minutes gives no hint', () => {
  const h = newHint();
  assert.equal(step(h, {}, 600), false);
  assert.ok(h.quiet <= 0.05);
  assert.equal(step(h, { finished: true }, 600), false);
  assert.equal(step(h, {}, 600), false);
});

// The frame that finishes something is the first of the 0.9 seconds.
test('one hint 0.9 seconds after something is finished, and the next 20 seconds after that', () => {
  for (const [frame, after] of [[0.05, 0.85], [1 / 30, 0.87]] as const) { // at 1/30 a tiny bit of the 0.9 is left over
    const h = newHint();
    hints(h, 19.5);
    assert.equal(step(h, { finished: true }, frame), false);
    assert.deepEqual(hints(h, 25, frame), [after, after + 20]);
  }
});

test('something finished again before the hint puts it off, and there is only one', () => {
  const h = newHint();
  step(h, { finished: true });
  assert.deepEqual(hints(h, 0.5), []);
  step(h, { finished: true });
  assert.deepEqual(hints(h, 5), [0.85]);
});

test('other progress does not cancel what is to be shown soon', () => {
  const h = newHint();
  step(h, { finished: true });
  step(h, { forward: true });
  assert.deepEqual(hints(h, 5), [0.8]);
});

test('while the view is with the child nothing is shown, and the hint waits until 0.9 seconds after', () => {
  for (const finished of ['before', 'during']) {
    const h = newHint();
    step(h, { finished: true, busy: finished === 'during' });
    if (finished === 'before') hints(h, 0.5);
    assert.deepEqual(hints(h, 30, 0.05, { busy: true }), [], finished);
    assert.deepEqual(hints(h, 25), [0.9, 20.9], finished);
  }
});

test('the 20 seconds do not run while the view is with the child, and start again after', () => {
  const h = newHint();
  hints(h, 15);
  assert.deepEqual(hints(h, 30, 0.05, { busy: true }), []);
  assert.deepEqual(hints(h, 25), [20]);
});

// The times of the frames that show the key.
function lingers(l: Linger, seconds: number, frame = 0.05, helps = true): number[] {
  const shown: number[] = [];
  for (let i = 1; i <= Math.round(seconds / frame); i++) if (stepLinger(l, helps, frame)) shown.push(Math.round(i * frame * 100) / 100);
  return shown;
}

test('the key shows after 3 seconds where it helps, and stays, however long the frames are', () => {
  for (const frame of [1 / 60, 0.05, 0.2]) {
    assert.deepEqual(lingers(newLinger(), 2.8, frame), []);
    const shown = lingers(newLinger(), 30, frame);
    assert.equal(shown[0], 3);
    assert.equal(shown.at(-1), 30);
    assert.equal(shown.length, Math.round(27 / frame) + 1);
  }
});

test('one moment where it does not help starts the 3 seconds again', () => {
  const l = newLinger();
  lingers(l, 5);
  assert.equal(stepLinger(l, false, 0.05), false);
  assert.equal(lingers(l, 4)[0], 3);
});

test('one frame of a minute does not show the key', () => {
  const l = newLinger();
  assert.equal(stepLinger(l, true, 60), false);
  assert.ok(l.stood <= 0.25);
});

const { ground, mainLength } = cookieBough;
const onSnow = (p: Vec): Vec => ({ ...p, y: spotAt(ground, p)!.y });

test('walking past the pine cone does not show the key, standing by it does', () => {
  const way = ground.ways.find(({ id }) => id === 'hollow')!, along = (s: number) => onSnow(ahead(ground, { id: way.id, s } as Spot, 0));
  for (const players of [1, 2] as const) {
    const place = { ...cookieBough, mainLength, things: lying(cookieBough.things, players) };
    const cone = place.things.find(({ id }) => id === 'button-dark')!.at;
    const l = newLinger();
    let helped = 0;
    for (let s = 0; s <= lengthOf(way); s += 6.4 * FRAME) { // the star's speed
      const helps = keyHelps(fresh(), place, along(s));
      if (helps) helped += FRAME;
      assert.equal(stepLinger(l, helps, FRAME), false, `shown in passing, ${s} along`);
    }
    assert.ok(helped > 0.5, `it helped for only ${helped}`);
    const beside = onSnow({ x: cone.x, y: cone.y, z: cone.z + 3 });
    assert.equal(keyHelps(fresh(), place, beside), true);
    let shown = false;
    for (let i = 0; i < 4 / FRAME; i++) shown = stepLinger(l, keyHelps(fresh(), place, beside), FRAME);
    assert.equal(shown, true);
  }
});

// One of what hangs high, beside the robin at 0.3, 0.25.
const hanging = (i: number, x: number, y = 0.25, far = 10, r = 0.1): SeenHigh => ({ i, x, y, r, far });

test('flying into what hangs high lights it, once, and it stays lit', () => {
  const r = newRobin(), p = fresh(), seen = [hanging(4, 0.3, 0.44)]; // 0.19 away: the bird and it are 0.2 together
  assert.deepEqual(touches(r, seen, 1), { on: [4], near: null });
  assert.deepEqual(ring(p, touches(r, seen, 1).on), [4]);
  assert.deepEqual(ring(p, touches(r, seen, 1).on), []);
  r.x = -0.8;
  assert.deepEqual(ring(p, touches(r, seen, 1).on), []);
  assert.deepEqual(p.rung, [4]);
});

test('each of them is put down once, also when it is touched twice', () => {
  const p = fresh();
  assert.deepEqual(ring(p, [2, 7, 2]), [2, 7]);
  assert.deepEqual(ring(p, [7, 3, 3]), [3]);
  assert.deepEqual(p.rung, [2, 7, 3]);
});

test('flying past close by does not light it, but it is near, the nearest one of them', () => {
  const seen = [hanging(1, 0.3, 0.65), hanging(2, 0.3, 0.5), hanging(3, 0.3, 0.3)];
  assert.deepEqual(touches(newRobin(), seen, 1), { on: [3], near: 2 });
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.3, 0.69)], 1), { on: [], near: 1 });
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.3, 0.71)], 1), { on: [], near: null });
});

test('what is more than 26 metres from the star is neither touched nor near', () => {
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.3, 0.25, 26.1), hanging(2, 0.3, 0.55, 26.1)], 1), { on: [], near: null });
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.3, 0.25, 26), hanging(2, 0.3, 0.55, 26)], 1), { on: [1], near: 2 });
});

test('on a wide picture the same step sideways is further', () => {
  const seen = [hanging(1, 0.45)]; // 0.15 of the half width
  assert.deepEqual(touches(newRobin(), seen, 1).on, [1]);
  assert.deepEqual(touches(newRobin(), seen, 16 / 9), { on: [], near: 1 });
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.3, 0.4)], 16 / 9).on, [1]); // up and down is as it was
});

test('a larger one is touched from further off', () => {
  assert.deepEqual(touches(newRobin(), [hanging(1, 0.6, 0.25, 10, 0.25)], 1).on, [1]);
});

test('a robin that is fetching or carrying something touches just as well', () => {
  for (const busy of [{ errand: 'open' }, { carries: 'open' }]) {
    assert.deepEqual(touches({ ...newRobin(), ...busy }, [hanging(1, 0.3)], 1).on, [1]);
  }
});

// The number of steps of flying after which the arrows are no longer shown.
function flownAway(dt: number): number {
  const r = newRobin();
  let steps = 0;
  while (shows(r, null, fresh(), things) === 'arrows' && steps < 1000) {
    stepRobin(r, { x: 1, y: 0 }, dt);
    steps++;
  }
  assert.equal(shows(r, null, fresh(), things), null);
  return steps;
}

test('the arrows show at the start and go after a second of flying, however long the steps are', () => {
  assert.equal(shows(newRobin(), null, fresh(), things), 'arrows');
  assert.deepEqual([0.05, 0.02, 1 / 30].map(flownAway), [20, 50, 30]);
});

test('a frame of a whole second counts as 0.05 seconds of flying', () => {
  assert.equal(flownAway(1), 20);
});

test('standing still, opposite keys and an errand do not make the arrows go', () => {
  const r = newRobin();
  for (let i = 0; i < 100; i++) stepRobin(r, STILL, FRAME); // opposite keys add up to this too
  for (const busy of [{ errand: 'open' }, { carries: 'open' }]) {
    Object.assign(r, busy);
    for (let i = 0; i < 100; i++) stepRobin(r, { x: 1, y: 1 }, FRAME);
    Object.assign(r, { errand: null, carries: null });
  }
  assert.equal(r.flown, 0);
  assert.equal(shows(r, null, fresh(), things), 'arrows');
});

const flown = (): Robin => ({ ...newRobin(), flown: 2 });

test('Enter shows at an open thing and at one under snow', () => {
  for (const id of ['open', 'snowy']) assert.equal(shows(flown(), id, fresh(), things), 'enter', id);
});

test('Enter does not show at a thing in the dark until it has been opened', () => {
  const p = fresh();
  assert.equal(shows(flown(), 'dark', p, things), null);
  p.open.push('dark');
  assert.equal(shows(flown(), 'dark', p, things), 'enter');
});

test('Enter goes before the arrows, and a thing in the dark does not hide them', () => {
  assert.equal(shows(newRobin(), 'open', fresh(), things), 'enter');
  assert.equal(shows(newRobin(), 'dark', fresh(), things), 'arrows');
});

test('Enter does not show for what has been found or is not there', () => {
  const p = fresh();
  p.found.push('open');
  assert.equal(shows(flown(), 'open', p, things), null);
  assert.equal(shows(flown(), 'gone', fresh(), things), null);
});

test('nothing shows while it is on an errand or carries something', () => {
  for (const busy of [{ errand: 'open' }, { carries: 'open' }]) {
    for (const r of [newRobin(), flown()]) assert.equal(shows({ ...r, ...busy }, 'snowy', fresh(), things), null);
  }
});

const NARROW = { aspect: 0.46, across: 0.7, low: -0.6, high: 0.8, corner: 0.45 };
const narrow = (more: Partial<Robin> = {}): Robin => ({ ...newRobin(), x: -0.3, y: 0.2, from: { x: -0.3, y: 0.2 }, room: NARROW, ...more });
const inRoom = ({ x, y, room: { aspect, across, low, high, corner } }: Robin) =>
  assert.ok(Math.abs(x) <= across + 1e-9 && y >= low - 1e-9 && y <= high + 1e-9 && x * aspect + y <= corner + 1e-9, `out of its room at ${x}, ${y}`);
// The keys as the game gives them: as fast across as up.
const pushing = (x: number, y: number) => ({ x: x / NARROW.aspect, y });

// Frames go by, and in each of them it is in its room and has not gone far. Gives what happened.
function roam(r: Robin, seconds: number, keys = STILL, seen: Seen[] = [], to = star, p = fresh()): RobinEvent['did'][] {
  const done: RobinEvent['did'][] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const { x, y } = r;
    stepRobin(r, keys, FRAME);
    const event = stepErrand(r, p, things, seen, to, FRAME);
    if (event) done.push(event.did);
    inRoom(r);
    assert.ok(Math.hypot(r.x - x, r.y - y) < 0.1, `jumped from ${x}, ${y} to ${r.x}, ${r.y}`);
  }
  return done;
}

const WAYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y] as const));

test('a narrow picture and the corner with the button hold it, whatever keys are pressed', () => {
  const r = narrow();
  for (const [x, y] of WAYS) {
    for (const [u, v] of WAYS) {
      roam(r, 1.5, pushing(x, y));
      roam(r, 0.3, pushing(u, v));
      roam(r, 0.3, { x: u, y: v });
    }
  }
});

test('they hold it on an errand and on the way back too', () => {
  for (const [x, y] of WAYS) {
    const r = narrow();
    r.errand = 'open';
    assert.deepEqual(roam(r, 1, STILL, seeing('open', x * 30, y * 30)), ['took'], `${x}, ${y}`);
    assert.deepEqual(roam(r, 2, STILL, [], { x: y * 30, y: x * 30 }), ['brought'], `${x}, ${y}`);
  }
});

test('pushed into the corner it comes to stand still, and does not tremble', () => {
  for (const keys of [pushing(1, 1), { x: 1, y: 1 }, pushing(1, -1), pushing(-1, 1)]) {
    const r = narrow();
    roam(r, 4, keys);
    const { x, y } = r;
    for (let i = 0; i < 50; i++) {
      roam(r, FRAME, keys);
      near(r, x, y);
    }
  }
});

test('pushed only to the right it glides down past the corner', () => {
  const r = narrow({ x: -0.7, y: 0.6 });
  let { y } = r, slid = 0;
  for (let i = 0; i < 150; i++) {
    roam(r, FRAME, pushing(1, 0));
    assert.ok(r.y <= y + 1e-9, `up from ${y} to ${r.y}`);
    if (r.y < y - 0.01) slid++;
    y = r.y;
  }
  assert.ok(slid > 15, `it slid in only ${slid} frames`);
  assert.ok(Math.abs(r.x - 0.7) < 1e-6 && r.y < 0.13, `at ${r.x}, ${r.y}`);
});

test('when the room grows smaller it is put back inside, and does not fly off from there', () => {
  const r = narrow({ x: 0.8, y: 0.8, room: newRobin().room });
  r.room = NARROW;
  stepRobin(r, STILL, FRAME);
  inRoom(r);
  const { x, y } = r;
  roam(r, 1);
  near(r, x, y);
});

const box = (left: number, right: number, low: number, high: number): Box => ({ left, right, low, high });

// Frames with something to make way for. No frame may take it further than half its speed.
function yields(r: Robin, over: Box, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const { x, y } = r;
    giveWay(r, [over], FRAME);
    inRoom(r);
    assert.ok(Math.hypot((r.x - x) * r.room.aspect, r.y - y) <= 0.8 * FRAME + 1e-9, `from ${x}, ${y} to ${r.x}, ${r.y}`);
  }
}

test('it makes way for what has to be read, by the shortest way, smoothly and no further', () => {
  for (const [over, x, y] of [
    [box(0.2, 0.6, 0, 0.3), 0.3, 0.42], // up
    [box(0.2, 0.6, 0.2, 0.6), 0.3, 0.08], // down
    [box(0.4, 0.9, -0.3, 0.8), 0.25, 0.25], // left
    [box(-0.3, 0.2, -0.3, 0.8), 0.35, 0.25], // right
    [box(0.6, 0.9, 0, 0.5), 0.3, 0.25], // not in the way
  ] as const) {
    const r = newRobin();
    yields(r, over, 2);
    near(r, x, y);
  }
});

test('the shortest way is measured on the picture as it is seen', () => {
  const r = narrow({ x: 0, y: 0 }); // across, half its size is 0.15 / 0.46 of the half width
  yields(r, box(0, 0.4, -0.4, 0.4), 2);
  near(r, -0.15 / 0.46, 0);
});

test('a way out of its room is not taken', () => {
  const r = newRobin();
  yields(r, box(0, 0.6, 0.2, 0.9), 2); // up is nearest to none: above the box is above the room
  near(r, 0.3, 0.08);
  const cornered = narrow({ x: 0.5, y: 0.1 });
  yields(cornered, box(0, 0.5, -0.5, 0.35), 2); // above is shorter by a little, but behind the button
  near(cornered, -0.15 / 0.46, 0.1);
});

test('it goes to where it hides nothing else instead', () => {
  const r = { ...newRobin(), x: 0.1, y: 0 };
  for (let i = 0; i < 200; i++) giveWay(r, [box(-0.4, 0.3, -0.5, 0.75), box(0.5, 0.9, -1, 0.3)], FRAME);
  near(r, -0.55, 0); // to the right is shorter, but there is not enough room between the two
});

test('at a door it makes way also once it has been flown, and further the larger it is drawn', () => {
  const r = { ...newRobin(), flown: 9 };
  for (let i = 0; i < 200; i++) giveWay(r, [box(0.2, 0.6, 0, 0.3)], FRAME, { flown: true, large: 1.5 });
  near(r, 0.3, 0.48);
});

test('where the button is above it, it goes up beside the button', () => {
  const r = narrow({ x: 0.4, y: 0.1, room: { ...NARROW, corner: 0.66 } });
  yields(r, box(-0.4, 0.4, -0.55, 0.4), 3);
  near(r, 0.14 / 0.46, 0.52);
});

test('one frame of a minute takes it no further than a short one', () => {
  const r = newRobin();
  giveWay(r, [box(0.2, 0.6, 0, 0.3)], 60);
  near(r, 0.3, 0.29);
});

test('where no way ends within its room it stays', () => {
  const r = newRobin();
  yields(r, box(-2, 2, -2, 2), 1);
  near(r, 0.3, 0.25);
});

test('it does not tremble before what moves slowly', () => {
  const r = newRobin();
  let { y } = r;
  for (let i = 0; i < 200; i++) {
    giveWay(r, [box(0, 0.6, -0.3, 0.2 + i * 0.001)], FRAME);
    assert.ok(r.y >= y - 1e-9 && r.y - y <= 0.016 + 1e-9, `from ${y} to ${r.y}`);
    y = r.y;
  }
  near(r, 0.3, 0.519);
});

test('once it has been flown, or while it is busy, it makes no way', () => {
  for (const busy of [{ flown: 1 }, { errand: 'open' }, { carries: 'open' }]) {
    const r = { ...newRobin(), ...busy };
    giveWay(r, [box(0.2, 0.6, 0, 0.3)], FRAME);
    near(r, 0.3, 0.25);
  }
});
