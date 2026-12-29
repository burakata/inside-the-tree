// Nobody walks through what stands on the bough. That there is room to get past is tested by A2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { ahead, beside, BODY, hidden, hold, lengthOf, spotAt, spotsAt, type Spot } from '../../src/rules/ground.ts';
import { bumps, doorAt } from '../../src/rules/doors.ts';
import { stepsIn } from '../../src/rules/ride.ts';
import { newStar, stepStar, type Star } from '../../src/rules/star.ts';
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

// Where along the main way it is nearest to a place.
const mainNear = (p: { x: number; y: number; z: number }) => {
  const far = Array.from({ length: Math.floor(mainLength) }, (_, main) => beside(ground, main, 0).p).map((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
  return far.indexOf(Math.min(...far));
};

test('the gingerbread child waits behind the gate and before any side way leaves, so that nobody can miss it', () => {
  const child = mainNear(residents[0]!.at), forks = ground.ways.filter((way) => way.main === undefined).map((way) => mainNear(way.points[0]!));
  assert.ok(child > gate.main + 8, `${child} m along the way, in the gate`);
  assert.ok(Math.min(...forks) - child >= 5, `${child} m along the way, and a side way leaves at ${Math.min(...forks)}`);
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
  const nearest = Math.min(...Array.from({ length: 40 }, (_, i) => beside(ground, 17 + i * 0.5, 0).p).map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
  assert.ok(nearest < HAND - 1, `${nearest} away`);
  assert.equal(canGive(all, cookieBough, beside(ground, 25, 0).p)?.id, 'buttons');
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

// The three roofs with a blocked chimney, round the small square at the end of their twig. All of it is played at a
// quick and at a slow frame rate.
const { roofs } = cookieBough, court = ground.pads.find((pad) => pad.id === 'roofs')!;
const cushion = (id: string) => ground.pads.find((pad) => pad.id === id)!;
const FRONT = 1.8; // half as wide as the front of a house
const PAIRS = [['roof-left', 'roof-middle'], ['roof-middle', 'roof-left'], ['roof-middle', 'roof-right'], ['roof-right', 'roof-middle']] as const;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
// The keys held to go from where the star is towards `to`.
const towards = (star: Star, to: { x: number; z: number }, jump = false) => {
  const far = flat(to, star.p);
  return far < 0.1 ? { x: 0, z: 0, jump } : { x: (to.x - star.p.x) / far, z: (to.z - star.p.z) / far, jump };
};
const under = (star: Star) => spotAt(ground, star.p)!.id;
const still = { x: 0, z: 0, jump: false };
// The middle of a roof, and a metre off it all round.
const onRoof = (id: string) => [cushion(id).at, ...Array.from({ length: 8 }, (_, k) => {
  const p = { x: cushion(id).at.x + Math.cos((k * Math.PI) / 4), y: cushion(id).at.y, z: cushion(id).at.z + Math.sin((k * Math.PI) / 4) };
  return { ...p, y: spotAt(ground, p)!.y };
})];
// A star that has jumped once on a roof, and has just begun to bounce there.
function bouncing(from: { x: number; y: number; z: number }, dt: number): Star {
  const star = newStar(from);
  for (let time = 0; time < 2; time += dt) {
    if (stepStar(star, { ...still, jump: time === 0 }, ground, dt).includes('bounce')) return star;
  }
  assert.fail(`no bounce from ${JSON.stringify(from)}`);
}

for (const [rate, dt] of [['a sixtieth', 1 / 60], ['a twentieth', 1 / 20]] as const) {
  test(`jumping again and again towards a roof gets the star bouncing on it within three seconds, in steps of ${rate}`, () => {
    for (const { id, at } of roofs) {
      const star = newStar(court.at);
      let bounced = '';
      for (let time = 0; time < 3 && !bounced; time += dt) {
        if (stepStar(star, towards(star, at, time % 0.5 < 0.2), ground, dt).includes('bounce')) bounced = under(star);
      }
      assert.equal(bounced, id);
    }
  });

  test(`walking at a roof never gets the star onto it or into its house, in steps of ${rate}`, () => {
    const starts = [court.at, ...Array.from({ length: 12 }, (_, k) => ({ ...court.at, x: court.at.x + Math.cos(k / 2) * 1.8, z: court.at.z + Math.sin(k / 2) * 1.8 }))];
    for (const start of starts) {
      for (const { id, at } of roofs) {
        const star = newStar({ ...start, y: spotAt(ground, start)!.y });
        for (let time = 0; time < 3; time += dt) {
          stepStar(star, towards(star, at), ground, dt);
          assert.ok(!under(star).startsWith('roof-') || under(star) === 'roof-twig', `on ${under(star)}, walking at ${id}`);
          for (const roof of roofs) assert.ok(flat(star.p, roof.at) > FRONT + BODY - 0.02, `inside the house of ${roof.id}`);
        }
      }
    }
  });

  test(`a jump that misses a roof never ends inside its house, in steps of ${rate}`, () => {
    for (let k = 0; k < 24; k++) {
      for (const [press, again] of [[0.05, 1.3], [0.2, 0.5], [0.6, 0.9], [1.5, 1.6]] as const) {
        const star = newStar(court.at), turn = (k / 24) * Math.PI * 2;
        for (let time = 0; time < 4; time += dt) {
          stepStar(star, { x: Math.cos(turn), z: Math.sin(turn), jump: time % again < press }, ground, dt);
          if (star.air || under(star) !== court.id) continue;
          for (const roof of roofs) assert.ok(flat(star.p, roof.at) > FRONT + BODY - 0.02, `${flat(star.p, roof.at).toFixed(2)} from ${roof.id}, going ${k}, pressed ${press}`);
        }
      }
    }
  });

  test(`with nothing held the star goes on bouncing on a roof, well above it, in steps of ${rate}`, () => {
    for (const { id, at } of roofs) {
      const star = bouncing(at, dt);
      let bounces = 0, top = star.p.y;
      for (let time = 0; time < 6; time += dt) {
        const events = stepStar(star, still, ground, dt);
        assert.ok(!events.includes('land'), `stopped on ${id}`);
        if (events.includes('bounce')) {
          bounces++;
          assert.equal(under(star), id);
          assert.ok(top - at.y >= 2.5 && top - at.y <= 4.5, `${(top - at.y).toFixed(2)} above ${id}`);
          top = star.p.y;
        }
        top = Math.max(top, star.p.y);
      }
      assert.ok(bounces >= 4, `${bounces} bounces`);
    }
  });

  test(`holding the way to the next roof leads from bouncing on one to bouncing on the next, in steps of ${rate}`, () => {
    for (const [from, to] of PAIRS) {
      for (const start of onRoof(from)) {
        const star = bouncing(start, dt);
        let there = false;
        for (let time = 0; time < 3 && !there; time += dt) {
          const events = stepStar(star, towards(star, cushion(to).at), ground, dt);
          assert.ok(!events.includes('land'), `stopped on ${under(star)}, ${from} to ${to}`);
          there = events.includes('bounce') && under(star) === to;
        }
        assert.ok(there, `not from ${from} to ${to}`);
      }
    }
  });

  test(`from every roof, on foot or bouncing, holding the way to the middle of the square leads back to it, in steps of ${rate}`, () => {
    for (const { id } of roofs) {
      for (const start of onRoof(id)) {
        for (const star of [newStar(start), bouncing(start, dt)]) {
          for (let time = 0; time < 3; time += dt) stepStar(star, towards(star, court.at), ground, dt);
          assert.ok(!star.air && under(star) === court.id, `from ${id}: ${under(star)}`);
        }
      }
    }
  });
}

// Found by playing: off to one side of a roof the star stood half in the wall. The wall begins 1.05 metres in front of `back`, and is
// 1.3 wide to each side.
test('nobody who bounces on a roof gets into the wall of the house behind it, from any side', () => {
  for (const { id, at, back } of roofs) {
    const out = { x: (at.x - back.x) / flat(at, back), z: (at.z - back.z) / flat(at, back) };
    for (let turn = 0; turn < 6.28; turn += 0.1) {
      const star = bouncing(at, 1 / 60);
      for (let time = 0; time < 2.5; time += 1 / 60) {
        stepStar(star, { x: Math.sin(turn), z: Math.cos(turn), jump: false }, ground, 1 / 60);
        const x = star.p.x - back.x, z = star.p.z - back.z, front = x * out.x + z * out.z, aside = Math.abs(x * out.z - z * out.x);
        assert.ok(aside > 1.3 || front > 1.05 + 0.3, `${front.toFixed(2)} before the middle of ${id}'s house, ${aside.toFixed(2)} to the side`);
      }
    }
  }
});

test('nothing lower lies under the square or the roofs that the star could float down to', () => {
  const allowed = new Set([court.id, 'roof-twig', ...roofs.map((roof) => roof.id)]);
  const discs = [{ at: court.at, from: court.r / 2, to: court.r + 0.5 }, ...roofs.map(({ id }) => ({ at: cushion(id).at, from: 0, to: cushion(id).r + 0.5 }))];
  for (const disc of discs) {
    for (let far = disc.from; far <= disc.to; far += 0.25) {
      for (let turn = 0; turn < 6.3; turn += 0.1) {
        const p = { x: disc.at.x + Math.cos(turn) * far, z: disc.at.z + Math.sin(turn) * far };
        // From up there and from close by, because a star in the air reaches only so far down.
        for (const y of [court.at.y + 5, court.at.y + 0.5]) for (const spot of spotsAt(ground, { ...p, y })) assert.ok(allowed.has(spot.id), `${spot.id} at height ${spot.y.toFixed(1)}`);
      }
    }
  }
});

test('each roof lies where its name says for whoever comes from the twig, with its house behind it', () => {
  const end = ground.ways.find((way) => way.id === 'roof-twig')!.points.at(-1)!;
  const x = court.at.x - end.x, z = court.at.z - end.z, long = Math.hypot(x, z);
  // How far to the right of straight ahead.
  const right = (p: { x: number; z: number }) => ((p.x - court.at.x) * -z + (p.z - court.at.z) * x) / long;
  const [a, b, c] = ['roof-left', 'roof-middle', 'roof-right'].map((id) => right(cushion(id).at)) as [number, number, number];
  assert.ok(a < -2 && Math.abs(b) < 1.5 && c > 2, `${a} ${b} ${c}`);
  assert.deepEqual(roofs.map((roof) => roof.id), ['roof-left', 'roof-middle', 'roof-right']);
  for (const { id, at, back } of roofs) {
    assert.deepEqual(at, cushion(id).at);
    assert.ok(flat(back, court.at) - flat(at, court.at) > 2, `the house of ${id} is not behind`);
  }
  assert.deepEqual(cookieBough.wishes.find((w) => w.id === 'chimneys'), { id: 'chimneys', from: 'neighbours', needs: roofs.map((roof) => roof.id), small: true });
  const neighbours = residents.find((r) => r.id === 'neighbours')!.at, back = roofs[1]!.back;
  assert.deepEqual(neighbours, { ...back, y: back.y + 1 });
});

test('nothing that hangs high is in the way of a bounce', () => {
  assert.equal(roofs.length, 3);
  for (const { id, at } of roofs) {
    for (const [i, it] of high.entries()) {
      const aside = Math.max(0, flat(it.at, at) - cushion(id).r), off = Math.max(0, at.y - it.at.y, it.at.y - at.y - 7);
      assert.ok(Math.hypot(aside, off) > 1 + it.r, `${i}${it.string === undefined ? '' : ` on string ${it.string}`} is in the way above ${id}`);
    }
  }
});

// The five little doors.
const { doors } = cookieBough, door = (n: number) => doors.find((d) => d.n === n)!;
const wayOf = (id: string) => ground.ways.find((way) => way.id === id)!;
// Where one stands `s` along a way and `part` of its half width to the left.
function standing(id: string, s: number, part: number) {
  const at = (more: number) => ahead(ground, { id, s: s + more } as Spot, 0), p = at(0), a = at(-0.3), b = at(0.3);
  const long = Math.hypot(b.x - a.x, b.z - a.z), off = part * (wayOf(id).half[0]! - 0.01); // each of these ways is as wide all along
  const q = { x: p.x + ((b.z - a.z) / long) * off, y: p.y + 0.4, z: p.z + ((a.x - b.x) / long) * off };
  return { ...q, y: spotAt(ground, q)!.y };
}
// Where one stands beside each door that is not high: on the half of the way towards it and on its middle. along: how far along the way the door is.
const BY_DOORS = ([[3, 'main-bough', 98, -1], [8, 'upper-bough', 320, -1], [17, 'hollow', 50, -1], [12, 'quiet-twig', lengthOf(wayOf('quiet-twig')), -1]] as const)
  .map(([n, id, along, side]) => {
    // 12 stands past the end of its twig: the last metre of the twig is before it, and its round end is beside it.
    const end = lengthOf(wayOf(id)), at = along - (wayOf(id).main ?? 0);
    const spots = [0, 0.5, 1].flatMap((part) => Array.from({ length: 13 }, (_, i) => 3 - i * 0.25)
      .map((before) => standing(id, n === 12 ? end - before / 3 : at - before, side * part)));
    if (n === 12) for (let far = 0.25; far < 1.7; far += 0.25) {
      const tip = wayOf(id).points.at(-1)!, back = ahead(ground, { id, s: end - 0.5 } as Spot, 0), long = Math.hypot(tip.x - back.x, tip.z - back.z);
      const p = { x: tip.x + ((tip.x - back.x) / long) * far, y: tip.y + 0.4, z: tip.z + ((tip.z - back.z) / long) * far };
      spots.push({ ...p, y: spotAt(ground, p)!.y });
    }
    return { n, spots };
  });

test('there are five little doors, and only number 21 hangs high', () => {
  assert.deepEqual(doors.map((d) => d.n).sort((a, b) => a - b), [3, 8, 12, 17, 21]);
  assert.deepEqual(doors.filter((d) => d.high).map((d) => d.n), [21]);
});

test('nobody can walk into the log a door stands in', () => {
  for (const { n, at } of doors) {
    for (let far = 0; far < 1.6; far += 0.1) {
      for (let turn = 0; turn < 6.3; turn += 0.05) {
        const p = { x: at.x + Math.sin(turn) * far, y: at.y + 2, z: at.z + Math.cos(turn) * far };
        const spot = spotsAt(ground, p).find((it) => Math.abs(it.y - at.y) <= 2);
        assert.equal(spot, undefined, `${far.toFixed(1)} from door ${n}, on ${spot?.id}`);
      }
    }
  }
});

test('whoever stands beside a door is at it', () => {
  for (const { n, spots } of BY_DOORS) {
    for (const p of spots) assert.equal(doorAt(doors, p)?.n, n, `not from ${Math.hypot(p.x - door(n).at.x, p.z - door(n).at.z).toFixed(2)} of door ${n}`);
  }
});

test('where the key opens a door it does nothing else', () => {
  const all = { ...fresh(), found: things.map((thing) => thing.id) };
  for (const { n, spots } of BY_DOORS) {
    for (const p of spots) {
      assert.equal(canGive(all, cookieBough, p), null, `door ${n}`);
      for (const players of [1, 2] as const) assert.deepEqual(uncover(fresh(), lying(things, players), p, 'shine'), [], `door ${n}`);
    }
  }
});

test('no door is crowded by anything', () => {
  const posts = cookieBough.posts.map((far) => beside(ground, far).p);
  const towers = [-1, 1].map((m) => beside(ground, gate.main, m * gate.tower).p);
  const kept = [
    ...[...residents.filter((r) => r.id !== 'neighbours'), ...things, ...lying(things, 2)].map(({ id, at }) => ({ id, at, far: 12 })),
    ...[...cookies, ...posts, ...towers, ...high.filter((it) => it.string === undefined).map((it) => it.at)].map((at) => ({ id: 'what stands or hangs', at, far: 5 })),
  ];
  for (const { n, at } of doors) {
    for (const it of kept) assert.ok(flat(at, it.at) >= it.far, `door ${n} is ${flat(at, it.at).toFixed(2)} from ${it.id}`);
  }
  for (const { id, back } of roofs) assert.ok(flat(door(21).at, back) >= 3, `door 21 is ${flat(door(21).at, back).toFixed(2)} from the back of ${id}`);
});

test('a bounce on the right roof towards door 21 touches it, and it need not be exact', () => {
  const { at } = door(21), from = cushion('roof-right').at;
  for (const off of [0, -35, 35]) {
    const star = bouncing(from, 1 / 50), turn = Math.atan2(at.x - star.p.x, at.z - star.p.z) + (off * Math.PI) / 180;
    let touched = false;
    for (let time = 0; time < 6 && !touched; time += 1 / 50) {
      stepStar(star, { x: Math.sin(turn), z: Math.cos(turn), jump: false }, ground, 1 / 50);
      touched = bumps(doors, star) === door(21);
    }
    assert.ok(touched, `not ${off} degrees off`);
  }
});

test('a bounce in the middle of a roof with no direction never touches a door', () => {
  for (const { id } of roofs) {
    const star = bouncing(cushion(id).at, 1 / 50);
    for (let time = 0; time < 10; time += 1 / 50) {
      stepStar(star, still, ground, 1 / 50);
      assert.equal(bumps(doors, star), null, `from ${id}`);
    }
  }
});

test('no jump or float from the ground touches door 21', () => {
  const { at } = door(21);
  const starts = [court.at];
  for (let turn = 0; turn < 6.28; turn += 0.25) {
    for (let far = 1; far <= court.r; far++) starts.push({ x: court.at.x + Math.cos(turn) * far, y: court.at.y, z: court.at.z + Math.sin(turn) * far });
  }
  for (const id of ['roof-twig', 'stair', 'upper-bough']) {
    for (let s = 0; s <= lengthOf(wayOf(id)); s++) {
      for (const part of [-1, 0, 1]) starts.push(standing(id, s, part));
    }
  }
  // Further off than this no float reaches. Nobody stands on a cushion: whoever comes onto one bounces.
  const onFoot = starts.filter((p) => flat(p, at) < 30).map((p) => ({ ...p, y: p.y + 0.4 }))
    .filter((p) => !roofs.some((roof) => roof.id === spotAt(ground, p)!.id));
  assert.ok(onFoot.length > 100, `${onFoot.length} places`);
  for (const start of onFoot) {
    for (const floating of [false, true]) {
      const star = newStar({ ...start, y: spotAt(ground, start)!.y });
      for (let time = 0; time < 8; time += 1 / 50) {
        const events = stepStar(star, towards(star, at, floating || time === 0), ground, 1 / 50);
        assert.equal(bumps(doors, star), null, `from ${start.x.toFixed(1)}, ${start.y.toFixed(1)}, ${start.z.toFixed(1)}`);
        if (events.includes('land') || events.includes('bounce')) break; // a bounce is how it is meant to be reached
      }
    }
  }
});
