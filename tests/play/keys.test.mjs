import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { openGame } from './browser.mjs';

// Opening the game takes seconds, so all of these share one page and let go of every key in between.
let game, page;
before(async () => {
  game = await openGame({ address: '?test' });
  page = game.page;
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
});
beforeEach(() => page.evaluate(() => {
  delete document.hidden;
  window.dispatchEvent(new Event('blur'));
}));
after(() => game?.close());

const direction = (page) => page.evaluate(() => window.GAME.keys.direction());
const held = (page) => page.evaluate(() => [...window.GAME.keys.held]);

// A key as another layout sends it: the same place on the keyboard, another letter.
const send = (page, type, init) => page.evaluate(([type, init]) => {
  const event = new KeyboardEvent(type, { ...init, cancelable: true, bubbles: true });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
}, [type, init]);

test('keys are found by where they are, not by the letter on them', async () => {
  await send(page, 'keydown', { code: 'KeyW', key: 'z' });
  assert.deepEqual(await direction(page), { x: 0, y: 1 });
  await send(page, 'keyup', { code: 'KeyW', key: 'z' });
  assert.deepEqual(await direction(page), { x: 0, y: 0 });
});

test('two keys at once are no faster, and the arrows do the same', async () => {
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('KeyD');
  const d = await direction(page);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('KeyD');
  assert.ok(Math.abs(d.x - Math.SQRT1_2) < 1e-9 && Math.abs(d.y - Math.SQRT1_2) < 1e-9, JSON.stringify(d));
});

test('a press counts once, and a repeat does not count', async () => {
  const pressed = () => page.evaluate(() => window.GAME.keys.pressed('KeyQ')); // a key the game itself does not ask for
  await send(page, 'keydown', { code: 'KeyQ' });
  assert.deepEqual([await pressed(), await pressed()], [true, false]);
  await send(page, 'keydown', { code: 'KeyQ', repeat: true });
  assert.equal(await pressed(), false);
});

test('the Enter key beside the numbers does the same as the big one', async () => {
  await page.evaluate(() => { window.GAME.star.shine = 0; });
  await page.keyboard.press('NumpadEnter');
  await page.waitForFunction(() => window.GAME.star.shine > 0, null, { timeout: 30_000 });
  await page.keyboard.down('NumpadEnter');
  assert.deepEqual(await held(page), ['Enter']);
  await page.keyboard.up('NumpadEnter');
  assert.deepEqual(await held(page), []);
});

test('arrows and Space do not scroll the page', async () => {
  for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) {
    assert.equal(await send(page, 'keydown', { code }), true, code);
  }
  assert.equal(await send(page, 'keydown', { code: 'F5' }), false);
});

test('held keys are let go when the window loses focus', async () => {
  await page.keyboard.down('KeyW');
  assert.deepEqual(await held(page), ['KeyW']);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('KeyW');
  assert.deepEqual(await held(page), []);
  assert.deepEqual(await direction(page), { x: 0, y: 0 });
});

test('held keys are let go when the page is hidden', async () => {
  await page.keyboard.down('KeyW');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.keyboard.up('KeyW');
  assert.deepEqual(await held(page), []);
});
