import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside } from '../../src/rules/ground.ts';
import { openGame } from './browser.mjs';

const { ground, things, oven } = cookieBough;

// Everything found, on the way beside the gingerbread child.
async function besideTheChild(t) {
  const g = await openGame({ address: '?test' }); t.after(g.close);
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  await g.page.evaluate(([p, ids]) => {
    Object.assign(window.GAME.star.p, p);
    window.GAME.progress.found.push(...ids);
  }, [beside(ground, 26, 0).p, things.map((thing) => thing.id)]);
  await g.page.keyboard.press('KeyE');
  await g.page.waitForFunction(() => window.GAME.watching(), null, { timeout: 30_000 });
  return g;
}

test('the child gets its buttons, the lights run through the neighbourhood and the view comes back', async (t) => {
  const { page, errors } = await besideTheChild(t);
  assert.deepEqual(await page.evaluate(() => window.GAME.progress.granted), ['buttons']);
  await page.waitForFunction(() => !window.GAME.watching(), null, { timeout: 60_000 });
  assert.equal(await page.evaluate(() => window.GAME.front()), oven.to);
  await page.waitForFunction(() => window.GAME.view.camera.position.distanceTo(window.GAME.star.p) < 12, null, { timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector('canvas').style.opacity === '', null, { timeout: 30_000 });
  assert.deepEqual(errors, []);
});

test('whoever ends it while the child runs off does not see the child vanish', async (t) => {
  const g = await openGame({ address: '?test', every: 0.1 }); t.after(g.close); // seconds of the game from one picture to the next
  const { page, errors } = g;
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  await page.evaluate(([p, ids]) => {
    const { star, progress, world } = window.GAME, canvas = document.querySelector('canvas'), first = world.draw;
    Object.assign(star.p, p);
    progress.found.push(...ids);
    let last = window.HOME = world.child.clone();
    window.JUMPS = [];
    world.draw = (camera) => { // with every picture: whether the child is suddenly further on than it can run, and how bright the picture is
      const now = world.child.clone(), bright = canvas.style.opacity === '' ? 1 : Number(canvas.style.opacity);
      if (now.distanceTo(last) > 2 + 9 * window.EVERY) window.JUMPS.push(bright);
      last = now;
      first(camera);
    };
  }, [beside(ground, 26, 0).p, things.map((thing) => thing.id)]);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.world.child.distanceTo(window.HOME) > 1, null, { timeout: 60_000 }); // it has set off
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !window.GAME.watching(), null, { timeout: 60_000 });
  await page.waitForFunction(() => window.JUMPS.length > 0, null, { timeout: 60_000 });
  await page.evaluate(() => { window.EVERY = 0.4; }); // the rest goes by faster
  await page.waitForFunction((to) => window.GAME.front() === to, oven.to, { timeout: 60_000 });
  const jumps = await page.evaluate(() => window.JUMPS);
  assert.equal(jumps.length, 1);
  assert.ok(jumps[0] < 0.3, `the picture was ${jumps[0]} bright`);
  assert.deepEqual(errors, []);
});

test('whoever does not want to watch goes on with one press, and the lights still come', async (t) => {
  const { page, errors } = await besideTheChild(t);
  const began = Date.now();
  while (await page.evaluate(() => window.GAME.watching())) {
    assert.ok(Date.now() - began < 30_000, 'no way out');
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
  }
  assert.ok(await page.evaluate(() => window.GAME.front()) < oven.to, 'it only ended by itself');
  await page.waitForFunction((to) => window.GAME.front() === to, oven.to, { timeout: 60_000 });
  assert.deepEqual(errors, []);
});
