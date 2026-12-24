import test from 'node:test';
import assert from 'node:assert/strict';
import { openGame } from './browser.mjs';

async function play(t) {
  const g = await openGame({ address: '?test' }); t.after(g.close);
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  assert.equal(await g.page.evaluate(() => typeof window.GAME.keys?.direction), 'function', 'GAME.keys is not there');
  return g.page;
}

const direction = (page) => page.evaluate(() => window.GAME.keys.direction());
const held = (page) => page.evaluate(() => [...window.GAME.keys.held]);

// A key as another layout sends it: the same place on the keyboard, another letter.
const send = (page, type, init) => page.evaluate(([type, init]) => {
  const event = new KeyboardEvent(type, { ...init, cancelable: true, bubbles: true });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
}, [type, init]);

test('keys are found by where they are, not by the letter on them', async (t) => {
  const page = await play(t);
  await send(page, 'keydown', { code: 'KeyW', key: 'z' });
  assert.deepEqual(await direction(page), { x: 0, y: 1 });
  await send(page, 'keyup', { code: 'KeyW', key: 'z' });
  assert.deepEqual(await direction(page), { x: 0, y: 0 });
});

test('two keys at once are no faster, and the arrows do the same', async (t) => {
  const page = await play(t);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('KeyD');
  const d = await direction(page);
  assert.ok(Math.abs(d.x - Math.SQRT1_2) < 1e-9 && Math.abs(d.y - Math.SQRT1_2) < 1e-9, JSON.stringify(d));
});

test('a press counts once, and a repeat does not count', async (t) => {
  const page = await play(t);
  const pressed = () => page.evaluate(() => window.GAME.keys.pressed('KeyE'));
  await send(page, 'keydown', { code: 'KeyE' });
  assert.deepEqual([await pressed(), await pressed()], [true, false]);
  await send(page, 'keydown', { code: 'KeyE', repeat: true });
  assert.equal(await pressed(), false);
});

test('arrows and Space do not scroll the page', async (t) => {
  const page = await play(t);
  for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) {
    assert.equal(await send(page, 'keydown', { code }), true, code);
  }
  assert.equal(await send(page, 'keydown', { code: 'F5' }), false);
});

test('held keys are let go when the window loses focus', async (t) => {
  const page = await play(t);
  await page.keyboard.down('KeyW');
  assert.deepEqual(await held(page), ['KeyW']);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await held(page), []);
  assert.deepEqual(await direction(page), { x: 0, y: 0 });
});

test('held keys are let go when the page is hidden', async (t) => {
  const page = await play(t);
  await page.keyboard.down('KeyW');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.deepEqual(await held(page), []);
});
