// A2: "Two minutes of random keys on every bough, edge and ride never leave the star outside the tree or stuck."
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { hold, spotAt, type Vec } from '../../src/rules/ground.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';

const { ground, start } = cookieBough;
const FRAME = 1 / 50;

// The same "random" keys every time, so that a failure can be looked at again.
function dice(seed: number): () => number {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function middleOf(id: string): Vec {
  const way = ground.ways.find((w) => w.id === id);
  const p = way ? way.points[way.points.length >> 1]! : ground.pads.find((q) => q.id === id)!.at;
  return { ...p };
}

const pieces = [...ground.ways, ...ground.pads].map((piece) => piece.id);

// Holds a direction for a while, then another, jumping now and then, as a small child would.
for (const [i, id] of pieces.entries()) {
  test(`two minutes of random keys, from ${id}`, () => {
    const roll = dice(i + 1), star = newStar(middleOf(id));
    let turn = 0, jump = false, moved = 0, last = { ...star.p };
    for (let time = 0, next = 0; time < 120; time += FRAME) {
      if (time >= next) {
        turn = roll() * Math.PI * 2;
        jump = roll() < 0.4;
        next = time + 0.2 + roll() * 2;
      }
      stepStar(star, { x: Math.sin(turn), z: Math.cos(turn), jump }, ground, FRAME);
      assert.ok(spotAt(ground, star.p), `outside the tree after ${time.toFixed(1)} s at ${JSON.stringify(star.p)}`);
      moved += Math.hypot(star.p.x - last.x, star.p.z - last.z);
      last = { ...star.p };
    }
    assert.ok(moved > 120, `hardly moved: ${moved.toFixed(0)}`);
  });
}

// On foot, without a single jump: if that works, nobody is ever stuck.
test('the start can be reached again on foot from every piece', () => {
  const SIZE = 0.75;
  const cell = (p: Vec) => `${Math.round(p.x / SIZE)},${Math.round(p.y / 3)},${Math.round(p.z / SIZE)}`;
  const reaches = (from: Vec): boolean => {
    const seen = new Set([cell(from)]), open = [from];
    while (open.length) {
      const p = open.pop()!;
      if (Math.hypot(p.x - start.x, p.y - start.y, p.z - start.z) < 2) return true;
      for (let k = 0; k < 8; k++) {
        const turn = (k * Math.PI) / 4;
        const to = hold(ground, p, { x: p.x + Math.sin(turn) * SIZE, y: p.y, z: p.z + Math.cos(turn) * SIZE }, false);
        const spot = spotAt(ground, to)!, next = { ...to, y: spot.y };
        if (seen.has(cell(next))) continue;
        seen.add(cell(next));
        open.push(next);
      }
    }
    return false;
  };
  for (const id of pieces) assert.ok(reaches(middleOf(id)), `cannot walk back from ${id}`);
});
