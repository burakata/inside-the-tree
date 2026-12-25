import test from 'node:test';
import assert from 'node:assert/strict';
import { choose, places, type Box } from '../../src/draw/notes.ts';
import { placesFor } from '../../src/draw/robin-keys.ts';
import { landing } from '../../src/draw/things.ts';
import { createView, follow, onPicture, resize, settle } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { newStar } from '../../src/rules/star.ts';
import { fresh, lying, type Thing } from '../../src/rules/wishes.ts';

const { ground } = cookieBough, things = lying(cookieBough.things, 2);
const round = (x: number, y: number, half: number): Box => ({ left: x - half, right: x + half, low: y - half, high: y + half });
// How much of `b` lies under `a`.
const hides = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.high, b.high) - Math.max(a.low, b.low)) / ((b.right - b.left) * (b.high - b.low));

// Where the middle of the button is above its place, and half its size: in the snow, on the cone, or in the open.
const button = ({ cover }: Thing) => (cover === 'snow' ? { up: 0.62, half: 0.41 } : { up: cover ? 2.4 : 1, half: 0.51 });

for (const [wide, high] of [[1920, 1080], [390, 844]] as const) {
  test(`the robin's key hides neither star, nor robin, nor button, wherever they are, ${wide} by ${high}`, () => {
    let looked = 0;
    for (const thing of things) for (const p of ground.ways.flatMap((way) => way.points)) {
      const far = Math.hypot(p.x - thing.at.x, p.y - thing.at.y, p.z - thing.at.z);
      if (far > 14 || looked++ % 3) continue;
      for (const back of [false, true]) {
        const star = newStar(p), view = createView(), { camera } = view, { up, half } = button(thing);
        resize(view, wide, high);
        settle(view, ground, star);
        if (back) {
          [view.yaw, view.back] = [view.yaw + Math.PI, true];
          for (let i = 0; i < 60; i++) follow(view, ground, star, 0.05);
        }
        const at = onPicture(camera, landing(thing, { ...fresh(), open: thing.cover === 'dark' ? [thing.id] : [] })), middle = onPicture(camera, { ...thing.at, y: thing.at.y + up }), feet = onPicture(camera, p), hat = onPicture(camera, { ...p, y: p.y + 2.3 });
        if (at.deep < 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) continue;
        const { aspect } = camera, metre = 1 / (middle.deep * Math.tan((camera.fov * Math.PI) / 360)), arm = (hat.y - feet.y) * 0.24;
        const body = { left: feet.x * aspect - arm, right: feet.x * aspect + arm, low: feet.y, high: hat.y }, lies = round(middle.x * aspect, middle.y, half * metre);
        for (let turn = 0; turn < 8; turn++) for (const off of [0, 0.12, 0.24]) {
          const robin = { x: Math.max(-0.85, Math.min(0.85, at.x + off * Math.cos(turn))), y: Math.max(-0.6, Math.min(0.8, at.y + off * Math.sin(turn))) };
          const size = placesFor(camera, robin, p, at), it = choose(size.all, ''), paper = { left: it.x - size.wide / 2, right: it.x + size.wide / 2, low: it.low, high: it.low + size.tall };
          const where = `${thing.id}, star ${far.toFixed(1)} m away, back ${back}, robin ${robin.x.toFixed(2)}, ${robin.y.toFixed(2)}`;
          assert.ok(Math.max(Math.abs(paper.left), Math.abs(paper.right)) <= aspect && Math.max(Math.abs(paper.low), Math.abs(paper.high)) <= 1, `outside: ${where}`);
          for (const [name, box] of [['the star', body], ['the robin', round(robin.x * aspect, robin.y, 0.1)], ['the button', lies]] as const) assert.ok(hides(paper, box) < 0.02, `${Math.round(hides(paper, box) * 100)}% of ${name}: ${where}`);
        }
      }
    }
    assert.ok(looked > 30);
  });
}

const paper = { wide: 0.5, tall: 0.3 }, edge = { x: 1.7, y: 0.96 };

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
