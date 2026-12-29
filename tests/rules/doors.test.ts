import test from 'node:test';
import assert from 'node:assert/strict';
import type { Door } from '../../src/places/place.ts';
import { bumps, doorAt, openDoor, REACH } from '../../src/rules/doors.ts';
import { fresh } from '../../src/rules/wishes.ts';

const at = (x: number, y = 0, z = 0) => ({ x, y, z });
// Looking towards +z.
const door = (n: number, x = 0, high?: true): Door => ({ n, at: at(x), faces: 0, ...(high && { high }) });

test('a door opens once, and nothing else changes', () => {
  const p = fresh();
  assert.equal(openDoor(p, 8), true);
  assert.equal(openDoor(p, 8), false);
  assert.deepEqual(p, { ...fresh(), doors: [8] });
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
});

test('a door is opened from in front, from near and from its own floor', () => {
  const one = door(3), found = (x: number, y: number, z: number) => doorAt([one], at(x, y, z));
  assert.equal(found(0, 0, REACH - 0.01), one);
  assert.equal(found(3, 2, 3), one, 'reach is as seen from above');
  assert.equal(found(0, -2, 1), one);
  assert.equal(found(0, 0, REACH + 0.01), null);
  assert.equal(found(0, 2.01, 1), null);
  assert.equal(found(0, -2.01, 1), null);
  assert.equal(found(0, 0, -1), null, 'from behind');
  assert.equal(found(2, 0, 0.19), null, 'from beside');
  assert.equal(found(2, 0, 0.21), one);
});

test('which way a door faces is as the face of the star', () => {
  const one: Door = { n: 3, at: at(0), faces: Math.PI / 2 };
  assert.equal(doorAt([one], at(2)), one);
  assert.equal(doorAt([one], at(-2)), null);
});

test('a high door is never at hand, the nearer of two is, and an open one still is', () => {
  assert.equal(doorAt([door(21, 0, true)], at(0, 0, 1)), null);
  const far = door(3, -2), near = door(8, 1), p = fresh();
  assert.equal(doorAt([far, near], at(0, 0, 1)), near);
  assert.equal(doorAt([near, far], at(0, 0, 1)), near);
  openDoor(p, 8);
  assert.equal(doorAt([far, near], at(0, 0, 1)), near);
});

test('only a star in the air that touches a high door bumps it', () => {
  const high = door(21, 0, true), low = door(3);
  const touch = (x: number, y: number, air = true, doors = [high]) => bumps(doors, { p: at(x, y), air });
  // The door's middle is 1 above its foot, the star's 0.9 above its feet.
  assert.equal(touch(2.89, 0.1), high);
  assert.equal(touch(0, 2.99), high);
  assert.equal(touch(0, -2.79), high);
  assert.equal(touch(2.91, 0.1), null);
  assert.equal(touch(0, 3.01), null);
  assert.equal(touch(0, -2.81), null);
  assert.equal(touch(1, 0.1, false), null, 'on foot');
  assert.equal(touch(1, 0.1, true, [low]), null, 'a low one');
});
