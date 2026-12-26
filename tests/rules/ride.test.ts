import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import type { Vec } from '../../src/rules/ground.ts';
import { HOP, newRiding, onGarland, shellAt, starAt, STEP_IN, stepRide, stepsIn, type Ride, type RideBulb, type Riding } from '../../src/rules/ride.ts';

const at = (x: number, y = 0, z = 0): Vec => ({ x, y, z });
const gap = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const FRAME = 1 / 60;
const real = cookieBough.ride;

// A made-up garland along x, a point every half metre, as high as `high` says.
function made(length: number, high: (x: number) => number = () => 0, bulbs: RideBulb[] = []): Ride {
  const points = Array.from({ length: length * 2 + 1 }, (_, i) => at(i / 2, high(i / 2)));
  return { id: 'made', points, seconds: 20, to: at(length + 3), bulbs };
}

const bulb = (t: number, side: -1 | 1): RideBulb => ({ t, side, note: 0 });
const some = made(300, () => 0, [bulb(3, -1), bulb(4, 1), bulb(6, -1), bulb(8, 1)]);

// Steps until the ride is over, and gives how many steps that took.
function finish(r: Riding, ride: Ride, x: number, dt: number): number {
  for (let steps = 1; steps < 100000; steps++) if (stepRide(r, ride, x, dt)) return steps;
  throw new Error('the ride does not end');
}

// A whole ride with the keys and the robin as `keys` says for each moment.
function rideOn(ride: Ride, keys: (r: Riding) => [x: number, robin?: number], r = newRiding(ride, ride.points[0]!)): Riding {
  for (let i = 0; i < 100000; i++) {
    const [x, robin] = keys(r);
    if (stepRide(r, ride, x, FRAME, robin)) return r;
  }
  throw new Error('the ride does not end');
}

const sorted = (lit: number[]) => [...lit].sort((a, b) => a - b);
const onSide = (ride: Ride, side: number) => ride.bulbs.flatMap((b, i) => (b.side === side ? [i] : []));

test('the star steps in by itself from near the shell only', () => {
  assert.equal(stepsIn(some, at(STEP_IN - 0.01)), true);
  assert.equal(stepsIn(some, at(STEP_IN + 0.01)), false);
  assert.equal(stepsIn(some, at(0, STEP_IN + 0.01)), false); // height counts
  assert.equal(stepsIn(some, at(300)), false); // the far end is no way in
  assert.equal(stepsIn(some, at(4), 5), true);
});

test('a ride begins with the jump in, from a copy of where the star stood', () => {
  const from = at(-1, 0, 1), r = newRiding(some, from);
  assert.deepEqual(r, { id: 'made', t: -HOP, lean: 0, lit: [], from: at(-1, 0, 1) });
  from.x = 9;
  assert.equal(r.from.x, -1);
  assert.deepEqual(starAt(some, r), at(-1, 0, 1));
});

test('it takes the seconds of the ride and the two jumps', () => {
  const r = newRiding(some, at(0));
  const steps = finish(r, some, 0, 0.05);
  assert.ok(Math.abs(steps * 0.05 - (some.seconds + 2 * HOP)) <= 0.05 + 1e-6, `${steps * 0.05} s`);
  assert.equal(r.t, some.seconds + HOP);
  assert.equal(stepRide(r, some, 0, 0.05), true);
  assert.equal(r.t, some.seconds + HOP);
});

test('a very long frame does not skip the ride', () => {
  const r = newRiding(some, at(0));
  assert.equal(stepRide(r, some, 0, 60), false);
  assert.ok(Math.abs(r.t - (0.05 - HOP)) < 1e-9, `${r.t}`);
});

test('the garland begins and ends at its two ends, whatever the time', () => {
  assert.ok(gap(onGarland(some, 0).p, at(0)) < 1e-6);
  assert.ok(gap(onGarland(some, -3).p, at(0)) < 1e-6);
  assert.ok(gap(onGarland(some, some.seconds).p, at(300)) < 1e-6);
  assert.ok(gap(onGarland(some, some.seconds + 3).p, at(300)) < 1e-6);
  assert.deepEqual(onGarland(some, 10).along, at(1));
});

for (const [name, ride] of [['a made-up garland', some], ['the garland of Cookie Bough', real]] as const) {
  const length = ride.points.slice(1).reduce((sum, p, i) => sum + gap(p, ride.points[i]!), 0);

  test(`${name}: it sets off slowly and arrives slowly`, () => {
    for (const t of [0, ride.seconds]) assert.ok(onGarland(ride, t).speed < 4, `${onGarland(ride, t).speed} m/s at ${t} s`);
  });

  test(`${name}: the metres gone only grow, from none to the whole garland`, () => {
    const far = Array.from({ length: Math.ceil(ride.seconds * 60) + 1 }, (_, i) => onGarland(ride, i * FRAME).far);
    assert.ok(far[0] === 0 && Math.abs(far.at(-1)! - length) < 1e-6 && far.every((m, i) => i === 0 || m > far[i - 1]!), `${far[0]} to ${far.at(-1)} of ${length}`);
  });

  test(`${name}: the speed is the speed it goes at`, () => {
    let sum = 0, count = 0;
    for (let t = FRAME / 2; t < ride.seconds; t += FRAME, count++) sum += onGarland(ride, t).speed;
    const far = (sum / count) * ride.seconds;
    assert.ok(Math.abs(far - length) < length * 0.02, `${far} for ${length}`);
  });

  test(`${name}: nothing jumps`, () => {
    let last = onGarland(ride, 0);
    for (let t = FRAME; t < ride.seconds + FRAME; t += FRAME) {
      const now = onGarland(ride, t), step = gap(now.p, last.p);
      assert.ok(step <= last.speed * FRAME * 1.3 + 0.02, `a step of ${step} at ${t.toFixed(2)} s, at ${last.speed} m/s`);
      assert.ok(Math.abs(Math.hypot(now.along.x, now.along.y, now.along.z) - 1) < 1e-9);
      assert.ok(gap(now.along, last.along) < 0.2, `the direction jumps at ${t.toFixed(2)} s`);
      assert.ok(Math.abs(now.speed - last.speed) < 1, `the speed jumps at ${t.toFixed(2)} s`);
      last = now;
    }
  });
}

test('the ride down Cookie Bough gets fast', () => {
  const speeds = Array.from({ length: 300 }, (_, i) => onGarland(real, i / 10).speed);
  assert.ok(Math.max(...speeds) > 14, `${Math.max(...speeds)} m/s`);
});

test('it is faster where the garland is steep', () => {
  // Level, then down one metre in five from 150 to 250, then level again.
  const hill = made(400, (x) => -0.2 * Math.max(0, Math.min(x - 150, 100)));
  const speedAt = (x: number) => {
    for (let t = 0; t <= hill.seconds; t += FRAME) if (onGarland(hill, t).p.x >= x) return onGarland(hill, t).speed;
    throw new Error(`never at ${x}`);
  };
  assert.ok(speedAt(200) > speedAt(100) * 1.4 && speedAt(200) > speedAt(300) * 1.4, `${speedAt(100)} ${speedAt(200)} ${speedAt(300)}`);
});

test('the shell leans to the side of the key, and the star sits in it', () => {
  const r = newRiding(some, at(0));
  while (r.t < 5) stepRide(r, some, 1, FRAME); // the garland runs along x, so the player's right is z
  const middle = onGarland(some, r.t).p, shell = shellAt(some, r);
  assert.ok(Math.abs(shell.z - middle.z - 0.55) < 0.01 && shell.x === middle.x && shell.y === middle.y, JSON.stringify(shell));
  assert.deepEqual(starAt(some, r), shell);
  while (r.t < 8) stepRide(r, some, -5, FRAME); // further than all the way counts as all the way
  assert.ok(r.lean >= -1 && Math.abs(shellAt(some, r).z + 0.55) < 0.01, `${r.lean}`);
});

test('the star jumps into the shell and out of it on an arc', () => {
  const r = newRiding(some, at(-2, 0, 0));
  while (r.t < -HOP / 2 - 1e-9) stepRide(r, some, 1, HOP / 28);
  assert.equal(r.lean, 0); // no leaning in the air
  assert.ok(gap(starAt(some, r), at(-1, 1.2, 0)) < 1e-6, JSON.stringify(starAt(some, r)));
  while (r.t < some.seconds + HOP / 2 - 1e-9) stepRide(r, some, 1, 0.05);
  r.t = some.seconds + HOP / 2;
  r.lean = 0;
  assert.ok(gap(starAt(some, r), at(301.5, 1.2, 0)) < 1e-6, JSON.stringify(starAt(some, r)));
  finish(r, some, 1, 0.05);
  assert.ok(gap(starAt(some, r), some.to) < 1e-6);
});

test('leaning eases away while the star jumps out', () => {
  const r = newRiding(some, at(0));
  while (r.t < some.seconds) stepRide(r, some, 1, FRAME);
  assert.ok(r.lean > 0.9);
  finish(r, some, 1, FRAME);
  assert.ok(r.lean < 0.1, `${r.lean}`);
});

test('leaning left lights the bulbs on the left only, and right those on the right', () => {
  assert.deepEqual(rideOn(some, () => [-1]).lit, [0, 2]);
  assert.deepEqual(rideOn(some, () => [1]).lit, [1, 3]);
  assert.deepEqual(rideOn(some, () => [0]).lit, []);
});

test('a bulb lights a little early and a little late, and not otherwise', () => {
  const late = (when: number) => {
    const r = newRiding(some, at(0));
    for (let i = 0; i < 100000 && !stepRide(r, some, 0, 0.01); i++) if (r.t >= when) r.lean = -1;
    return r.lit.includes(0);
  };
  assert.deepEqual([late(3.22), late(3.27)], [true, false]);
  const early = (until: number) => {
    const r = newRiding(some, at(0));
    r.t = 2;
    while (r.t < until) {
      r.lean = -1;
      stepRide(r, some, -1, 0.01);
    }
    return r.lit.includes(0);
  };
  assert.deepEqual([early(2.83), early(2.88)], [false, true]);
});

test('a small tilt leans a little and lights nothing', () => {
  let most = 0;
  const r = rideOn(some, (now) => {
    most = Math.max(most, Math.abs(now.lean));
    return [-0.2];
  });
  assert.ok(most > 0.15 && most < 0.21, `${most}`);
  assert.deepEqual(r.lit, []);
});

test('with the star on one side and the robin on the other, all the bulbs light', () => {
  assert.deepEqual(sorted(rideOn(some, () => [-1, 1.5]).lit), [0, 1, 2, 3]);
  assert.deepEqual(sorted(rideOn(some, () => [1, -0.1]).lit), [0, 1, 2, 3]);
});

test('the robin in the middle lights none', () => {
  assert.deepEqual(rideOn(some, () => [0, 0.05]).lit, []);
  assert.deepEqual(rideOn(some, () => [0, -0.05]).lit, []);
});

test('each bulb lights once in a ride, and again in the next', () => {
  const first = rideOn(some, () => [-1, 1]), second = rideOn(some, () => [-1, 1]);
  assert.equal(first.lit.length, some.bulbs.length);
  assert.deepEqual(second.lit, first.lit);
});

test('a key held to one side lights every bulb of Cookie Bough on that side', () => {
  for (const side of [-1, 1]) assert.deepEqual(sorted(rideOn(real, () => [side]).lit), onSide(real, side), `side ${side}`);
});

test('leaning after the single bulbs of Cookie Bough plays the whole tune', () => {
  const alone = real.bulbs.filter((b) => real.bulbs.filter((other) => other.note === b.note).length === 1);
  const r = rideOn(real, ({ t }) => [(alone.find((b) => b.t > t) ?? alone.at(-1)!).side]);
  const played = new Set(r.lit.map((i) => real.bulbs[i]!.note));
  assert.deepEqual([...new Set(real.bulbs.map((b) => b.note))].filter((note) => !played.has(note)), [], 'notes that were not heard');
});
