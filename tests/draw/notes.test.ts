import test from 'node:test';
import assert from 'node:assert/strict';
import { choose, places, type Box } from '../../src/draw/notes.ts';

// As the picture is on a wide screen and on a narrow one: half its width, the paper, and half the width of the star.
const SCREENS = [{ name: 'wide', across: 16 / 9, paper: { wide: 0.5, tall: 0.3 }, star: 0.13 }, { name: 'narrow', across: 390 / 844, paper: { wide: 0.38, tall: 0.23 }, star: 0.1 }];
const round = (x: number, y: number, half: number): Box => ({ left: x - half, right: x + half, low: y - half, high: y + half });
const apart = (a: Box, b: Box) => a.right <= b.left + 1e-9 || b.right <= a.left + 1e-9 || a.high <= b.low + 1e-9 || b.high <= a.low + 1e-9;

for (const { name, across, paper, star } of SCREENS) {
  const edge = { x: across * 0.96, y: 0.96 }, body: Box = { left: -star, right: star, low: -0.6, high: -0.13 };
  const boxOf = ({ x, low }: { x: number; low: number }): Box => ({ left: x - paper.wide / 2, right: x + paper.wide / 2, low, high: low + paper.tall });

  test(`the note hides neither the star, nor the robin, nor what it can fetch, and stays in the picture, ${name}`, () => {
    for (let x = -0.85; x < 0.86; x += 0.1) for (let y = -0.6; y < 0.81; y += 0.1) for (let turn = 0; turn < 6; turn++) {
      const robin = { x: x * across, y }, thing = round((x + 0.2 * Math.cos(turn)) * across, y + 0.2 * Math.sin(turn), 0.13), keep = [round(robin.x, robin.y, 0.12), body, thing];
      const it = choose(places(robin, paper, edge, keep), ''), box = boxOf(it), where = `robin ${x.toFixed(1)}, ${y.toFixed(1)}, turn ${turn}`;
      assert.ok(Math.abs(it.x) + paper.wide / 2 <= edge.x + 1e-9 && box.low >= -edge.y - 1e-9 && box.high <= edge.y + 1e-9, `outside: ${where}`);
      keep.forEach((other, i) => assert.ok(apart(box, other), `over ${['the robin', 'the star', 'the thing'][i]}: ${where}`));
    }
  });
}

const [{ across, paper }] = SCREENS as [(typeof SCREENS)[0]], edge = { x: across * 0.96, y: 0.96 };

test('with nothing in the way it hangs right above the robin', () => {
  const it = choose(places({ x: 0.3, y: 0.1 }, paper, edge, [round(0.3, 0.1, 0.12)]), '');
  assert.deepEqual([it.x, it.below], [0.3, false]);
});

test('it stays on its side while that will do, and comes back when it is far off', () => {
  const at = (y: number, now: string) => choose(places({ x: 0.3, y }, paper, edge, [round(0.3, y, 0.12)]), now);
  const low = at(0.8, '');
  assert.equal(low.below, true);
  assert.equal(at(0.3, low.name).name, low.name);

  const body = { left: -0.1, right: 0.6, low: -0.1, high: 0.9 }, aside = choose(places({ x: 0.3, y: -0.3 }, paper, edge, [body, body]), '');
  assert.equal(choose(places({ x: 1.2, y: -0.3 }, paper, edge, [body, body]), aside.name).x, 1.2);
});
