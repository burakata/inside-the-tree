// The view turns the keys into directions, so it decides whether a child who only holds "forward" gets anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, follow, inTheWorld, settle } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import type { Vec } from '../../src/rules/ground.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';

const { ground, start } = cookieBough, STEP = 1 / 60;
const FORWARD = { x: 0, y: 1 }, BACK = { x: 0, y: -1 };

// Holds one direction until the star is in `goal`, and gives the seconds it took.
function walkTo(goal: string, from: Vec, keys: { x: number; y: number }, limit: number) {
  const star = newStar(from), view = createView(), visited = new Set<string>(), pad = ground.pads.find(({ id }) => id === goal)!;
  settle(view, ground, star);
  for (let time = 0; time < limit; time += STEP) {
    stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
    follow(view, ground, star, STEP);
    visited.add(view.on?.id ?? '');
    if (Math.hypot(star.p.x - pad.at.x, star.p.y - pad.at.y, star.p.z - pad.at.z) < pad.r) return { time, visited, view, star };
  }
  return assert.fail(`${goal} not reached in ${limit} s; stopped at ${JSON.stringify(star.p)} on ${view.on?.id}`);
}

test('holding only forward leads from the landing to the clearing, by the main way', () => {
  const { time, visited } = walkTo('clearing', start, FORWARD, 90);
  assert.ok(time > 45 && time < 65, `${time} s`);
  for (const piece of ['main-bough', 'ledge', 'stair', 'upper-bough']) assert.ok(visited.has(piece), piece);
});

test('holding only back leads home again, and the view comes round behind the star', () => {
  const upper = ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-20)!;
  const { view, star } = walkTo('landing', upper, BACK, 100);
  const looking = { x: Math.sin(view.yaw), z: Math.cos(view.yaw) }, speed = Math.hypot(star.v.x, star.v.z);
  assert.ok((looking.x * star.v.x + looking.z * star.v.z) / speed > 0.7, 'the view still looks at the face of the star');
});

test('whoever turns round in the clearing walks straight out of it again', () => {
  const { view, star } = walkTo('clearing', ground.ways.find(({ id }) => id === 'upper-bough')!.points.at(-20)!, FORWARD, 20);
  const walk = (keys: { x: number; y: number }, seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) {
      stepStar(star, { ...inTheWorld(view, ground, star, keys), jump: false }, ground, STEP);
      follow(view, ground, star, STEP);
    }
  };
  walk(FORWARD, 2);
  assert.equal(view.on?.id, 'clearing');
  walk(BACK, 5);
  assert.equal(view.on?.id, 'upper-bough');
});
