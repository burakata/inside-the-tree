// The three chimneys. Their rules are tested in tests/rules/wishes.test.ts and tests/places/cookie-bough.test.ts. Here is what only
// shows in the game: that the keys lead from the twig onto a roof and from roof to roof, that two controllers do the same, and that
// the robin stays in the picture while the star bounces (A5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { openGame } from './browser.mjs';
import { controller, LOW } from './pads.mjs';

const { roofs, ground } = cookieBough, SLOW = { timeout: 120_000 }, [left, middle, right] = roofs;
// GitHub's machine needs a quarter of a second or more to draw a picture. The game takes every step, and only every tenth is drawn.
const EVERY = 0.05, DRAWN = 10;

// On the twig, on the way to the square. Then notes in every step how high the star is and how near to the edge the robin.
async function open(address) {
  const g = await openGame({ address, pads: true, every: EVERY, width: 320, height: 180 }), { page } = g;
  await page.waitForSelector('body[data-ready]', SLOW);
  const from = ground.ways.find((way) => way.id === 'roof-twig').points.at(-16);
  await page.evaluate(([from, yaw, DRAWN]) => {
    const { star, view, world } = window.GAME, draw = world.draw, seen = window.SEEN = { edge: 0, top: -99, low: 99 };
    let steps = 0;
    Object.assign(star.p, from);
    Object.assign(view, { on: null, back: false, yaw });
    world.draw = (camera) => {
      if (steps++ % DRAWN === 0) draw(camera);
      else camera.updateMatrixWorld(); // drawing does this
      const { x, y, z } = world.robin.root.children[0].position.clone().project(camera);
      Object.assign(seen, { edge: Math.max(seen.edge, z > 1 ? 9 : Math.max(Math.abs(x), Math.abs(y))), top: Math.max(seen.top, star.p.y), low: Math.min(seen.low, star.p.y) });
    };
  }, [from, Math.atan2(middle.at.x - from.x, middle.at.z - from.z), DRAWN]);
  const frames = (n) => page.evaluate((n) => window.FRAMES(n), n);
  return { ...g, frames, progress: () => page.evaluate(() => window.GAME.progress), clear: (id) => page.waitForFunction((id) => window.GAME.progress.open.includes(id), id, SLOW) };
}

test('forward and a jump lead onto the first roof, and left and right from there to the others', async (t) => {
  const { page, errors, close, frames, progress, clear } = await open('?test'); t.after(close);
  const { keyboard } = page;
  await keyboard.down('KeyW');
  for (let i = 0; i < 40 && !(await progress()).open.length; i++) {
    await keyboard.down('Space');
    await frames(3);
    await keyboard.up('Space');
    await frames(5);
  }
  await keyboard.up('KeyW');
  assert.deepEqual((await progress()).open, [middle.id], 'forward leads to the one in the middle');

  // It goes on bouncing by itself, and higher than anybody jumps.
  await frames(10);
  await page.evaluate(() => Object.assign(window.SEEN, { top: -99, low: 99 }));
  await frames(60);
  const { top, low } = await page.evaluate(() => window.SEEN);
  assert.ok(top > middle.at.y + 2.5 && low < middle.at.y + 0.6 && low > middle.at.y - 0.2, `it bounces between ${low.toFixed(1)} and ${top.toFixed(1)}`);

  await keyboard.down('KeyD');
  await clear(right.id);
  await keyboard.up('KeyD');
  assert.deepEqual((await progress()).granted, [], 'the wish waits for the last one');
  await keyboard.down('KeyA');
  await clear(left.id);
  await keyboard.up('KeyA');
  assert.deepEqual((await progress()).granted, ['chimneys']);
  assert.deepEqual(errors, []);
});

test('with two controllers the star clears all three, and the robin stays in the picture', async (t) => {
  const { page, errors, close, frames, progress, clear } = await open('?test&players=2'); t.after(close);
  const star = controller(page, 0), robin = controller(page, 1);
  await star.press(LOW);
  await robin.stick(1, 1); // as far away as it gets
  for (const roof of [right, left, middle]) {
    for (let i = 0; i < 6 && !(await progress()).open.includes(roof.id); i++) {
      await star.press(LOW);
      await star.walk(roof.at, 0.8, 60);
      await robin.stick(i % 2 ? 1 : -1, i % 3 - 1);
    }
    await clear(roof.id);
  }
  await frames(40);
  const { edge } = await page.evaluate(() => window.SEEN);
  assert.ok(edge < 0.98, `the robin has been at ${edge.toFixed(2)}`);
  assert.deepEqual((await progress()).granted, ['chimneys']);
  assert.deepEqual(errors, []);
});
