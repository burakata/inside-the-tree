import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { spotAt } from '../../src/rules/ground.ts';
import { errand, JOY, onErrand } from '../../src/rules/errand.ts';

const { ground, mainLength, residents } = cookieBough;
const from = residents[0]!.at, to = { x: -9, y: 3.6, z: 6.2 }, trip = errand(ground, mainLength, from, to);
const far = (a: { x: number; y: number; z: number }, b: typeof a) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('it waits for a moment, runs, and stays where it was going', () => {
  assert.deepEqual(onErrand(trip, 0).p, from);
  assert.deepEqual(onErrand(trip, JOY).p, from);
  assert.equal(onErrand(trip, JOY + 1).running, true);
  assert.ok(far(onErrand(trip, trip.arrives).p, to) < 0.01);
  assert.ok(far(onErrand(trip, 1e6).p, to) < 0.01);
  assert.equal(onErrand(trip, 1e6).running, false);
});

test('it runs along the way without jumps, and never through the air', () => {
  let before = onErrand(trip, 0).p;
  for (let since = 0; since < trip.arrives; since += 0.05) {
    const { p, running } = onErrand(trip, since);
    assert.ok(far(p, before) < 0.6, `a jump of ${far(p, before)} at ${since}`);
    if (running && far(p, from) > 5 && far(p, to) > 3) assert.ok(Math.abs(spotAt(ground, p)!.y - p.y) < 0.6, `not on the ground at ${since}`);
    before = p;
  }
});
