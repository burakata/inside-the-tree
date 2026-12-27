import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside, spotAt } from '../../src/rules/ground.ts';
import { errand, JOY, onErrand } from '../../src/rules/errand.ts';

const { ground, mainLength } = cookieBough;
const from = beside(ground, 121, -3.2).p, to = { x: -9, y: 3.6, z: 6.2 }, trip = errand(ground, mainLength, from, to); // a short run
const off = beside(ground, 27, -3.2).p, long = errand(ground, mainLength, off, to);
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

test('a short run is run from end to end', () => assert.equal(trip.cut, null));

test('in a long run the middle is left out: one jump, at the cut, and it is there much sooner', () => {
  const jumps: number[] = [];
  let before = onErrand(long, 0).p;
  for (let since = 0.05; since < long.arrives + 0.1; since += 0.05) {
    const { p, running } = onErrand(long, since);
    if (far(p, before) >= 0.6) jumps.push(since);
    if (running && far(p, off) > 5 && far(p, to) > 3) assert.ok(Math.abs(spotAt(ground, p)!.y - p.y) < 0.6, `not on the ground at ${since}`);
    before = p;
  }
  assert.equal(jumps.length, 1, `jumps at ${jumps}`);
  assert.ok(jumps[0]! - 0.05 <= long.cut! && long.cut! <= jumps[0]!, `a jump at ${jumps[0]}, the cut at ${long.cut}`);
  assert.ok(far(onErrand(long, long.cut! - 0.001).p, onErrand(long, long.cut! + 0.001).p) > 50);
  assert.equal(onErrand(long, long.cut! - 0.001).running, true);
  assert.equal(onErrand(long, long.cut! + 0.001).running, true);
  assert.deepEqual(onErrand(long, 0).p, off);
  assert.ok(far(onErrand(long, long.arrives).p, to) < 0.01);
  assert.ok(long.arrives < 7.5, `it takes ${long.arrives}`);
});

test('in a long run it always faces the way it is going', () => {
  const times = [long.cut! - 0.001, long.cut! + 0.0001];
  for (let since = JOY + 0.01; since < long.arrives - 0.01; since += 0.05) times.push(since);
  for (const since of times) {
    const a = onErrand(long, since), b = onErrand(long, since + 0.0005);
    assert.ok(Number.isFinite(a.face), `no way to face at ${since}`);
    if (a.face !== b.face) continue; // a bend in between
    const turned = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z) - a.face;
    assert.ok(Math.cos(turned) > 0.999, `facing wrong at ${since}`);
  }
});
