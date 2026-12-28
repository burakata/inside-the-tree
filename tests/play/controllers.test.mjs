// Everything can be done with game controllers, without one key (step 3c). The controllers are made up.
import test, { after, before, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside } from '../../src/rules/ground.ts';
import { lying } from '../../src/rules/wishes.ts';
import { openGame } from './browser.mjs';
import { controller, LEFT, LOW, MENU, RIGHT, TOP } from './pads.mjs';

const { ground, oven } = cookieBough, SLOW = { timeout: 60_000 };
const EVERY = 0.2; // seconds of the game from one picture to the next, so that a test takes as many pictures on GitHub's machine as here

async function open(address) {
  const g = await openGame({ address, pads: true, every: EVERY, width: 320, height: 180 }); // small, because GitHub's machine draws about one picture a second
  await g.page.waitForSelector('body[data-ready]', SLOW);
  return g;
}
const progress = (page) => page.evaluate(() => window.GAME.progress);
const until = (page, what, arg = null) => page.waitForFunction(what, arg, SLOW);
const clock = (page, every) => page.evaluate((every) => { window.EVERY = every; }, every);
const frames = (page, n) => page.evaluate((n) => window.FRAMES(n), n);
// Holds a key until the game has looked. A tap of a tenth of a second can fall between two pictures on GitHub's machine.
async function tap(page, key) {
  await page.keyboard.down(key);
  await frames(page, 2); // the first may come before the game has looked
  await page.keyboard.up(key);
}

// Puts the star down somewhere, so that the test does not have to walk the whole way. `npm run play pads` does.
async function put(page, p) {
  await page.evaluate((p) => { Object.assign(window.GAME.star.p, p); }, p);
  await frames(page, 3);
}

// A place on one of the ways, at least and at most so many metres from a thing.
const near = (thing, way, least, most) => ground.ways.find((it) => it.id === way).points.find((p) => { const far = Math.hypot(p.x - thing.at.x, p.z - thing.at.z); return far > least && far < most; });

// The wish from its first button to the lights, with the star's controller and, for two players, the robin's.
async function playTheWish(page, star, robin = null) {
  const things = lying(cookieBough.things, robin ? 2 : 1), [snow, dark, plain] = ['button-snow', 'button-dark', 'button-plain'].map((id) => things.find((thing) => thing.id === id));

  await put(page, near(snow, 'snow-twig', 1.6, 3));
  await star.press(LOW); // a jump shakes the snow off
  await until(page, (id) => window.GAME.progress.open.includes(id), snow.id);
  assert.ok(await star.walk(snow.at), 'the star did not get to the button under the snow');
  await until(page, (id) => window.GAME.progress.found.includes(id), snow.id);

  await put(page, near(dark, 'hollow', 2.5, 4.5));
  await page.evaluate(() => { window.GAME.hint.quiet = 0; }); // so that it is not the hint that comes after 20 seconds
  await frames(page, 5 / EVERY);
  assert.ok(await page.evaluate(() => { const { visible, material } = window.GAME.world.robin.root.children[2]; return visible && material.uniforms.uShown.value >= 2; }), 'whoever waits is not shown the button');
  await star.press(LEFT); // its light shows what is in the cone
  await until(page, (id) => window.GAME.progress.open.includes(id), dark.id);
  assert.ok(await star.walk(dark.at, 1.3), 'the star did not get to the button in the dark');
  await until(page, (id) => window.GAME.progress.found.includes(id), dark.id);

  await put(page, beside(ground, robin ? 288 : 284, 0).p);
  if (robin) {
    assert.ok(await robin.fly(plain.at), 'the robin did not get near the high button');
    await robin.press(TOP); // any of the four fetches
  } else assert.ok(await star.walk(plain.at), 'the star did not get to the button on the way');
  await until(page, (id) => window.GAME.progress.found.includes(id), plain.id);

  await put(page, beside(ground, 26, 0).p);
  await star.press(RIGHT);
  await until(page, () => window.GAME.watching());
  assert.deepEqual((await progress(page)).granted, ['buttons']);
  // The robin's controller does not end the scene, neither at once nor when the star's could.
  if (robin) {
    await robin.press(LOW);
    await frames(page, 7);
    await robin.press(LOW, RIGHT, LEFT, TOP);
    assert.ok(await page.evaluate(() => window.GAME.watching()), 'the robin ended it');
  }
  const began = Date.now();
  while (await page.evaluate(() => window.GAME.watching())) {
    assert.ok(Date.now() - began < 60_000, 'no way out');
    await star.press(LOW);
  }
  assert.ok(await page.evaluate(() => window.GAME.front()) < oven.to, 'it only ended by itself');
  await until(page, (to) => window.GAME.front() === to, oven.to);
}

// One page for these three, because opening the game takes seconds. The first needs a game that has not seen a controller.
describe('one player with a controller', () => {
  let game, page, pad;
  before(async () => {
    game = await open('?test');
    page = game.page;
    pad = controller(page, 0);
  });
  after(() => game?.close());

  test('the screen stays on while a controller is used, is let go after minutes, and a refusal does no harm', async () => {
    await clock(page, 20); // seconds from one picture to the next
    await page.evaluate(() => {
      window.LOCK = { asked: 0, on: 0, refuses: true };
      const request = async () => {
        window.LOCK.asked++;
        if (window.LOCK.refuses) throw new DOMException('no', 'NotAllowedError');
        window.LOCK.on++;
        const lock = { released: false, release: async () => { lock.released = true; window.LOCK.on--; } };
        return lock;
      };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    });
    const lock = () => page.evaluate(() => ({ ...window.LOCK }));
    await frames(page, 5);
    assert.equal((await lock()).asked, 0, 'asked for without a controller');
    await pad.press(LOW);
    await until(page, () => window.LOCK.asked > 0);
    await page.evaluate(() => { window.LOCK.refuses = false; });
    await pad.press(LOW);
    await until(page, () => window.LOCK.on === 1);
    await frames(page, 5);
    assert.equal((await lock()).on, 1, 'let go too early, or asked for twice');
    await until(page, () => window.LOCK.on === 0); // nobody has touched it for minutes
    await pad.press(LOW);
    await until(page, () => window.LOCK.on === 1);
    await clock(page, EVERY);
  });

  test('the star\'s picture is of a round button for a controller, and of E for the keyboard', async () => {
    const shown = () => page.evaluate(() => window.GAME.world.robin.root.children[2].material.uniforms.uShown.value);
    await put(page, near(cookieBough.things.find((thing) => thing.cover === 'dark'), 'hollow', 2.5, 4.5)); // E helps there
    await page.evaluate(() => { window.GAME.hint.quiet = 19.9; }); // the robin has almost waited long enough to show it
    await until(page, () => window.GAME.world.robin.root.children[2].visible);
    await tap(page, 'KeyD');
    await frames(page, 3);
    assert.ok(await shown() < 2);
    await pad.look(0, 0.5);
    await frames(page, 3);
    await pad.look(0, 0);
    assert.ok(await shown() >= 2);
    await tap(page, 'KeyD');
    await frames(page, 3);
    assert.ok(await shown() < 2);
  });

  test('one player plays the wish to its end with a controller and without one key', async () => {
    await page.evaluate(() => { window.KEYS = 0; });
    await playTheWish(page, pad);
    assert.equal(await page.evaluate(() => window.KEYS), 0);
  });

  test('nothing went wrong meanwhile', () => assert.deepEqual(game.errors, []));
});

// These share one page too. Each begins with a controller at rest, the star on the way and the map closed.
describe('two players with one controller and the keyboard, and then with two', () => {
  let game, page, pad, second;
  before(async () => {
    game = await open('?test&players=2');
    page = game.page;
    [pad, second] = [controller(page, 1), controller(page, 0)]; // whose is which depends on who presses first
    await pad.press(RIGHT);
    await until(page, () => window.GAME.star.shine > 0);
  });
  beforeEach(async () => {
    await pad.stick(0, 0);
    await pad.look(0, 0);
    await page.evaluate((p) => { window.GAME.star.shine = 0; Object.assign(window.GAME.star.p, p); Object.assign(window.GAME.robin, { x: 0.2, y: 0.4 }); }, beside(ground, 60, 0).p);
    await until(page, () => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) < 0.05);
  });
  after(() => game?.close());

  const pace = () => page.evaluate(() => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z));
  const walks = () => until(page, () => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) > 3);
  const stands = () => until(page, () => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) < 0.05);
  // Waits until this and no other picture is to be seen beside the robin.
  const shows = (name) => until(page, (name) => {
    const { root } = window.GAME.world.robin;
    return ['arrows', 'enter', 'stick', 'round'].filter((it) => root.getObjectByName(it).visible).join() === name;
  }, name);

  test('the controller is the star\'s and the arrows are the robin\'s', async () => {
    // The view has flown past the child on its way there, and until the robin has been flown it makes room for the child.
    await until(page, () => { const { view: { camera }, star, world } = window.GAME; return camera.position.distanceTo(camera.position.clone().copy(star.p)) < 10 && !world.asks(camera); });
    await page.evaluate(() => { Object.assign(window.GAME.robin, { x: 0.2, y: 0.4 }); });
    await pad.stick(0, 1);
    await page.keyboard.down('ArrowLeft');
    await walks();
    await until(page, () => window.GAME.robin.x < 0);
    await page.keyboard.up('ArrowLeft');
    await walks(); // the stick is still tilted forward
    await frames(page, 5);
    assert.ok(Math.abs(await page.evaluate(() => window.GAME.robin.y) - 0.4) < 0.01, 'the controller flew the robin');
    await pad.stick(0, 0);
    await stands();
    await page.keyboard.down('KeyW'); // the star's keys go on working
    await walks();
    await page.keyboard.up('KeyW');
  });

  test('a little tilt walks slowly', async () => {
    await pad.stick(0, 0.4);
    await frames(page, 10);
    const slow = await pace();
    assert.ok(slow > 0.5 && slow < 3.5, `${slow}`);
  });

  test('the star stops when the controller goes away, and walks again when it is back', async () => {
    await pad.stick(0, 1);
    await walks();
    await pad.away();
    await stands();
    await pad.stick(0, 1);
    await walks();
  });

  test('the star stops when the window loses the focus', async () => {
    await pad.stick(0, 1);
    await walks();
    await page.evaluate(() => { document.hasFocus = () => false; window.dispatchEvent(new Event('blur')); });
    await stands();
    await pad.down(LOW);
    await frames(page, 3);
    await page.evaluate(() => { delete document.hasFocus; });
    await walks();
    assert.equal(await page.evaluate(() => window.GAME.star.air), false, 'a press from outside made it jump');
    await pad.up(LOW);
  });

  test('the menu button opens the map and closes it, and the game waits', async () => {
    await pad.press(MENU);
    await page.locator('.card').waitFor({ state: 'visible', ...SLOW });
    const star = () => page.evaluate(() => { const { p, air, shine } = window.GAME.star; return { p, air, shine }; });
    const before = await star();
    await pad.stick(0, 1);
    await pad.press(LOW);
    await pad.press(RIGHT);
    assert.deepEqual(await star(), before);
    await pad.stick(0, 0);
    await pad.press(MENU);
    await page.locator('.card').waitFor({ state: 'hidden', ...SLOW });
    await frames(page, 3);
    const { air, shine } = await star();
    assert.deepEqual({ air, shine }, { air: false, shine: 0 }); // what was pressed meanwhile is forgotten
  });

  test('the right stick looks round', async () => {
    await pad.look(1, 0);
    await until(page, () => window.GAME.view.look.x < -0.5); // to the right, as when the mouse is dragged there
    await pad.look(0, 0);
  });

  test('the pictures show what each of the two used last', async () => {
    const forget = () => page.evaluate(() => { window.GAME.robin.flown = 0; }); // as if it had never been flown
    await forget();
    await shows('arrows');
    await second.stick(0, 1); // a second controller is the robin's from its first use
    await until(page, () => window.GAME.robin.y > 0.5);
    await second.stick(0, 0);
    await forget();
    await shows('stick');
    await tap(page, 'ArrowDown');
    await shows('arrows');
    // At the snow, beside its middle, the robin has something to fetch.
    const snow = cookieBough.things.find((thing) => thing.cover === 'snow');
    await put(page, ground.ways.find((way) => way.id === 'snow-twig').points.find((p) => Math.hypot(p.x - snow.at.x, p.z - snow.at.z) < 4));
    await until(page, () => window.GAME.view.on);
    await page.evaluate(({ x, y, z }) => {
      const { robin, view } = window.GAME;
      window.HOLD = () => { const p = view.camera.position.clone().set(x, y + 1, z).project(view.camera); [robin.x, robin.y] = [p.x, p.y]; if (window.HOLD) requestAnimationFrame(window.HOLD); };
      window.HOLD();
    }, snow.at);
    await shows('enter');
    await second.stick(0, 1);
    await shows('round');
    await second.away(); // and the keyboard is all there is again
    await shows('enter');
    await page.evaluate(() => { window.HOLD = null; });
  });

  test('two players play it with two controllers and without one key', async () => {
    await page.evaluate(() => { window.KEYS = 0; });
    const { p, before } = await page.evaluate(() => ({ p: { ...window.GAME.star.p }, before: window.GAME.robin.x }));
    await second.press(LOW);
    await second.stick(-1, 0);
    await until(page, (before) => window.GAME.robin.x < before - 0.2, before);
    await second.stick(0, 0);
    assert.ok(await page.evaluate(({ x, z }) => Math.hypot(window.GAME.star.p.x - x, window.GAME.star.p.z - z), p) < 0.01, 'the robin\'s controller walked the star');
    await playTheWish(page, pad, second);
    assert.equal(await page.evaluate(() => window.KEYS), 0);
  });

  test('nothing went wrong meanwhile', () => assert.deepEqual(game.errors, []));
});
