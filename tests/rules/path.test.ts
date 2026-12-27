import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside, spotAt, trace, type Vec, type Way } from '../../src/rules/ground.ts';
import { paths } from '../../src/rules/path.ts';

const { ground, things } = cookieBough;
const path = paths(ground);
const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const thing = (id: string) => things.find((t) => t.id === id)!.at;
const on = (points: Vec[], id: string) => points.some((p) => spotAt(ground, p)?.id === id);

const middles = [
  ...ground.ways.map((way) => ({ id: way.id, p: way.points[way.points.length >> 1]! })),
  ...ground.pads.map((pad) => ({ id: pad.id, p: pad.at })),
];

test('there is a way from every piece to every other, in short steps over the ground', () => {
  for (const from of middles) {
    for (const to of middles) {
      const points = path(from.p, to.p), name = `${from.id} to ${to.id}`;
      assert.deepEqual([points[0], points.at(-1)], [from.p, to.p], name);
      for (let i = 1; i < points.length - 1; i++) {
        const step = far(points[i - 1]!, points[i]!), spot = spotAt(ground, points[i]!);
        assert.ok(step <= 3.5, `${name}: a step of ${step.toFixed(1)}`);
        assert.ok(spot && Math.abs(spot.y - points[i]!.y) <= 1, `${name}: off the ground at ${JSON.stringify(points[i])}`);
      }
      // The last step is to `to` itself, which may be a little off the ways, but not a whole piece away.
      assert.ok(far(points.at(-2)!, to.p) <= 3, `${name}: stops short`);
    }
  }
});

test('from the ledge to the upper bough it goes up the stair and not through the trunk', () => {
  const ledge = ground.ways.find((way) => way.id === 'ledge')!;
  const points = path(ledge.points[ledge.points.length >> 1]!, beside(ground, cookieBough.mainLength - 40, 0).p);
  assert.ok(on(points, 'stair'), 'not by the stair');
  for (const p of points) assert.ok(Math.hypot(p.x, p.z) >= 9, `in the trunk at ${JSON.stringify(p)}`);
});

test('to the dark button it goes by the hollow', () => {
  assert.ok(on(path(beside(ground, 30, 0).p, thing('button-dark')), 'hollow'));
});

test('from the top of the hollow it goes over the ledge to the way below it, and not back down', () => {
  const points = path(ground.ways.find((way) => way.id === 'hollow')!.points.at(-1)!, beside(ground, 121, -3.2).p);
  const long = points.slice(1).reduce((sum, q, i) => sum + far(points[i]!, q), 0);
  assert.ok(long < 40, `${Math.round(long)} m`);
});

test('from a place to itself it is short', () => {
  for (const { id, p } of middles) {
    const points = path(p, p);
    const long = points.slice(1).reduce((sum, q, i) => sum + far(points[i]!, q), 0);
    assert.ok(long < 3, `${id}: ${long}`);
  }
});

test('it does not begin by going back', () => {
  const from = beside(ground, 30.4, 0).p, points = path(from, beside(ground, 45, 0).p);
  assert.ok(far(points[1]!, beside(ground, 45, 0).p) < far(from, beside(ground, 45, 0).p), 'goes back first');
});

test('a way that only passes over another is not joined to it', () => {
  const way = (id: string, line: Vec[]): Way => ({ id, kind: 'bough', points: trace(line), half: trace(line).map(() => 1.5) });
  const under = way('under', [{ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }]);
  const over = way('over', [{ x: 10, y: 2.5, z: -10 }, { x: 10, y: 2.5, z: 10 }]);
  const from = under.points[0]!, to = over.points.at(-1)!;
  assert.deepEqual(paths({ ways: [under, over], pads: [] })(from, to), [from, to]); // no way there
});
