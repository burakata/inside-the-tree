import test from 'node:test';
import assert from 'node:assert/strict';
import { openGame } from './browser.mjs';

test('the star walks, jumps and lights the first bulbs with real keys, without an error', async (t) => {
  const g = await openGame({ address: '?test' }); t.after(g.close);
  const { page } = g, star = () => page.evaluate(() => ({ ...window.GAME.star.p }));
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  const before = await star(), front = await page.evaluate(() => window.GAME.front());
  await page.keyboard.down('KeyW');
  await page.waitForFunction((x) => window.GAME.star.p.x < x - 6, before.x, { timeout: 60_000 });
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.GAME.star.air, null, { timeout: 30_000 });
  await page.keyboard.up('Space');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.star.shine > 0, null, { timeout: 30_000 });
  await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(() => window.GAME.front()) > front + 4, 'the lights have not followed the star');
  assert.deepEqual(g.errors, []);
});
