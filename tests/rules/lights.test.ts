import test from 'node:test';
import assert from 'node:assert/strict';
import { AHEAD, passBulbs, sweep } from '../../src/rules/lights.ts';

const BULBS = [2, 6, 10, 14];
const walk = (places: number[]) => {
  let front = -1;
  return places.map((at) => {
    const passed = passBulbs(front, at, BULBS);
    front = passed.front;
    return passed.lit;
  });
};

test('a bulb comes on a little ahead of the star', () => assert.deepEqual(walk([6 - AHEAD - 0.1, 6 - AHEAD]), [[0], [1]]));
test('walking back turns nothing off and lights nothing again', () => {
  assert.equal(passBulbs(12, 0, BULBS).front, 12);
  assert.deepEqual(walk([6, 0, 6]), [[0, 1, 2], [], []]);
});
test('a long step gives every bulb once and in order', () => assert.deepEqual(walk([0, 30, 30]), [[0], [1, 2, 3], []]));

test('the sweep runs 45 metres a second up to its end and no further', () => {
  assert.equal(sweep(10, 100, 1), 55);
  assert.equal(sweep(90, 100, 1), 100);
  assert.equal(sweep(100, 100, 1), 100);
});
test('the sweep never goes back', () => assert.equal(sweep(120, 100, 1), 120));
