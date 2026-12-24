// A5: "The robin is in view at all times with two players, also on rides."
// The robin lives on the picture, so in view means: within the picture, and far enough from its edge that the whole bird
// is seen. Rides come later; to the robin they are a view that swings about, and that is tried here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRobin, reach, stepErrand, stepRobin, type Robin, type Seen } from '../../src/rules/robin.ts';
import { fresh, type Thing } from '../../src/rules/wishes.ts';

const FRAME = 1 / 50, TEN_MINUTES = 600;

// The same "random" keys every time, so that a failure can be looked at again.
function dice(seed: number): () => number {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function inView(r: Robin, when: string): void {
  assert.ok(r.x >= -0.85 && r.x <= 0.85 && r.y >= -0.6 && r.y <= 0.8, `out of view ${when}, at ${r.x}, ${r.y}`);
}

test('it begins in view', () => inView(newRobin(), 'at the start'));

for (const seed of [1, 2, 3, 4]) {
  test(`ten minutes of random keys, ${seed}`, () => {
    const roll = dice(seed), r = newRobin();
    let x = 0, y = 0, widest = 0, highest = -1;
    for (let time = 0, next = 0; time < TEN_MINUTES; time += FRAME) {
      if (time >= next) {
        const turn = roll() * Math.PI * 2, held = roll() < 0.8 ? 1 : 0;
        [x, y] = [Math.sin(turn) * held, Math.cos(turn) * held];
        next = time + 0.2 + roll() * 2;
      }
      stepRobin(r, { x, y }, FRAME);
      inView(r, `after ${time.toFixed(1)} s`);
      widest = Math.max(widest, Math.abs(r.x));
      highest = Math.max(highest, r.y);
    }
    assert.ok(widest > 0.8 && highest > 0.75, `hardly moved: ${widest}, ${highest}`);
  });

  test(`ten minutes of being sent to things while the view swings about, ${seed}`, () => {
    const roll = dice(seed + 10), r = newRobin(), at = { x: 0, y: 0, z: 0 };
    let sent = 0;
    for (let time = 0; time < TEN_MINUTES;) {
      const things: Thing[] = [{ id: 'open', at }, { id: 'snowy', at, cover: 'snow' }, { id: 'dark', at, cover: 'dark' }], p = fresh();
      const drift = { x: roll() * 2 - 1, y: roll() * 2 - 1 }, star = { x: roll() * 4 - 2, y: roll() * 4 - 2 };
      const seen: Seen[] = things.map(({ id }) => ({ id, x: r.x + roll() * 0.3 - 0.15, y: r.y + roll() * 0.3 - 0.15, far: roll() * 16 }));
      for (const end = time + 6; time < end; time += FRAME) {
        if (!r.errand && !r.carries && roll() < 0.1) {
          r.errand = reach(r, seen);
          if (r.errand) sent++;
        }
        stepRobin(r, { x: drift.y, y: drift.x }, FRAME);
        stepErrand(r, p, things, seen, star, FRAME);
        inView(r, `after ${time.toFixed(1)} s, ${r.carries ? 'on the way back' : r.errand ? 'on the way there' : 'by the keys'}`);
        for (const it of seen) {
          it.x += drift.x * FRAME;
          it.y += drift.y * FRAME;
        }
      }
    }
    assert.ok(sent > 100, `sent only ${sent} times`);
  });
}

test('one very long frame does not take it out of view', () => {
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const r = newRobin();
    stepRobin(r, { x, y }, 60);
    inView(r, 'after a minute asleep');
  }
});
