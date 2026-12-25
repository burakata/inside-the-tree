import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { goalOf, keyHelps } from '../../src/rules/goal.ts';
import { fresh, GLOW, grant, HAND } from '../../src/rules/wishes.ts';

const at = (x: number, y = 0, z = 0) => ({ x, y, z });
const points = [at(0), at(50), at(100)];
const place = {
  ground: { ways: [{ id: 'way', kind: 'bough' as const, points, half: [2, 2, 2], main: 0 }], pads: [] },
  mainLength: 100,
  things: [
    { id: 'left', at: at(10) },
    { id: 'high', at: at(20, 30) },
    { id: 'snowy', at: at(40), cover: 'snow' as const },
    { id: 'spare', at: at(0) },
    { id: 'bell', at: at(70) },
  ],
  residents: [{ id: 'child', at: at(60) }, { id: 'baker', at: at(80) }],
  wishes: [{ id: 'buttons', from: 'child', needs: ['left', 'high', 'snowy'] }, { id: 'ring', from: 'baker', needs: ['bell'] }],
};
const having = (found: string[], granted: string[] = []) => ({ ...fresh(), found, granted });

test('the nearest missing thing, from where the star stands', () => {
  assert.deepEqual(goalOf(fresh(), place, at(0)), { id: 'left', at: at(10) });
  assert.equal(goalOf(fresh(), place, at(38)).id, 'snowy');
});

test('height counts', () => {
  assert.equal(goalOf(fresh(), place, at(20)).id, 'left'); // the high one is straight above, but further
  assert.equal(goalOf(fresh(), place, at(20, 30)).id, 'high');
});

test('what has been found is passed over', () => {
  assert.equal(goalOf(having(['left']), place, at(10)).id, 'snowy');
});

test('a thing still under snow is a goal', () => {
  assert.equal(goalOf(fresh(), place, at(40)).id, 'snowy');
});

test('a thing that the wish does not need is not', () => {
  assert.equal(goalOf(fresh(), place, at(0)).id, 'left'); // the spare one lies underfoot
  assert.equal(goalOf(fresh(), place, at(70)).id, 'snowy'); // the bell is for later
});

test('with all found, the one who wished', () => {
  assert.deepEqual(goalOf(having(['left', 'high', 'snowy']), place, at(0)), { id: 'child', at: at(60) });
});

test('after the first wish, the second', () => {
  const found = ['left', 'high', 'snowy'];
  assert.equal(goalOf(having(found, ['buttons']), place, at(0)).id, 'bell');
  assert.equal(goalOf(having([...found, 'bell'], ['buttons']), place, at(0)).id, 'baker');
});

test('after the last wish, the end of the main way', () => {
  const p = having(['left', 'high', 'snowy', 'bell'], ['buttons', 'ring']);
  assert.deepEqual(goalOf(p, place, at(0)), { id: null, at: at(100) });
});

test('Cookie Bough leads to the buttons, the child and the far end', () => {
  const p = fresh(), visited: string[] = [];
  let from = cookieBough.start, goal = goalOf(p, cookieBough, from);
  while (goal.id !== null && visited.length < 10) {
    visited.push(goal.id);
    from = goal.at;
    const wish = cookieBough.wishes.find((w) => w.from === goal.id);
    if (wish) grant(p, wish);
    else p.found.push(goal.id);
    goal = goalOf(p, cookieBough, from);
  }
  assert.deepEqual(visited.slice(0, 3).sort(), ['button-dark', 'button-plain', 'button-snow']);
  assert.deepEqual(visited.slice(3), ['ginger']);
  assert.equal(goal.id, null);
  const end = cookieBough.ground.ways.find((way) => way.id === 'upper-bough')!.points.at(-1)!;
  assert.ok(Math.hypot(goal.at.x - end.x, goal.at.y - end.y, goal.at.z - end.z) < 0.01);
});

const hiding = { ...place, things: [...place.things, { id: 'hidden', at: at(90), cover: 'dark' as const }],
  wishes: [{ id: 'buttons', from: 'child', needs: ['snowy', 'hidden'] }] };

test('the key to press beside the one who wished, with all it needs', () => {
  assert.equal(keyHelps(having(['left', 'high', 'snowy']), place, at(60)), true);
  assert.equal(keyHelps(having(['left', 'high', 'snowy']), place, at(60 - HAND - 0.1)), false);
});

for (const [id, x] of [['snowy', 40], ['hidden', 90]] as const) {
  test(`the star can uncover what is ${id}, from near enough`, () => {
    assert.equal(keyHelps(fresh(), hiding, at(x - GLOW + 0.01)), true);
    assert.equal(keyHelps(fresh(), hiding, at(x - GLOW - 0.1)), false);
    assert.equal(keyHelps({ ...fresh(), open: [id] }, hiding, at(x)), false);
  });
}

test('no key for what lies in the open, nor when the star has to go somewhere', () => {
  assert.equal(keyHelps(fresh(), place, at(10)), false);
  assert.equal(keyHelps(having(['left', 'high', 'snowy']), place, at(0)), false);
  assert.equal(keyHelps(having(['left', 'high', 'snowy', 'bell'], ['buttons', 'ring']), place, at(100)), false);
});

const mouse = { id: 'mouse', from: 'baker', needs: [], small: true as const };

test('a small wish is passed over, first or last', () => {
  const found = ['left', 'high', 'snowy', 'bell'];
  for (const wishes of [[mouse, ...place.wishes], [...place.wishes, mouse]]) {
    const some = { ...place, wishes };
    assert.equal(goalOf(fresh(), some, at(0)).id, 'left');
    assert.deepEqual(goalOf(having(found, ['buttons', 'ring']), some, at(0)), { id: null, at: at(100) });
    assert.equal(keyHelps(having(found, ['buttons', 'ring']), some, at(80)), false);
  }
});
