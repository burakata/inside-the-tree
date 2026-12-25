// Nobody walks through what stands on the bough. That there is room to get past is tested by A2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside, BODY, hidden, hold, spotAt, spotsAt } from '../../src/rules/ground.ts';
import { stepsIn } from '../../src/rules/ride.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';
import { canGive, fresh, HAND, lying, uncover } from '../../src/rules/wishes.ts';

const { ground, houses, cookies, gate, things, residents, oven, bulbs, high, mainLength, ride } = cookieBough, solids = ground.solids!;

test('whoever walks at a thing from any side never ends up inside it', () => {
  for (const { x, z, r, y } of solids.slice(0, -1)) {
    for (let turn = 0; turn < 6.2; turn += 0.52) {
      const p = { x: x + Math.sin(turn) * (r + 2), y: y + 0.4, z: z + Math.cos(turn) * (r + 2) }, spot = spotAt(ground, p);
      if (!spot || Math.abs(spot.y - y) > 1.5 || solids.some((it) => Math.hypot(p.x - it.x, p.z - it.z) < it.r + BODY)) continue;
      const star = newStar({ ...p, y: spot.y });
      for (let time = 0; time < 1.5; time += 1 / 60) {
        stepStar(star, { x: -Math.sin(turn), z: -Math.cos(turn), jump: false }, ground, 1 / 60);
        assert.ok(Math.hypot(star.p.x - x, star.p.z - z) > r + BODY - 0.02, `inside the thing at ${x}, ${z}`);
      }
    }
  }
});

test('the gate, the cookies and the houses are there', () => {
  assert.ok(gate.main < 15 && cookies.length > 10 && houses.length === 3, `${gate.main} ${cookies.length} ${houses.length}`);
});

test('nobody can walk into the gingerbread child, and no cookie crowds it', () => {
  const { at } = residents[0]!;
  for (let turn = 0; turn < 6.2; turn += 0.1) {
    assert.equal(spotAt(ground, { x: at.x + Math.sin(turn) * 0.6, y: at.y, z: at.z + Math.cos(turn) * 0.6 }), null);
  }
  assert.ok(cookies.every((p) => Math.hypot(p.x - at.x, p.z - at.z) >= 4));
});

test('the buttons lie on the ground, and there is room past the pine cone', () => {
  for (const { id, at } of things) assert.ok(Math.abs(spotAt(ground, at)!.y - at.y) < 0.01, `${id} floats or is buried`);
  const snowy = things.find((t) => t.cover === 'snow')!.at, end = ground.ways.find((w) => w.id === 'snow-twig')!.points.at(-1)!;
  assert.ok(Math.abs(Math.hypot(snowy.x - end.x, snowy.z - end.z) - 1.2) < 0.05, 'not 1.2 m before the end of the twig');
  const dark = things.find((t) => t.cover === 'dark')!.at, cone = solids.find((s) => s.x === dark.x && s.z === dark.z)!;
  const spot = spotAt(ground, dark)!, off = Math.abs(spot.d);
  assert.ok(Math.abs(off - 1.1) < 0.05, `${off} from the middle line`);
  assert.ok(spot.half + off - cone.r - BODY > 1, 'too narrow on the other side');
});

test('the oven can be stood at, and its light starts beyond the last bulb', () => {
  const { at, from, to } = oven;
  assert.ok(Math.abs(spotAt(ground, at)!.y - at.y) < 0.01);
  for (const { x, z, r } of solids) assert.ok(Math.hypot(at.x - x, at.z - z) - r >= 0.5, `too close to the thing at ${x}, ${z}`);
  assert.ok(from > Math.max(...bulbs) && to > from);
});

test('the buttons can be given from the middle of the way beside the child', () => {
  const { at } = residents[0]!, all = { ...fresh(), found: things.map((thing) => thing.id) };
  const nearest = Math.min(...Array.from({ length: 40 }, (_, i) => beside(ground, 110 + i * 0.5, 0).p).map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
  assert.ok(nearest < HAND - 1, `${nearest} away`);
  assert.equal(canGive(all, cookieBough, beside(ground, 119, 0).p)?.id, 'buttons');
});

test('a jump anywhere round the snowy button shakes the snow off, at the very end of the twig too', () => {
  const { at } = things.find((thing) => thing.cover === 'snow')!;
  for (let turn = 0; turn < 6.28; turn += 0.2) {
    let p = at; // walks away from it until the bough ends, or for three steps
    for (let i = 0; i < 30; i++) p = hold(ground, p, { x: p.x + Math.sin(turn) * 0.1, y: p.y, z: p.z + Math.cos(turn) * 0.1 }, false);
    assert.deepEqual(uncover(fresh(), things, p, 'jump'), ['button-snow'], `not from ${Math.hypot(p.x - at.x, p.z - at.z).toFixed(2)} away`);
  }
});

test('nothing that hangs on a string is in the way of the star', () => {
  for (const [i, { at, r, string }] of high.entries()) {
    if (string === undefined) continue;
    for (const { id, y } of spotsAt(ground, at)) {
      if (y < at.y) assert.ok(at.y - r - y >= 3.9, `${i} on string ${string} hangs ${(at.y - r - y).toFixed(2)} above ${id}`);
    }
  }
});

test('nothing that hangs high is inside or right against a way above it', () => {
  for (const [i, { at, r }] of high.entries()) {
    for (const way of ground.ways) {
      for (const [k, q] of way.points.entries()) {
        if (q.y <= at.y || Math.hypot(q.x - at.x, q.z - at.z) > way.half[k]! + r) continue;
        assert.ok(q.y - at.y >= 1.5 + r, `${i} (r ${r}) is ${(q.y - at.y).toFixed(2)} under ${way.id}`);
      }
    }
  }
});

test('all along the main way something that hangs high is ahead or beside, in sight and near enough', () => {
  const trunk = [solids.at(-1)!], bare: number[] = [];
  for (let main = 0; main <= mainLength; main += 2) {
    const p = beside(ground, main, 0).p, back = beside(ground, Math.max(main - 0.7, 0), 0).p, on = beside(ground, main + 0.7, 0).p;
    const head = { x: p.x, y: spotAt(ground, { ...p, y: p.y + 0.4 })!.y + 1.5, z: p.z };
    const seen = high.some(({ at }) => (at.x - p.x) * (on.x - back.x) + (at.z - p.z) * (on.z - back.z) >= 0
      && Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z) <= 26 && !hidden(trunk, head, at));
    if (!seen) bare.push(main);
  }
  assert.deepEqual(bare, [], 'metres along the main way with nothing to fly to');
});

test('with two players the plain button lies well above the main way beside it', () => {
  const { at } = lying(things, 2).find((t) => t.id === 'button-plain')!;
  const flat = (q: { x: number; z: number }) => Math.hypot(q.x - at.x, q.z - at.z);
  const q = ground.ways.filter((w) => w.main !== undefined).flatMap((w) => w.points).sort((a, b) => flat(a) - flat(b))[0]!;
  const up = at.y - spotAt(ground, { ...q, y: q.y + 0.4 })!.y;
  assert.ok(up >= 3, `only ${up.toFixed(2)} above`);
});

// How far p is from the nearest place on the garland.
const offGarland = (p: { x: number; y: number; z: number }) => Math.min(...ride.points.slice(1).map((b, i) => {
  const a = ride.points[i]!, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1)));
  return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t, p.z - a.z - z * t);
}));

test('the star steps into the shell from the rim of the clearing, and from nowhere else', () => {
  const shell = ride.points[0]!, clearing = ground.pads.find((pad) => pad.id === 'clearing')!;
  assert.equal(spotAt(ground, shell), null, 'the shell stands where one can walk');
  assert.equal(stepsIn(ride, clearing.at), false, 'from the middle of the clearing');
  for (const way of ground.ways) assert.ok(!way.points.some((p) => stepsIn(ride, p)), `from ${way.id}`);
  const star = newStar(clearing.at);
  for (let time = 0; time < 5 && !stepsIn(ride, star.p); time += 1 / 60) {
    const x = shell.x - star.p.x, z = shell.z - star.p.z, far = Math.hypot(x, z);
    stepStar(star, { x: x / far, z: z / far, jump: false }, ground, 1 / 60);
  }
  assert.ok(stepsIn(ride, star.p) && !star.air, `not reached: ${JSON.stringify(star.p)}`);
});

test('the shell stands outside the walkable places at the end too', () => {
  assert.equal(spotAt(ground, ride.points.at(-1)!), null);
});

test('the garland keeps clear of the ways and the pads, but for its two ends', () => {
  const walkable = [
    ...ground.ways.flatMap((way) => way.points.map((p, i) => ({ id: way.id, p, half: way.half[i]! }))),
    ...ground.pads.map((pad) => ({ id: pad.id, p: pad.at, half: pad.r })),
  ];
  const along = [0];
  for (let i = 1; i < ride.points.length; i++) {
    const a = ride.points[i - 1]!, b = ride.points[i]!;
    along.push(along[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  for (const [i, p] of ride.points.entries()) {
    if (along[i]! <= 12 || along.at(-1)! - along[i]! <= 12) continue;
    for (const { id, p: q, half } of walkable) {
      const far = Math.hypot(Math.max(0, Math.hypot(p.x - q.x, p.z - q.z) - half), p.y - q.y);
      assert.ok(far >= 5, `${far.toFixed(2)} from ${id}, ${along[i]!.toFixed(0)} m down the garland`);
    }
  }
});

test('the bulbs of the ride are in order of time, and none at its very start or end', () => {
  const times = ride.bulbs.map((bulb) => bulb.t);
  assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]!), 'out of order');
  assert.ok(times[0]! > 2 && times.at(-1)! <= ride.seconds - 2, `${times[0]} to ${times.at(-1)}`);
});

test('nothing that hangs high is in the way of the ride', () => {
  for (const [i, { at, r }] of high.entries()) assert.ok(offGarland(at) >= 3.5 + r, `${i} is ${offGarland(at).toFixed(2)} from the garland`);
});
