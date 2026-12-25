import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside } from '../../src/rules/ground.ts';
import { openGame } from './browser.mjs';

// Opening the game takes seconds, so all of these share one page. Each begins with the map closed and the star standing still.
let game, page;
before(async () => {
  game = await openGame({ address: '?test' });
  page = game.page;
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
});
beforeEach(async () => {
  if (await open()) await page.keyboard.press('KeyM');
  await page.waitForFunction(() => document.querySelector('.veil').hidden && !window.GAME.star.air && window.GAME.star.shine === 0, null, { timeout: 60_000 });
});
after(() => game?.close());

const open = () => page.locator('.card').isVisible();
const opens = () => page.locator('.card').waitFor({ state: 'visible', timeout: 30_000 });
const closes = () => page.locator('.card').waitFor({ state: 'hidden', timeout: 30_000 });
const star = () => page.evaluate(() => { const { p, v, air, shine } = window.GAME.star; return { p, v, air, shine }; });
const frames = (count) => page.evaluate((count) => new Promise((done) => {
  const next = () => (count-- ? requestAnimationFrame(next) : done());
  next();
}), count);
const inTheAir = () => page.waitForFunction(() => window.GAME.star.air, null, { timeout: 30_000 });

test('M opens the map and closes it, and the star waits in mid-air', async () => {
  await page.keyboard.press('Space', { delay: 100 });
  await inTheAir();
  await page.keyboard.press('KeyM');
  await opens();
  const before = await star();
  assert.ok(before.air, 'it had landed already');
  await frames(20);
  assert.deepEqual(await star(), before);
  await page.keyboard.press('KeyM');
  await closes();
  await page.waitForFunction(() => !window.GAME.star.air, null, { timeout: 30_000 });
});

test('Escape closes the map and never opens it', async () => {
  await page.keyboard.press('Escape');
  await frames(3);
  assert.equal(await open(), false);
  await page.keyboard.press('KeyM');
  await opens();
  await page.keyboard.press('Escape');
  await closes();
});

test('the button opens and closes it with the mouse, and is large enough for a finger', async () => {
  const button = page.getByRole('button', { name: 'Map' }), { width, height } = await button.boundingBox();
  assert.ok(width >= 44 && height >= 44, `${width} by ${height}`);
  await button.click();
  await opens();
  await button.click();
  await closes();
  await page.keyboard.press('Space', { delay: 100 }); // for the star again, not for the button
  await inTheAir();
  assert.equal(await open(), false);
});

for (const key of ['Enter', 'NumpadEnter', 'Space']) {
  test(`the button works with the keyboard alone, ${key}`, async () => {
    await page.keyboard.press('Tab');
    await page.keyboard.press(key);
    await opens();
    await page.keyboard.press(key);
    await closes();
    await frames(3);
    const { air, shine } = await star();
    assert.deepEqual({ air, shine }, { air: false, shine: 0 }); // the star has heard nothing of it
  });
}

for (const key of ['Enter', 'NumpadEnter']) {
  test(`a key that is held down presses the button only once, ${key}`, async () => {
    await page.keyboard.press('Tab');
    await page.keyboard.down(key);
    await opens();
    await page.keyboard.down(key); // the second one is sent as a repeat
    await frames(3);
    assert.equal(await open(), true, `${key} closed it again`);
    await page.keyboard.up(key);
    await page.keyboard.press('Escape');
    await closes();
  });
}

test('Space that is held to float does not press the button', async () => {
  await page.keyboard.down('Space'); // held to float, while the other hand clicks
  await page.getByRole('button', { name: 'Map' }).click();
  await opens();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await frames(3);
  assert.equal(await open(), true, 'letting go of Space closed it again');
});

test('the picture follows the size of the window while the map is open', async () => {
  await page.keyboard.press('KeyM');
  await opens();
  await page.setViewportSize({ width: 390, height: 700 });
  await page.waitForFunction(() => document.querySelector('.picture svg').getBoundingClientRect().width === window.innerWidth && Math.abs(window.GAME.view.camera.aspect - 390 / 700) < 0.01, null, { timeout: 30_000 });
  const drawn = await page.evaluate(() => { // one pixel of the game behind it, read in the same turn as it is drawn
    window.dispatchEvent(new Event('resize'));
    const copy = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    copy.drawImage(document.querySelector('body > canvas'), 0, 0);
    return copy.getImageData(100, 100, 1, 1).data[3];
  });
  await page.setViewportSize({ width: 640, height: 360 });
  assert.equal(drawn, 255, 'nothing behind the card');
});

test('keys held or pressed while the map is open do nothing afterwards', async () => {
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) > 3, null, { timeout: 30_000 });
  await page.keyboard.press('KeyM');
  await opens();
  for (const key of ['KeyE', 'Enter', 'Space']) await page.keyboard.press(key);
  await page.keyboard.press('KeyM');
  await closes();
  await page.waitForFunction(() => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) < 0.1, null, { timeout: 30_000 });
  const { air, shine } = await star();
  await page.keyboard.up('KeyW');
  assert.deepEqual({ air, shine }, { air: false, shine: 0 });
});

test('no words, neither in play nor on the map', async () => {
  const words = () => page.evaluate(() => [document.body.innerText.trim(), document.querySelectorAll('[title], svg text, svg title').length]);
  assert.deepEqual(await words(), ['', 0]);
  await page.keyboard.press('KeyM');
  await opens();
  assert.deepEqual(await words(), ['', 0]);
});

// Last, because the wish cannot be taken back.
test('while the view is with the child, the wish waits for the map and then goes on', async () => {
  await page.evaluate(([p, ids]) => {
    Object.assign(window.GAME.star.p, p);
    window.GAME.progress.found.push(...ids);
  }, [beside(cookieBough.ground, 120, 0).p, cookieBough.things.map((thing) => thing.id)]);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.watching(), null, { timeout: 30_000 });
  await page.keyboard.press('KeyM');
  await opens();
  const seen = () => page.evaluate(() => [window.GAME.front(), window.GAME.watching(), ...window.GAME.view.camera.position.toArray()]), before = await seen();
  await frames(20);
  assert.deepEqual(await seen(), before);
  await page.keyboard.press('KeyM');
  await closes();
  await page.waitForFunction((to) => !window.GAME.watching() && window.GAME.front() === to, cookieBough.oven.to, { timeout: 60_000 });
  assert.deepEqual(game.errors, []);
});
