// What the star walks up to stays whole. Only what hides the star fades.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stepAside, type Free } from '../../src/draw/baking.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z });
function shown(r: number, eye: { x: number; y: number; z: number }, star: { x: number; y: number; z: number }): number {
  const house: Free = { group: new THREE.Group(), at: at(0, 0, 0), r, shown: { value: 1 } };
  stepAside([house], eye, star);
  return house.shown.value;
}

test('a house stays whole while the star stands at its door, and beside it', () => {
  assert.equal(shown(1.75, at(0, 3.5, -9), at(0, 1, -2)), 1);
  assert.equal(shown(1.75, at(3.2, 3.5, -7), at(3.2, 1, 0)), 1);
});
test('a cookie stays whole while the star stands right beside it', () => {
  assert.equal(shown(0.45, at(1.1, 3.5, -7), at(1.1, 1, 0)), 1);
});
test('what hides the star is seen through, but does not vanish', () => {
  for (const behind of [1.1, 1.5, 2, 4]) {
    const left = shown(0.45, at(0, 3.5, behind - 7), at(0, 1, behind));
    assert.ok(left > 0.2 && left < 0.6, `${left} at ${behind} m`);
  }
});
test('a house with the eye in it is left out', () => {
  assert.equal(shown(1.75, at(0, 3.5, 0.5), at(0, 1, 7)), 0);
});
