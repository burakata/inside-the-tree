import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ahead, BODY, hidden, hold, lengthOf, mainAt, snow, spotAt, spotsAt, trace, DROP, STEP_DOWN, type Ground, type Vec, type Way,
} from '../../src/rules/ground.ts';

const at = (x: number, y: number, z: number): Vec => ({ x, y, z });
const way = (id: string, points: Vec[], half: number, more: Partial<Way> = {}): Way =>
  ({ id, kind: 'bough', points: trace(points), half: trace(points).map(() => half), ...more });
const ground = (...ways: Way[]): Ground => ({ ways, pads: [] });

const straight = ground(way('straight', [at(0, 0, 0), at(0, 0, 20)], 2));

test('an edge holds and slides', () => {
  const p = hold(straight, at(0, 0, 5), at(9, 0, 6), false);
  assert.ok(Math.abs(p.x - 2) < 0.01 && Math.abs(p.z - 6) < 0.01, JSON.stringify(p));
  assert.ok(spotAt(straight, p));
});

// A post in the middle of the way, 3 tall.
const post = { x: 0, z: 5, r: 0.4, y: 0, high: 3 }, withPost = { ...straight, solids: [post] };
const fromPost = (p: { x: number; z: number }) => Math.hypot(p.x - post.x, p.z - post.z);

test('nobody walks into something solid: the star slides round it and goes on', () => {
  let p = at(0.1, 0, 3);
  for (let i = 0; i < 60; i++) {
    p = hold(withPost, p, at(p.x, 0, p.z + 0.1), false);
    assert.ok(fromPost(p) >= post.r + BODY - 0.01, `inside it at ${JSON.stringify(p)}`);
  }
  assert.ok(p.z > 6.5, `stopped at ${JSON.stringify(p)}`);
});
test('whoever comes down inside something solid can walk out of it in every direction', () => {
  for (let turn = 0; turn < 6.2; turn += 0.7) {
    let p = at(0.05, 0, 5.05);
    for (let i = 0; i < 30; i++) p = hold(withPost, p, at(p.x + Math.sin(turn) * 0.1, 0, p.z + Math.cos(turn) * 0.1), false);
    assert.ok(fromPost(p) > post.r + BODY - 0.01, `${turn}`);
  }
});
test('over the top of something solid the air is free', () => {
  assert.deepEqual(hold(withPost, at(0, 3.5, 4), at(0, 3.5, 5), true), at(0, 3.5, 5));
});
test('ground that is where the star wants to go is taken as it is', () => {
  assert.deepEqual(hold(straight, at(0, 0, 5), at(1, 0.3, 6), false), at(1, 0.3, 6));
});

const fork = ground(
  way('trunk', [at(0, 0, 0), at(0, 0, 10)], 2),
  way('left', [at(0, 0, 10), at(-8, 0, 20)], 1.5),
  way('right', [at(0, 0, 10), at(8, 0, 20)], 1.5),
);

test('a fork can be walked through without a gap', () => {
  for (const x of [-8, 8]) {
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, p = t < 0.5 ? at(0, 0, t * 20) : at(x * (t * 2 - 1), 0, 10 + 10 * (t * 2 - 1));
      assert.ok(spotAt(fork, p), `gap at ${JSON.stringify(p)}`);
    }
  }
});

const bridge = ground(
  way('below', [at(-10, 0, 0), at(10, 0, 0)], 2),
  way('above', [at(0, 9, -10), at(0, 9, 10)], 2),
);

test('a way far above is not stepped onto', () => {
  assert.equal(spotAt(bridge, at(0, 0, 0))?.id, 'below');
  assert.equal(spotsAt(bridge, at(0, 0, 0)).length, 1);
});

test('from above, the way above is the one found, then the one under it', () => {
  assert.deepEqual(spotsAt(bridge, at(0, 9, 0)).map((s) => s.id), ['above', 'below']);
});

const over = (kind: Way['kind']) => ground(
  way('high', [at(0, 5, 0), at(0, 5, 10)], 2, { kind }),
  way('low', [at(2, 0, 0), at(2, 0, 10)], 2),
);

test('on foot nobody walks off an edge onto a way below', () => {
  assert.ok(Math.abs(hold(over('bough'), at(1.5, 5.3, 5), at(3, 5.3, 5), false).x - 2) < 0.01);
});

test('a jump may leave a bough for a way below it', () => {
  assert.equal(hold(over('bough'), at(1.5, 6, 5), at(3, 6, 5), true).x, 3);
});

test('nobody leaves a stair over its rail, not even by jumping', () => {
  assert.ok(Math.abs(hold(over('stair'), at(1.5, 6, 5), at(3, 6, 5), true).x - 2) < 0.01);
});

test('a jump may not leave a bough for a way further below than the drop', () => {
  const deep = ground(way('high', [at(0, 13, 0), at(0, 13, 10)], 2), way('low', [at(2, 0, 0), at(2, 0, 10)], 2));
  assert.ok(Math.abs(hold(deep, at(1.5, 14, 5), at(3, 14, 5), true).x - 2) < 0.01);
});

// A trunk with a way winding twice round it, each turn a little further out, and a curved fork at its foot.
const spiral: Vec[] = [];
for (let k = 0; k <= 32; k++) {
  const a = (k / 32) * Math.PI * 4;
  const r = 10 + a / (Math.PI * 2);
  spiral.push(at(r * Math.cos(a), (a / (Math.PI * 2)) * 6, r * Math.sin(a)));
}
const tree: Ground = {
  ways: [
    way('spiral', spiral, 2, { kind: 'ledge' }),
    way('branch', [at(10, 0, 0), at(20, 1, 6), at(22, 1, 18), at(14, 2, 26)], 1.5),
    way('twig', [at(20, 1, 6), at(30, 0, 4), at(34, -1, 12)], 0.8),
    way('rail', [at(22, 1, 18), at(34, 5, 22)], 1.2, { kind: 'stair' }),
  ],
  pads: [{ id: 'clearing', at: at(14, 2, 27), r: 5 }],
};

test('a way that passes over itself is stood on where the star is', () => {
  for (const turns of [0.25, 0.5, 0.75]) {
    // Just inside the lower turn's middle, so the lower turn is the nearer of the two seen from above.
    const a = turns * Math.PI * 2, r = 10 + turns + 0.2;
    const high = at(r * Math.cos(a), (turns + 1) * 6 + 0.3, r * Math.sin(a));
    assert.ok(Math.abs(spotAt(tree, high)!.y - (turns + 1) * 6) < 0.7, `fell through at ${turns}`);
    assert.ok(Math.abs(spotAt(tree, { ...high, y: turns * 6 + 0.3 })!.y - turns * 6) < 0.7);
  }
});

test('hold always ends on the ground, and near where it began', () => {
  let state = 4321;
  const roll = () => (state = (state * 48271) % 2147483647) / 2147483647;
  let tries = 0, held = 0;
  while (tries < 2000) {
    const w = tree.ways[Math.floor(roll() * tree.ways.length)]!;
    const i = Math.floor(roll() * w.points.length), c = w.points[i]!;
    const from = at(c.x + (roll() - 0.5) * 2 * w.half[i]!, c.y + 0.4, c.z + (roll() - 0.5) * 2 * w.half[i]!);
    const under = spotAt(tree, from);
    if (!under) continue;
    tries++;
    const air = roll() < 0.5;
    from.y = under.y + (air ? roll() * 1.7 : 0);
    const stand = spotAt(tree, from)!;
    const to = at(from.x + (roll() - 0.5) * 6, from.y, from.z + (roll() - 0.5) * 6);
    const p = hold(tree, from, to, air);
    if (p.x !== to.x || p.z !== to.z) held++;
    const spot = spotAt(tree, p);
    const told = `from ${JSON.stringify(from)} to ${JSON.stringify(to)} air ${air} gave ${JSON.stringify(p)}`;
    assert.ok(spot, `no ground: ${told}`);
    assert.ok(spot.y >= stand.y - (air && !stand.stair ? DROP : STEP_DOWN), `too far down: ${told}`);
    assert.ok(Math.hypot(p.x - from.x, p.z - from.z) <= 2 * Math.hypot(to.x - from.x, to.z - from.z) + 1e-9, told);
  }
  assert.ok(held > 200, `edges were hardly tried: ${held}`);
});

test('a sharp corner has no gap on its outside', () => {
  const corner = ground({ id: 'corner', kind: 'bough', points: [at(0, 0, 0), at(10, 0, 0), at(10, 0, 10)], half: [2, 2, 2] });
  for (let k = 0; k <= 20; k++) {
    const a = -Math.PI / 2 + (k / 20) * (Math.PI / 2);
    assert.ok(spotAt(corner, at(10 + 1.9 * Math.cos(a), 0, 1.9 * Math.sin(a))), `gap at ${k}`);
    assert.equal(spotAt(corner, at(10 + 2.1 * Math.cos(a), 0, 2.1 * Math.sin(a))), null);
  }
});

test('a spot says where on the way it is', () => {
  const s = spotAt(straight, at(1, 0, 5))!;
  assert.ok(Math.abs(s.s - 5) < 1e-6 && Math.abs(s.d + 1) < 1e-6 && s.half === 2, JSON.stringify(s));
  assert.deepEqual([s.along.x, s.along.z, s.stair, s.bounce], [0, 1, false, 0]);
  assert.ok(Math.abs(s.y - (0.2 - 0.4 * 0.5 ** 4 + snow(1, 5))) < 1e-9);
});

test('a way comes before a pad at the same height', () => {
  const g: Ground = { ways: [way('w', [at(0, 0, 0), at(0, 0, 9)], 2, { kind: 'ledge' })], pads: [{ id: 'p', at: at(0, 0.02, 4), r: 3, bounce: 9 }] };
  assert.deepEqual(spotsAt(g, at(0, 0, 4)).map((s) => [s.id, s.bounce]), [['w', 0], ['p', 9]]);
});

test('snow is small, smooth and always the same', () => {
  let low = 0, high = 0;
  for (let i = 0; i < 4000; i++) {
    const x = i * 0.137 - 200, z = i * -0.291 + 70, n = snow(x, z);
    low = Math.min(low, n); high = Math.max(high, n);
    assert.ok(Math.abs(snow(x + 0.01, z) - n) < 0.01);
    assert.equal(snow(x, z), n);
  }
  assert.ok(low >= -0.15 && high <= 0.15 && low < -0.08 && high > 0.08, `${low} ${high}`);
});

test('trace passes its end points and keeps its spacing', () => {
  const ends = [at(0, 0, 0), at(3, 1, 4), at(10, 1, 5), at(11, 2, 20)];
  for (const step of [0.5, 1]) {
    const line = trace(ends, step);
    assert.deepEqual(line[0], ends[0]);
    assert.deepEqual(line.at(-1), ends.at(-1));
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!, gap = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      assert.ok(Math.abs(gap - step) <= step * 0.2, `gap ${gap} at ${i}`);
    }
    // It goes through the points between, too.
    for (const p of ends) assert.ok(line.some((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) <= step * 0.6));
  }
});

const chain: Ground = {
  ways: [
    way('first', [at(0, 0, 0), at(0, 0, 10)], 2, { main: 0 }),
    way('second', [at(0, 0, 10), at(10, 0, 10)], 2, { main: 10 }),
    way('side', [at(0, 0, 5), at(-6, 0, 5)], 1),
  ],
  pads: [{ id: 'end', at: at(12, 0, 10), r: 3, main: 20 }],
};
const near = (p: Vec, x: number, z: number) => assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6, JSON.stringify(p));

test('ahead crosses from one main piece to the next, both ways', () => {
  assert.ok(Math.abs(lengthOf(chain.ways[0]!) - 10) < 1e-6);
  near(ahead(chain, spotAt(chain, at(0, 0, 8))!, 5), 3, 10);
  near(ahead(chain, spotAt(chain, at(3, 0, 10))!, -5), 0, 8);
  near(ahead(chain, spotAt(chain, at(8, 0, 10))!, 5), 12, 10); // onto the pad at the end
  near(ahead(chain, spotAt(chain, at(0, 0, 2))!, -5), 0, 0);
});

test('ahead stops at the end of a side way, and gives the middle of a pad', () => {
  near(ahead(chain, spotAt(chain, at(-4, 0, 5))!, 9), -6, 5);
  near(ahead(chain, spotAt(chain, at(13.5, 0, 10))!, 9), 12, 10);
});

test('mainAt counts along the main way only', () => {
  assert.ok(Math.abs(mainAt(chain, spotAt(chain, at(4, 0, 10))!)! - 14) < 1e-6);
  assert.equal(mainAt(chain, spotAt(chain, at(14, 0, 10))!), 20);
  assert.equal(mainAt(chain, spotAt(chain, at(-4, 0, 5))!), null);
});

// A trunk 2 metres thick and 10 high at 0, 0.
const TRUNK = [{ x: 0, z: 0, r: 2, y: 0, high: 10 }];
const place = (x: number, y = 5, z = 0) => ({ x, y, z });

test('what is behind something solid is hidden from the eye', () => {
  assert.equal(hidden(TRUNK, place(-10), place(10)), true);
  assert.equal(hidden(TRUNK, place(-10), place(1.5)), true); // inside it, on the far side
  assert.equal(hidden([], place(-10), place(10)), false);
});

test('what is in front of it, beside it, over it or under it is not', () => {
  for (const at of [place(-3), place(-2.1), place(-1.5), place(10, 5, 9)]) assert.equal(hidden(TRUNK, place(-10), at), false, `${at.x}, ${at.z}`);
  assert.equal(hidden(TRUNK, place(-10, 12), place(10, 11)), false);
  assert.equal(hidden(TRUNK, place(-10, -1), place(10, -2)), false);
});

test('the heights that count are those of the line where it passes through', () => {
  assert.equal(hidden(TRUNK, place(-10, 20), place(10, 0)), true); // down through it, though both ends are clear of the middle height
  assert.equal(hidden(TRUNK, place(-10, 5), place(10, 30)), false); // already above it on arriving: 15 and up
});

test('an eye inside something solid sees outwards, but not through its middle', () => {
  assert.equal(hidden(TRUNK, place(-1.5), place(-10)), false);
  assert.equal(hidden(TRUNK, place(-1.5), place(-10, 8, 4)), false);
  assert.equal(hidden(TRUNK, place(-1.5), place(10)), true);
});
