import test from 'node:test';
import assert from 'node:assert/strict';
import { createSway, ROW } from '../../src/draw/sway.ts';
import { vec } from '../../src/draw/shapes.ts';

const STEP = 1 / 60, from = vec(0, 1, 0);
// One twig, two metres long, that lies level along x at the height of the star's middle.
function twig(calm = false) {
  const sway = createSway({ matches: calm }), rod = sway.add(from, vec(1, 0, 0), vec(0, 1, 0), 2), tip = () => sway.at(rod, 1, vec());
  return { sway, rod, tip, rest: tip() };
}
const still = (sway: ReturnType<typeof createSway>, seconds: number) => { for (let t = 0; t < seconds; t += STEP) sway.show(null, STEP); };

test('a twig gives way in the same frame, away from the star, and its root stays where it is', () => {
  const { sway, rod, tip, rest } = twig();
  assert.equal(sway.bent(rod, 1), false);
  sway.show({ p: vec(1.6, 0, -0.5), v: vec(0, 0, 6) }, STEP);
  assert.ok(tip().z > rest.z + 0.1, `only ${tip().z - rest.z} aside`);
  assert.deepEqual(sway.at(rod, 0, vec()), from);
  assert.equal(sway.bent(rod, 1), true);
});

test('it swings back beyond its place, comes to rest exactly there and is asleep again', () => {
  const { sway, rod, tip, rest } = twig();
  sway.show({ p: vec(1.6, 0, -0.5), v: vec(0, 0, 6) }, STEP);
  let least = Infinity;
  for (let t = 0; t < 8; t += STEP) {
    sway.show(null, STEP);
    least = Math.min(least, tip().z - rest.z);
  }
  assert.ok(least < -0.05, `it only came back to ${least}`);
  assert.equal(sway.bent(rod, 1), false);
  assert.deepEqual(tip(), rest);
});

test('whoever wants less movement sees it bend and come back, and not swing', () => {
  const { sway, tip, rest } = twig(true);
  sway.show({ p: vec(1.6, 0, -0.5), v: vec(0, 0, 6) }, STEP);
  assert.ok(tip().z > rest.z + 0.1);
  let least = Infinity;
  for (let t = 0; t < 8; t += STEP) {
    sway.show(null, STEP);
    least = Math.min(least, tip().z - rest.z);
  }
  assert.ok(least > -0.05, `it swung to ${least} on the other side`);
  assert.deepEqual(tip(), rest);
});

test('what hangs on it bends it down for as long as it hangs there', () => {
  const { sway, rod, tip, rest } = twig();
  sway.hangs(rod, 0.5);
  still(sway, 8);
  assert.ok(Math.abs(rest.y - tip().y - 0.5) < 0.001, `${rest.y - tip().y} down`);
  assert.equal(sway.bent(rod, 1), true, 'its needles have to be drawn where it is');
  sway.hangs(rod, 0);
  still(sway, 8);
  assert.equal(sway.bent(rod, 1), false);
  assert.deepEqual(tip(), rest);
});

test('it never bends far, and holds still, however long a step is and however it is knocked about', () => {
  const { sway, rod, tip, rest } = twig();
  for (let i = 0; i < 200; i++) {
    sway.knock(rod, Math.sin(i) * 2, Math.cos(i) * 2, 1);
    sway.show({ p: vec(1.6 + Math.sin(i), 0, Math.cos(i * 1.7) * 0.6), v: vec(6, 0, -6) }, i % 3 ? 1 : 0.01);
    assert.ok(tip().distanceTo(rest) < 2, `${tip().distanceTo(rest)} m at ${i}`);
  }
  for (let i = 0; i < 200; i++) sway.show(null, 1);
  assert.deepEqual(tip(), rest);
});

test('the picture for the needles holds how far each tip is bent, and nothing for one far off', () => {
  const { sway, rod, tip, rest } = twig(), far = sway.add(vec(50, 1, 0), vec(1, 0, 0), vec(0, 1, 0), 2), { data, width } = sway.picture.image;
  sway.show({ p: vec(1.6, 0, -0.5), v: vec(0, 0, 6) }, STEP);
  assert.equal(width, ROW);
  assert.ok(Math.abs(data![rod * 4 + 2]! - (tip().z - rest.z)) < 1e-5);
  assert.deepEqual([...data!.slice(far * 4, far * 4 + 3)], [0, 0, 0]);
  assert.equal(sway.bent(far, 1), false);
});

test('it holds still while the star stands in it, wherever that is', () => {
  for (const calm of [false, true]) for (const x of [0.2, 0.5, 0.8, 1.2, 1.6, 2, 2.4]) for (const z of [0, 0.05, 0.3, -0.6]) {
    const { sway, tip } = twig(calm), star = { p: vec(x, 0, z), v: vec() }, before = vec();
    for (let t = 0; t < 5; t += STEP) sway.show(star, STEP);
    before.copy(tip());
    for (let t = 0; t < 1; t += STEP) {
      sway.show(star, STEP);
      assert.ok(tip().distanceTo(before) < 0.02, `with the star at ${x}, ${z} it jumps by ${tip().distanceTo(before)}`);
    }
  }
});

test('a twig that grows out of another goes down and up with it, and what hangs from the start does not swing', () => {
  const { sway, rod, tip, rest } = twig(), other = sway.add(vec(1, 1, 0), vec(0.7, 0, 0.7), vec(0, 1, 0), 1), root = () => sway.at(other, 0, vec());
  sway.grows(other, rod, 0.5);
  sway.hangs(rod, 0.4);
  assert.ok(Math.abs(rest.y - tip().y - 0.4) < 1e-6);
  assert.ok(Math.abs(root().y - 0.9) < 1e-6, `its root is at ${root().y}`);
  assert.ok(Math.abs(sway.picture.image.data![other * 4 + 3]! + 0.1) < 1e-6);
  assert.equal(sway.moves(rod) || sway.moves(other), false);
  sway.knock(rod, 0, 1, 0);
  assert.equal(sway.moves(other), true);
  sway.hangs(rod, 0);
  still(sway, 8);
  assert.equal(root().y, 1);
});
