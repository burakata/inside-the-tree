// A2: "Two minutes of random keys on every bough, edge and ride never leave the star outside the tree or stuck."
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { spotAt, type Vec } from '../../src/rules/ground.ts';
import { HOP, newRiding, starAt, stepRide, stepsIn } from '../../src/rules/ride.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';

const { ground, start, ride } = cookieBough;
const clearing = ground.pads.find((pad) => pad.id === 'clearing')!;
const shell = ride.points[0]!;

// The same "random" keys every time, so that a failure can be looked at again.
function dice(seed: number): () => number {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

const gap = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// How far p is from the nearest place on the garland.
function offGarland(p: Vec): number {
  let best = Infinity;
  for (let i = 1; i < ride.points.length; i++) {
    const a = ride.points[i - 1]!, b = ride.points[i]!;
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1)));
    best = Math.min(best, gap(p, { x: a.x + x * t, y: a.y + y * t, z: a.z + z * t }));
  }
  return best;
}

// Where the star stands when it has walked from the middle of the clearing to the shell and steps in.
function walkIn(): Vec {
  const star = newStar(clearing.at);
  for (let time = 0; time < 10; time += 1 / 50) {
    if (stepsIn(ride, star.p)) return { ...star.p };
    const x = shell.x - star.p.x, z = shell.z - star.p.z, far = Math.hypot(x, z);
    stepStar(star, { x: x / far, z: z / far, jump: false }, ground, 1 / 50);
  }
  throw new Error(`never got to the shell: ${JSON.stringify(star.p)}`);
}

// Rides again and again for two minutes of game time. `key` gives left, right or nothing for the next moment.
function ridesFor(seed: number, key: (roll: () => number) => number): void {
  const roll = dice(seed), from = walkIn();
  let total = 0;
  while (total < 120) {
    const r = newRiding(ride, from);
    let time = 0, next = 0, x = 0, robin: number | undefined, over = false;
    while (!over) {
      if (time >= next) {
        x = key(roll);
        robin = roll() < 0.5 ? undefined : roll() * 6 - 3;
        next = time + 0.1 + roll();
      }
      const dt = 1 / 144 + roll() * (0.2 - 1 / 144);
      over = stepRide(r, ride, x, dt, robin);
      time += Math.min(dt, 0.05);
      const p = starAt(ride, r), where = `at ${r.t.toFixed(2)} s: ${JSON.stringify(p)}`;
      if (r.t < 0 || r.t > ride.seconds) {
        const [a, b] = r.t < 0 ? [from, shell] : [ride.points.at(-1)!, ride.to];
        assert.ok(Math.min(gap(p, a), gap(p, b)) <= gap(a, b) + 1.5, `lost in the jump ${where}`);
      } else {
        assert.ok(offGarland(p) <= 1.5, `off the garland ${where}`);
      }
      assert.ok(time <= ride.seconds + 2 * HOP + 0.1, `the ride does not end ${where}`);
    }
    total += time;
    landsAndWalks(starAt(ride, r));
  }
}

function landsAndWalks(p: Vec): void {
  assert.ok(gap(p, ride.to) <= 0.05, `not where the ride ends: ${JSON.stringify(p)}`);
  const spot = spotAt(ground, p);
  assert.ok(spot && Math.abs(spot.y - p.y) <= 0.05, `no ground under the feet: ${JSON.stringify(p)}`);
  assert.ok(spot.id === 'landing' || spot.id === 'main-bough', spot.id);
  const star = newStar(p), x = start.x - p.x, z = start.z - p.z, far = Math.hypot(x, z);
  for (let time = 0; time < 0.6; time += 1 / 50) {
    stepStar(star, { x: x / far, z: z / far, jump: false }, ground, 1 / 50);
    assert.ok(spotAt(ground, star.p) && !star.air, `left the ground after the ride: ${JSON.stringify(star.p)}`);
  }
  assert.ok(Math.hypot(star.p.x - p.x, star.p.z - p.z) > 2, `stuck after the ride: ${JSON.stringify(star.p)}`);
}

for (let seed = 1; seed <= 4; seed++) {
  // Left, right, both (which is neither) or none.
  test(`two minutes of rides with random keys, ${seed}`, () => ridesFor(seed, (roll) => [-1, 1, 0, 0][Math.floor(roll() * 4)]!));
}

test('two minutes of rides without a key', () => ridesFor(5, () => 0));

for (const [name, x] of [['left', -1], ['right', 1]] as const) {
  test(`two minutes of rides with the ${name} key held all the time`, () => ridesFor(6, () => x));
}
