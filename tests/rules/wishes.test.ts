import test from 'node:test';
import assert from 'node:assert/strict';
import { canGive, fresh, GLOW, grant, HAND, lying, NEAR, points, take, TOUCH, uncover, type Thing } from '../../src/rules/wishes.ts';

const at = (x: number, y = 0) => ({ x, y, z: 0 });
const things: Thing[] = [{ id: 'plain', at: at(0) }, { id: 'snowy', at: at(20), cover: 'snow' }, { id: 'hidden', at: at(40), cover: 'dark' }];
const place = { residents: [{ id: 'child', at: at(60) }], wishes: [{ id: 'buttons', from: 'child', needs: ['plain', 'snowy', 'hidden'] }] };
const having = (...found: string[]) => ({ ...fresh(), found });

test('what lies in the open is picked up by touching it, once', () => {
  const p = fresh();
  assert.deepEqual(take(p, things, at(TOUCH + 0.1)), []);
  assert.deepEqual(take(p, things, at(0, TOUCH + 0.1)), []); // far below or above is not touching
  assert.deepEqual(take(p, things, at(TOUCH)), ['plain']);
  assert.deepEqual(take(p, things, at(0)), []);
  assert.deepEqual(p.found, ['plain']);
});

test('walking over the snow without a jump finds nothing', () => {
  const p = fresh();
  assert.deepEqual(take(p, things, at(20)), []);
});

for (const by of ['jump', 'robin'] as const) {
  test(`the snow comes off with the ${by}, near enough, and only the snow`, () => {
    const p = fresh();
    assert.deepEqual(uncover(p, things, at(20 + NEAR + 0.1), by), []);
    assert.deepEqual(uncover(p, things, at(40), by), []); // the dark one does not mind
    assert.deepEqual(uncover(p, things, at(20 + NEAR), by), ['snowy']);
    assert.deepEqual(uncover(p, things, at(20), by), []);
    assert.deepEqual(take(p, things, at(20)), ['snowy']);
  });
}

test('the light of the star melts the snow too, from as far as it lights the dark', () => {
  const p = fresh();
  assert.deepEqual(uncover(p, things, at(20 - GLOW - 0.1), 'shine'), []);
  assert.deepEqual(uncover(p, things, at(20 - GLOW), 'shine'), ['snowy']);
  assert.deepEqual(take(p, things, at(20)), ['snowy']);
});

test('the dark one is not found before the star shines near it', () => {
  const p = fresh();
  assert.deepEqual(take(p, things, at(40)), []);
  assert.deepEqual(uncover(p, things, at(40 + GLOW + 0.1), 'shine'), []);
  assert.deepEqual(uncover(p, things, at(40 + GLOW), 'shine'), ['hidden']);
  assert.deepEqual(take(p, things, at(40)), ['hidden']);
});

test('nothing can be given with two buttons, or from too far', () => {
  assert.equal(canGive(having('plain', 'snowy'), place, at(60)), null);
  assert.equal(canGive(having('plain', 'snowy', 'hidden'), place, at(60 + HAND + 0.1)), null);
  assert.equal(canGive(having('hidden', 'plain', 'snowy'), place, at(60 + HAND))?.id, 'buttons');
});

test('a wish comes true only once', () => {
  const p = having('plain', 'snowy', 'hidden'), wish = canGive(p, place, at(60))!;
  grant(p, wish);
  grant(p, wish);
  assert.deepEqual(p.granted, ['buttons']);
  assert.equal(canGive(p, place, at(60)), null);
});

test('with two players a thing that has a high place lies there, and the list given stays as it was', () => {
  const some: Thing[] = [{ id: 'plain', at: at(0), high: at(0, 8) }, things[1]!];
  const before = structuredClone(some);
  assert.deepEqual(lying(some, 1), before);
  const two = lying(some, 2);
  assert.deepEqual(two.map((t) => t.at), [at(0, 8), at(20)]);
  assert.deepEqual(two.map((t) => t.id), ['plain', 'snowy']);
  assert.deepEqual(some, before);
});

test('what the robin has lit makes no difference to the things or the wishes', () => {
  assert.deepEqual(fresh().rung, []);
  for (const rung of [[], [0, 1, 2]]) {
    const p = { ...fresh(), rung: [...rung] };
    assert.deepEqual(uncover(p, things, at(20), 'jump'), ['snowy']);
    assert.deepEqual(take(p, things, at(20)), ['snowy']);
    assert.equal(canGive(p, place, at(60)), null);
    p.found.push('plain', 'hidden');
    assert.equal(canGive(p, place, at(60))?.id, 'buttons', `with ${rung.length} lit`);
    assert.deepEqual(p.rung, rung);
  }
});

test('a small wish is never given by the key', () => {
  const small = { id: 'mouse', from: 'child', needs: [], small: true as const };
  assert.equal(canGive(fresh(), { ...place, wishes: [small] }, at(60)), null);
  assert.equal(canGive(having('plain', 'snowy', 'hidden'), { ...place, wishes: [small, ...place.wishes] }, at(60))?.id, 'buttons');
});

test('the star glows a point for each wish come true that is not small', () => {
  const wishes = [...place.wishes, { id: 'mouse', from: 'mouse', needs: [], small: true as const }];
  assert.equal(points(fresh(), wishes), 0);
  assert.equal(points({ ...fresh(), granted: ['mouse'] }, wishes), 0);
  assert.equal(points({ ...fresh(), granted: ['mouse', 'buttons'] }, wishes), 1);
});

test('nothing on the garland has been lit at the start', () => {
  assert.deepEqual(fresh().garland, []);
});
