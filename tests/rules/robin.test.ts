import test from 'node:test';
import assert from 'node:assert/strict';
import { newHint, newRobin, reach, stepErrand, stepHint, stepRobin, type Hint, type Robin, type RobinEvent, type Seen } from '../../src/rules/robin.ts';
import { fresh, type Thing } from '../../src/rules/wishes.ts';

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

test('it gives up where it is when the thing leaves the picture or the star finds it', () => {
  for (const gone of ['off the picture', 'found']) {
    const r = newRobin(), p = fresh();
    r.errand = 'open';
    fly(r, seeing('open'), 0.4, p);
    const { x, y } = r;
    if (gone === 'found') p.found.push('open');
    assert.equal(fly(r, gone === 'found' ? seeing('open') : [], 2, p), null);
    near(r, x, y);
    assert.deepEqual([r.errand, r.carries, r.out], [null, null, 0], gone);
  }
});

test('a new errand right after a broken off one begins where the robin is', () => {
  const r = newRobin(), p = fresh();
  r.errand = 'open';
  fly(r, seeing('open'), 0.5, p);
  fly(r, [], FRAME, p);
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
