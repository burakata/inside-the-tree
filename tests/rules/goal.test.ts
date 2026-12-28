import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { createGoal, keyHelps } from '../../src/rules/goal.ts';
import { ahead, beside, lengthOf, spotAt, type Spot, type Vec } from '../../src/rules/ground.ts';
import { paths } from '../../src/rules/path.ts';
import { fresh, GLOW, grant, HAND, lying, within, type Progress, type Thing } from '../../src/rules/wishes.ts';

const at = (x: number, y = 0, z = 0) => ({ x, y, z });
const points = Array.from({ length: 101 }, (_, x) => at(x)); // one every metre, as real ways have
const place = {
  ground: { ways: [{ id: 'way', kind: 'bough' as const, points, half: points.map(() => 2), main: 0 }], pads: [] },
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
// The goal as it is given the first time it is asked for.
const goalOf = (p: Progress, of: Parameters<typeof createGoal>[0], from: Vec) => createGoal(of, paths(of.ground))(p, from);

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

test('where the key uncovers something, that is the goal, although the one before is not twice as far', () => {
  const close = { ...hiding, things: [{ id: 'left', at: at(40) }, { id: 'hidden', at: at(47), cover: 'dark' as const }], wishes: [{ id: 'buttons', from: 'child', needs: ['left', 'hidden'] }] };
  const goal = createGoal(close, paths(close.ground));
  assert.equal(goal(fresh(), at(30)).id, 'left');
  assert.equal(goal(fresh(), at(43)).id, 'hidden');
  assert.equal(goal(fresh(), at(43 - 2)).id, 'left'); // out of the star's light, and much nearer to the first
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

const { ground, mainLength } = cookieBough, wayTo = paths(ground);
const there = (players: 1 | 2) => ({ ...cookieBough, things: lying(cookieBough.things, players) });
const onSnow = (p: Vec): Vec => ({ ...p, y: spotAt(ground, p)!.y });
const onMain = (s: number) => onSnow(beside(ground, s, 0).p);
const walk = (from: Vec, to: Vec) => wayTo(from, to).reduce((sum, p, i, way) =>
  (i ? sum + Math.hypot(p.x - way[i - 1]!.x, p.y - way[i - 1]!.y, p.z - way[i - 1]!.z) : 0), 0);
// What should be given where nothing is kept: one that the star's light reaches, else the nearest on foot.
const nearestOnFoot = (things: Thing[], from: Vec) =>
  (things.find((t) => within(from, t.at, GLOW)) ?? [...things].sort((a, b) => walk(from, a.at) - walk(from, b.at))[0]!).id;

for (const players of [1, 2] as const) {
  const place = there(players), { things } = place;

  test(`asked for the first time, the goal is the nearest on foot, ${players} playing`, () => {
    for (const way of ground.ways) {
      for (let s = 0; s <= lengthOf(way); s += 6) {
        const from = onSnow(ahead(ground, { id: way.id, s } as Spot, 0));
        assert.equal(createGoal(place, wayTo)(fresh(), from).id, nearestOnFoot(things, from), `${way.id}, ${s} along`);
      }
    }
  });

  test(`the goal stays until another is less than half as far on foot, ${players} playing`, () => {
    for (const kept of things) for (let s = 0; s <= mainLength; s += 12) {
      const goal = createGoal(place, wayTo), from = onMain(s), others = things.filter((t) => t !== kept);
      goal(having(others.map((t) => t.id)), from); // the only one left just then
      const [near] = others.sort((a, b) => walk(from, a.at) - walk(from, b.at)), half = walk(from, near!.at) < walk(from, kept.at) / 2;
      assert.equal(goal(fresh(), from).id, half ? near!.id : kept.id, `${kept.id} before, ${s} along`);
    }
  });

  test(`on the main way it changes twice at most on the way up, and not again each time where somebody walks to and fro, ${players} playing`, () => {
    const goal = createGoal(place, wayTo), changes: number[] = [];
    let last = goal(fresh(), onMain(0)).id;
    const goes = (s: number) => {
      const { id } = goal(fresh(), onMain(s));
      if (id !== last) changes.push(s);
      last = id;
    };
    for (let s = 1; s <= mainLength; s++) goes(s);
    assert.ok(changes.length > 0 && changes.length <= 2, changes.join());
    for (const at of [...changes]) {
      const again = createGoal(place, wayTo), ids: (string | null)[] = [];
      for (let s = 0; s <= at; s++) again(fresh(), onMain(s));
      for (let times = 0; times < 4; times++) for (const s of [at - 10, at - 5, at + 5, at + 10, at + 5, at - 5]) ids.push(again(fresh(), onMain(Math.min(s, mainLength))).id);
      assert.equal(new Set(ids).size, 1, `at ${at}: ${ids.join()}`);
    }
  });

  test(`when it is taken, the nearest on foot from there is next, ${players} playing`, () => {
    for (let s = 0; s <= mainLength; s += 30) {
      const goal = createGoal(place, wayTo), p = fresh(), { id, at: taken } = goal(p, onMain(s));
      p.found.push(id!);
      const next = goal(p, taken).id;
      assert.equal(next, nearestOnFoot(things.filter((t) => t.id !== id), taken), `first asked ${s} along`);
    }
  });

  test(`a star at the pine cone gets it as the goal, whatever it was before, ${players} playing`, () => {
    const goal = createGoal(place, wayTo), cone = things.find(({ id }) => id === 'button-dark')!.at;
    assert.notEqual(goal(fresh(), onMain(0)).id, 'button-dark');
    const beside = onSnow({ x: cone.x, y: cone.y, z: cone.z + 3 });
    assert.equal(goal(fresh(), beside).id, 'button-dark');
    assert.equal(keyHelps(fresh(), place, beside), true);
  });
}

test('28 metres before the plain button nobody is sent back for another', () => {
  const goal = createGoal(cookieBough, wayTo);
  for (let s = 0; s < 260; s += 20) goal(fresh(), onMain(s));
  assert.equal(goal(fresh(), onMain(260)).id, 'button-plain');
});

test('no search runs when there is nothing to choose', () => {
  let searches = 0;
  const p = having(cookieBough.things.slice(1).map((t) => t.id));
  createGoal(cookieBough, (from, to) => (searches++, wayTo(from, to)))(p, onMain(0));
  assert.equal(searches, 0);
});
