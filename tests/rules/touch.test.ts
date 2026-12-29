import test from 'node:test';
import assert from 'node:assert/strict';
import { middleOf, newLoad, newSwing, push, shake, stepLoads, stepSwings } from '../../src/rules/touch.ts';
import type { Bauble, Body, Branch, Swing } from '../../src/rules/touch.ts';
import { BODY } from '../../src/rules/ground.ts';
import { WALK } from '../../src/rules/star.ts';

const at = (x: number, y = 0, z = 0) => ({ x, y, z });
const body = (x: number, y = 0, z = 0, vx = 0, vy = 0, vz = 0): Body => ({ p: at(x, y, z), v: at(vx, vy, vz) });
const DT = 1 / 60;

// Its middle hangs 1 above the floor, at x = 0.
const ball: Bauble = { hook: at(0, 2.2), long: 1.2, r: 0.2 };
const REACH = BODY + ball.r;

// How far the middle of a bauble is from the upright axis of a body.
function gap(bauble: Bauble, swing: Swing, b: Body): number {
  const m = middleOf(bauble, swing), y = Math.min(Math.max(m.y, b.p.y + 0.2), b.p.y + 1.7);
  return Math.hypot(m.x - b.p.x, m.y - y, m.z - b.p.z);
}

// A star going along x at a steady speed for `time` seconds, and every ring it makes.
function pass(speed: number, from: number, time: number, bauble = ball, swing = newSwing(), dt = DT) {
  const rings: number[] = [];
  for (let t = 0; t < time; t += dt) {
    for (const hit of stepSwings([bauble], [swing], body(from + speed * t, 0, 0, speed), dt)) rings.push(hit.hard);
  }
  return rings;
}

const run = (swing: Swing, time: number, b: Body | null = null, dt = DT, bauble = ball) => {
  let rings = 0;
  for (let t = 0; t < time; t += dt) rings += stepSwings([bauble], [swing], b, dt).length;
  return rings;
};

test('a bauble rises as it swings out', () => {
  const swing = newSwing();
  assert.ok(Math.abs(middleOf(ball, swing).y - 1) < 1e-9);
  swing.x = 0.6;
  const m = middleOf(ball, swing);
  assert.equal(m.x, 0.6);
  assert.ok(Math.abs(m.y - (2.2 - Math.sqrt(1.44 - 0.36))) < 1e-9);
});

test('it rings once, harder at a run than at a creep', () => {
  const fast = pass(WALK, -2, 0.35), slow = pass(0.3, -0.8, 1);
  assert.equal(fast.length, 1);
  assert.equal(slow.length, 1);
  assert.ok(fast[0]! > 0.8 && fast[0]! <= 1, `fast ${fast[0]}`);
  assert.equal(slow[0], 0.12);
});

test('no ring when they close more slowly than 0.15', () => {
  assert.deepEqual(pass(0.1, -0.71, 1), []);
});

test('a jump from below counts', () => {
  const hit = stepSwings([ball], [newSwing()], body(0.1, -1.35, 0, 0, 6, 0), DT);
  assert.equal(hit.length, 1);
  assert.equal(hit[0]!.i, 0);
  assert.ok(hit[0]!.hard > 0.6, `hard ${hit[0]!.hard}`);
});

test('one step pushes it out of the way, at least as fast as the star comes', () => {
  const swing = newSwing(), b = body(-0.4, 0, 0, 3);
  stepSwings([ball], [swing], b, DT);
  assert.ok(gap(ball, swing, b) >= REACH - 1e-6, `gap ${gap(ball, swing, b)}`);
  assert.ok(swing.x > 0 && swing.vx >= 3, `x ${swing.x} vx ${swing.vx}`);
  assert.equal(swing.z, 0);
});

test('right over the axis it goes the way the star goes, or any way if that stands still', () => {
  for (const v of [-2, 0]) {
    const swing = newSwing(), b = body(0, 0, 0, 0, 0, v);
    stepSwings([ball], [swing], b, DT);
    assert.ok(gap(ball, swing, b) >= REACH - 1e-6);
    if (v) assert.ok(swing.z < 0 && swing.x === 0);
  }
});

test('when it cannot go far enough it goes as far as it can', () => {
  const short: Bauble = { hook: at(0, 1.3), long: 0.3, r: 0.2 }, swing = newSwing();
  stepSwings([short], [swing], body(-0.1), DT);
  assert.ok(Math.abs(Math.hypot(swing.x, swing.z) - 0.27) < 1e-9, `x ${swing.x}`);
});

test('a star standing in it for 30 s makes no sound, and it stays out of the star', () => {
  const swing = newSwing(), b = body(-0.3);
  assert.equal(run(swing, 30, b), 0);
  assert.ok(gap(ball, swing, b) >= REACH - 1e-6);
  assert.equal(run(swing, 30, b, 0.05), 0);
});

test('a star that runs in and stops hears it once or twice, then nothing', () => {
  const swing = newSwing();
  assert.equal(pass(WALK, -1.5, 0.15, ball, swing).length, 1);
  const stopped = body(-1.5 + WALK * 0.15);
  assert.ok(run(swing, 8, stopped) <= 2);
  assert.equal(run(swing, 30, stopped), 0);
});

test('it rings again only after they have been apart, and not within 0.25 s', () => {
  const swing = newSwing(), still = () => Object.assign(swing, { x: 0, z: 0, vx: 0, vz: 0 });
  const touch = (x: number) => stepSwings([ball], [swing], body(x, 0, 0, 2), DT).length;
  assert.equal(touch(-0.6), 1);
  still();
  assert.equal(touch(-0.75), 0); // 0.05 apart: still together
  run(swing, 0.3, body(-0.75));
  still();
  assert.equal(touch(-0.6), 0);
  run(swing, 0.02, body(-0.81));
  still();
  assert.equal(touch(-0.6), 1);
  run(swing, 0.02, body(-0.81));
  still();
  assert.equal(touch(-0.6), 0, 'sooner than 0.25 s');
});

test('a knock dies away in 4 to 5 seconds and ends exactly at rest', () => {
  for (const long of [0.4, 1.2, 2.5]) {
    const bauble = { ...ball, long }, swing = newSwing();
    push(swing, WALK, 2);
    run(swing, 2.5, null, DT, bauble);
    assert.ok(Math.hypot(swing.x, swing.z) + Math.hypot(swing.vx, swing.vz) > 0.01, `${long} stopped too soon`);
    run(swing, 3, null, DT, bauble);
    assert.deepEqual([swing.x, swing.z, swing.vx, swing.vz], [0, 0, 0, 0], `${long} still moves`);
  }
});

test('a long cord swings more slowly', () => {
  const turn = (long: number) => {
    const bauble = { ...ball, long }, swing = newSwing();
    swing.x = 0.1;
    let t = 0;
    for (; swing.x > 0; t += 0.01) stepSwings([bauble], [swing], null, 0.01);
    return t;
  };
  assert.ok(turn(2.4) > turn(0.6) * 1.6);
});

test('it never goes further than 0.9 of its cord, and stays finite at any dt', () => {
  for (const dt of [0.001, 0.05, 1]) {
    for (const long of [0.3, 1.2]) {
      const bauble = { ...ball, long }, swing = newSwing();
      for (let i = 0; i < 2000; i++) {
        if (i % 40 === 0) push(swing, 50, -30);
        stepSwings([bauble], [swing], i % 3 ? null : body(0.05, 1 - long, 0, WALK, 6), dt);
        const m = middleOf(bauble, swing);
        assert.ok([m.x, m.y, m.z, swing.vx, swing.vz].every(Number.isFinite));
        assert.ok(Math.hypot(swing.x, swing.z) <= 0.9 * long + 1e-9);
      }
    }
  }
});

test('a big dt counts as 0.05', () => {
  const a = newSwing(), b = newSwing();
  for (const s of [a, b]) s.vx = 1;
  stepSwings([ball], [a], null, 1);
  stepSwings([ball], [b], null, 0.05);
  assert.deepEqual(a, b);
});

test('a quick pass close by sways it without a ring, a slow or distant one does not', () => {
  const beside = (speed: number, z: number, dt = DT) => {
    const swing = newSwing();
    let moved = 0, rings = 0;
    for (let x = -2; x < 2; x += speed * dt) {
      rings += stepSwings([ball], [swing], body(x, 0, z, speed), dt).length;
      moved = Math.max(moved, Math.hypot(swing.x, swing.z));
    }
    assert.equal(rings, 0);
    return moved;
  };
  const sway = beside(WALK, REACH + 0.2);
  assert.ok(sway > 0.02 && sway < 0.3, `sway ${sway}`);
  const often = beside(WALK, REACH + 0.2, 0.001);
  assert.ok(Math.abs(often - sway) < 0.05, `at 1000 frames a second ${often}`);
  assert.equal(beside(2.4, REACH + 0.2), 0);
  assert.equal(beside(WALK, REACH + 0.65), 0);
});

test('with no body it goes on swinging and nothing is touched', () => {
  const swing = newSwing();
  swing.vx = 1;
  assert.equal(run(swing, 0.2), 0);
  assert.ok(swing.x > 0.05);
});

test('somebody else flying into it makes it ring, but not twice at once', () => {
  const swing = newSwing();
  assert.equal(push(swing, 0, WALK / 2), 0.5);
  assert.equal(swing.vz, WALK / 2);
  assert.equal(push(swing, 0, WALK), 0);
  run(swing, 0.3);
  assert.equal(push(swing, 9, 9), 1);
});

// A branch lying along z, 1 above the floor at x = 0.
const snowy: Branch = { from: at(0, 1, -1), to: at(0, 1, 1), snow: true };
const bare: Branch = { from: snowy.from, to: snowy.to };
const AT = BODY + 0.25;

function loads(branch: Branch) {
  const load = newLoad(branch);
  const step = (b: Body | null, landed = false, dt = DT) => stepLoads([branch], [load], b, landed, dt);
  const wait = (time: number, b: Body | null = null) => {
    const out = [];
    for (let t = 0; t < time; t += DT) out.push(...step(b));
    return out;
  };
  return { load, step, wait };
}

test('snow lies only on a branch that carries it', () => {
  assert.equal(newLoad(snowy).snow, 1);
  const { load, step, wait } = loads(bare);
  assert.equal(load.snow, 0);
  assert.deepEqual(step(body(0.5, 0, 0, WALK)), [{ i: 0, hard: 1, fell: 0 }]);
  wait(30);
  assert.equal(load.snow, 0);
});

test('a run brings all the snow down, a creep half of it', () => {
  const fast = loads(snowy), slow = loads(snowy);
  assert.deepEqual(fast.step(body(0.7, 0, 0, WALK / 2)), [{ i: 0, hard: 0.5, fell: 1 }]);
  assert.equal(fast.load.snow, 0);
  assert.deepEqual(slow.step(body(0.7, 0, 0, 0.1)), [{ i: 0, hard: 0.2, fell: 0.5 }]);
  assert.equal(slow.load.snow, 0.5);
});

test('less than 0.05 counts as none', () => {
  const load = newLoad(snowy);
  load.snow = 0.04;
  assert.equal(shake(load, 1), 0);
  load.snow = 0.8;
  assert.equal(shake(load, 0.2), 0.5);
  load.snow = 0.52;
  assert.equal(shake(load, 0.2), 0.52);
  assert.equal(load.snow, 0);
});

test('a branch is touched along its whole length, by head and by feet, and not from further off', () => {
  const touched = (x: number, y = 0, z = 0) => loads(snowy).step(body(x, y, z)).length === 1;
  assert.ok(touched(AT - 0.01));
  assert.ok(!touched(AT + 0.01));
  assert.ok(touched(0, 0, 1 + AT - 0.01));
  assert.ok(!touched(0, 0, 1 + AT + 0.01));
  assert.ok(touched(0, 1 - 1.7 - AT + 0.01));
  assert.ok(!touched(0, 1 - 1.7 - AT - 0.01));
  assert.ok(touched(0, 1 - 0.2 + AT - 0.01));
  assert.ok(!touched(0, 1 - 0.2 + AT + 0.01));
  const slope = loads({ from: at(0, 0), to: at(4, 4) });
  assert.equal(slope.step(body(2.5, 0.4)).length, 1);
});

test('a steep branch is found where it passes the head or the feet', () => {
  assert.equal(loads({ from: at(0, 4), to: at(2, 0) }).step(body(0, 1)).length, 1);
  assert.equal(loads({ from: at(0, -3), to: at(2, 1) }).step(body(0, -1.6)).length, 1);
});

test('walking to and fro through a bare branch rustles it once each time', () => {
  const { step } = loads(bare);
  let count = 0;
  for (let n = 0; n < 4; n++) {
    for (let x = -2; x < 2; x += WALK * DT) count += step(body(n % 2 ? -x : x, 0, 0, WALK)).length;
  }
  assert.equal(count, 4);
  assert.equal(step(body(0, 0, 0)).length, 1);
  assert.equal(step(body(AT + 0.1)).length, 0);
  assert.equal(step(body(0)).length, 0, 'it had not left by 0.15');
  step(body(AT + 0.2));
  assert.equal(step(body(0)).length, 1);
});

test('landing beside it shakes it, but not too far off or on another floor', () => {
  const land = (x: number, y = 0) => loads(snowy).step(body(x, y), true);
  assert.deepEqual(land(2.4), [{ i: 0, hard: 0.5, fell: 1 }]);
  assert.ok(land(1.5)[0]!.hard > 0.5 && land(1.5)[0]!.hard < 1);
  assert.deepEqual(land(2.41), []);
  assert.equal(land(1, -1.49).length, 1);
  assert.deepEqual(land(1, -1.51), []);
  assert.equal(land(1, 3.49).length, 1);
  assert.deepEqual(land(1, 3.51), []);
  assert.deepEqual(loads(snowy).step(body(1.5)), [], 'only on landing');
});

test('landing shakes a branch the star is at already, and gives one a step', () => {
  const { step } = loads(bare);
  step(body(0.3));
  assert.deepEqual(step(body(0.3), true), [{ i: 0, hard: 1, fell: 0 }]);
  assert.deepEqual(loads(bare).step(body(0.3), true), [{ i: 0, hard: 1, fell: 0 }]);
});

test('the snow is back after about 21 s, evenly', () => {
  const { load, step, wait } = loads(snowy);
  step(body(0.5, 0, 0, WALK));
  wait(11.9);
  assert.equal(load.snow, 0);
  wait(4.6);
  assert.ok(Math.abs(load.snow - 0.5) < 0.02, `half ${load.snow}`);
  wait(4.6);
  assert.equal(load.snow, 1);
});

test('what is half back can be shaken off again, and waits anew', () => {
  const { load, step, wait } = loads(snowy);
  step(body(0.5, 0, 0, WALK));
  wait(16.5);
  const [hit] = step(body(0.5, 0, 0, WALK));
  assert.ok(Math.abs(hit!.fell - 0.5) < 0.02, `fell ${hit!.fell}`);
  wait(11.9);
  assert.equal(load.snow, 0);
});

test('snow does not come back while the star stands there', () => {
  const { load, wait } = loads(snowy);
  assert.equal(wait(40, body(0.5, 0, 0, WALK)).length, 1);
  assert.equal(load.snow, 0);
  wait(1);
  assert.ok(load.snow > 0);
});

test('with no body nothing is shaken, even on landing', () => {
  assert.deepEqual(loads(snowy).step(null, true), []);
});

test('somebody else shaking it starts the wait anew', () => {
  const { load, wait } = loads(snowy);
  assert.equal(shake(load, 1), 1);
  wait(11);
  assert.equal(shake(load, 1), 0);
  wait(11);
  assert.equal(load.snow, 0);
});

test('the snow stays finite at any dt, and a big one counts as 0.05', () => {
  for (const dt of [0.001, 1]) {
    const { load, step } = loads(snowy);
    shake(load, 1);
    for (let i = 0; i < 100; i++) step(null, false, dt);
    assert.ok(Math.abs(load.rest - 100 * Math.min(dt, 0.05)) < 1e-9);
    assert.equal(load.snow, 0);
  }
});

test('many at once: each is told by its number', () => {
  const far: Branch = { from: at(30, 1), to: at(31, 1), snow: true };
  const branches = [far, snowy], state = branches.map(newLoad);
  assert.deepEqual(stepLoads(branches, state, body(0.5), false, DT).map((hit) => hit.i), [1]);
  const balls = [{ ...ball, hook: at(30, 2.2) }, ball], swings = balls.map(newSwing);
  assert.deepEqual(stepSwings(balls, swings, body(-0.5, 0, 0, 2), DT).map((hit) => hit.i), [1]);
  assert.deepEqual([swings[0]!.x, swings[0]!.z, swings[0]!.near], [0, 0, false]);
});

test('the draught never turns a stronger swing round', () => {
  const swing = newSwing();
  swing.vx = -2;
  stepSwings([ball], [swing], body(0, 0, REACH + 0.2, WALK), DT);
  assert.ok(swing.vx < -1.5, `vx ${swing.vx}`);
});

test('whoever stands against a bauble and then jumps or runs into it hears it, and whoever only stands there does not', () => {
  for (const [hook, v] of [[3.4, at(0, 8.6)], [2.3, at(6.4)]] as const) { // above the head, and as high as the head
    const bauble: Bauble = { hook: at(0, hook), long: 0.8, r: 0.45 };
    const swings = [newSwing()], body: Body = { p: { x: -0.15, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    let rung = 0;
    for (let time = 0; time < 2; time += 1 / 60) rung += stepSwings([bauble], swings, body, 1 / 60).length;
    assert.equal(swings[0]!.near, true, 'they do not touch');
    rung = 0; // the first touch may ring
    for (let time = 0; time < 2; time += 1 / 60) rung += stepSwings([bauble], swings, body, 1 / 60).length;
    assert.equal(rung, 0, 'it rings by itself');
    body.v = v;
    for (let i = 0; i < 6; i++) {
      for (const k of ['x', 'y', 'z'] as const) body.p[k] += v[k] / 60;
      rung += stepSwings([bauble], swings, body, 1 / 60).length;
    }
    assert.equal(rung, 1, `${rung} rings at ${JSON.stringify(v)}`);
  }
});
