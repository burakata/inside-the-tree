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
  }, [beside(ground, 120, 0).p, things.map((thing) => thing.id)]);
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
