import test from 'node:test';
import assert from 'node:assert/strict';
import { spotAt, type Ground, type Vec } from '../../src/rules/ground.ts';
import { newStar, shine, stepStar, FLOAT, WALK, type Input, type Star, type StarEvent } from '../../src/rules/star.ts';

const at = (x: number, y: number, z: number): Vec => ({ x, y, z });
const field: Ground = { ways: [], pads: [{ id: 'field', at: at(0, 0, 0), r: 100 }] };
const lane: Ground = {
  ways: [{ id: 'lane', kind: 'ledge', points: [at(0, 0, 0), at(0, 0, 100)], half: [2, 2] }],
  pads: [],
};
const FRAME = 1 / 60;
const still: Input = { x: 0, z: 0, jump: false };
const jump: Input = { x: 0, z: 0, jump: true };
const forward: Input = { x: 0, z: 1, jump: false };

const stand = (g: Ground, p: Vec): Star => newStar({ ...p, y: spotAt(g, p)!.y });

function run(star: Star, input: Input, g: Ground, seconds: number, each?: (e: StarEvent[]) => void): StarEvent[] {
  const all: StarEvent[] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const events = stepStar(star, input, g, FRAME);
    all.push(...events);
    assert.ok(spotAt(g, star.p), `no ground under ${JSON.stringify(star.p)}`);
    each?.(events);
  }
  return all;
}

test('walks 6.4 in one second once up to speed', () => {
  const star = stand(field, at(0, 0, 0));
  run(star, forward, field, 1);
  const z = star.p.z;
  run(star, forward, field, 1);
  assert.ok(Math.abs(star.p.z - z - WALK) < 0.02, `${star.p.z - z}`);
  assert.ok(Math.abs(star.p.y - spotAt(field, star.p)!.y) < 1e-9);
});

test('turns the short way to look where it walks', () => {
  const star = stand(field, at(0, 0, 0));
  star.face = 3;
  stepStar(star, { x: -0.14, z: -1, jump: false }, field, 0.05);
  stepStar(star, { x: -0.14, z: -1, jump: false }, field, 0.05);
  assert.ok(Math.abs(star.face) > 3, `${star.face}`);
});

test('a jump rises between 1.6 and 1.9, and lands', () => {
  const star = stand(field, at(0, 0, 0));
  const from = star.p.y;
  let top = from;
  const events = run(star, jump, field, FRAME);
  events.push(...run(star, still, field, 2, () => (top = Math.max(top, star.p.y))));
  assert.ok(top - from > 1.6 && top - from < 1.9, `${top - from}`);
  assert.deepEqual(events, ['jump', 'land']);
  assert.equal(star.air, false);
});

test('holding jump never falls faster than the float, and does not jump again', () => {
  const star = stand(field, at(0, 0, 0));
  let fastest = 0;
  const events = run(star, jump, field, 4, () => (fastest = Math.min(fastest, star.v.y)));
  assert.ok(fastest >= -FLOAT - 1e-9 && fastest < -2, `${fastest}`);
  assert.deepEqual(events, ['jump', 'land']);
  run(star, still, field, FRAME);
  assert.deepEqual(run(star, jump, field, FRAME), ['jump']);
});

test('a fall of 10 arrives slower than 5', () => {
  const star = newStar(at(0, 10, 0));
  let speed = 0, fastest = 0;
  const events = run(star, still, field, 6, () => {
    if (star.air) speed = -star.v.y;
    fastest = Math.max(fastest, -star.v.y);
  });
  assert.deepEqual(events, ['land']);
  assert.ok(speed < 5 && speed > 3 && fastest > 7, `${speed} ${fastest}`);
});

test('a pad with bounce throws it up', () => {
  const g: Ground = { ways: [], pads: [{ id: 'drum', at: at(0, 0, 0), r: 5, bounce: 12 }] };
  const star = newStar(at(0, 3, 0));
  let top = 0, bounced = false;
  run(star, still, g, 2, (events) => {
    bounced ||= events.includes('bounce');
    if (bounced) top = Math.max(top, star.p.y);
  });
  assert.ok(bounced && top > 3, `${bounced} ${top}`);
});

test('a long pause moves it no further than one short step', () => {
  const go = (dt: number) => {
    const star = stand(field, at(0, 0, 0));
    star.v.z = WALK;
    shine(star);
    stepStar(star, forward, field, dt);
    return [star.p.z, star.p.y, star.shine];
  };
  assert.deepEqual(go(60), go(0.05));
});

test('walking into an edge at a slant carries on along it', () => {
  const star = stand(lane, at(0, 0, 5));
  const slant: Input = { x: Math.SQRT1_2, z: Math.SQRT1_2, jump: false };
  run(star, slant, lane, 1);
  const z = star.p.z;
  run(star, slant, lane, 1);
  assert.ok(Math.abs(star.p.x - 2) < 0.01, `${star.p.x}`);
  assert.ok(star.p.z - z > 4, `${star.p.z - z}`);
  assert.ok(Math.abs(star.v.x) < 0.01, `still pushing: ${star.v.x}`);
});

test('a jump over a way far below never rises out of reach of it', () => {
  const g: Ground = {
    ways: [
      { id: 'high', kind: 'ledge', points: [at(0, 11.5, 0), at(0, 11.5, 20)], half: [2, 2] },
      { id: 'low', kind: 'ledge', points: [at(3, 0, 0), at(3, 0, 20)], half: [2, 2] },
    ],
    pads: [],
  };
  const star = stand(g, at(1.9, 11.6, 5));
  run(star, { x: 1, z: 0, jump: true }, g, 8); // run() asks for ground after every step
  assert.ok(star.p.y < 1, `${star.p.y}`);
});

test('a step for every pi of stride', () => {
  const star = stand(field, at(0, 0, 0));
  const steps = run(star, forward, field, 3).filter((e) => e === 'step').length;
  assert.equal(steps, Math.floor(star.stride / Math.PI));
  assert.ok(steps >= 9, `${steps}`);
});

test('shines for three seconds', () => {
  const star = stand(field, at(0, 0, 0));
  shine(star);
  run(star, still, field, 2.9);
  assert.ok(star.shine > 0);
  run(star, still, field, 0.2);
  assert.equal(star.shine, 0);
});
