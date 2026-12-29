// What the star walks up to stays whole. Only what hides the star fades.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { baked, biscuit, oven, pillow, stepAside, type Free } from '../../src/draw/baking.ts';
import { createLamps } from '../../src/draw/lamps.ts';
import { KINDS } from '../../src/draw/shade.ts';
import { join, paint } from '../../src/draw/shapes.ts';
import { createTown } from '../../src/draw/town.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';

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

const corners = (g: THREE.BufferGeometry, name: string) => { // of all triangles, one after the other
  const at = g.attributes[name]!, index = g.index?.array ?? Array.from({ length: at.count }, (_, i) => i);
  return Array.from(index, (i) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 500) / 500 + 0));
};

// A house is one shape, and each corner says what it is made of. That list got out of step once, when corners that are alike became one.
test('every corner of a house knows what it is made of', () => {
  const colours = KINDS.map((_, i) => new THREE.Color(i / 10, 0, 1)), make = () => Object.fromEntries(KINDS.map((kind, i) => [kind, [paint(i % 2 ? pillow(1, 1, 1, i, 0, 0) : biscuit(1, 1, 0.2).translate(i, 0, 0), '#fff')].map((g) => paint(g, colours[i]!))]));
  const { geometry: { attributes: { aKind, color, position } } } = baked([make(), make()], oven(), createLamps());
  assert.equal(aKind!.count, position!.count);
  for (let i = 0; i < position!.count; i++) assert.equal(Math.round(color!.getX(i) * 10), aKind!.getX(i), `corner ${i}`);
});

test('corners that are alike become one, and no triangle moves or turns', () => {
  const whole = paint(biscuit(1.3, 1.1, 0.2), '#c98545'), was = { position: corners(whole, 'position'), normal: corners(whole, 'normal') }, count = whole.attributes.position!.count;
  assert.equal(whole.index, null); // or there is nothing to join
  const joined = join([whole]);
  assert.ok(joined.attributes.position!.count < count * 0.7, `${joined.attributes.position!.count} of ${count} are left`);
  assert.deepEqual(corners(joined, 'position'), was.position);
  corners(joined, 'normal').forEach((n, i) => n.forEach((v, k) => assert.ok(Math.abs(v - was.normal[i]![k]!) < 0.005)));
});
test("the bakery's fire is drawn after the window it lies upon, and before the houses that fade in front of it", () => {
  const town = createTown(cookieBough, createLamps()).build(), order = { houses: [] as number[], fire: [] as number[], free: [] as number[] };
  town.traverse((thing) => {
    if (!(thing instanceof THREE.Mesh)) return;
    const { material } = thing as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    order[!material.depthWrite ? 'fire' : thing.renderOrder ? 'free' : 'houses'].push(thing.renderOrder);
  });
  assert.equal(order.fire.length, 1);
  assert.ok(order.houses.length > 1 && order.free.length > 1);
  assert.ok(Math.max(...order.houses) < order.fire[0]! && order.fire[0]! < Math.min(...order.free));
});
