// The little doors, with real keys: the star opens one below with its key, and the high one with a bounce, and the robin flies into that.
// What is then to be seen is tested in tests/doors.test.ts, and the rules in tests/rules/doors.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside } from '../../src/rules/ground.ts';
import { openGame } from './browser.mjs';
import { controller, LOW, RIGHT } from './pads.mjs';

const { roofs, ground, doors } = cookieBough, SLOW = { timeout: 120_000 }, HIGH = doors.find((door) => door.high), THREE = beside(ground, 95.5, -1.6).p;
const EVERY = 0.05, DRAWN = 10; // the game takes every step, and only every tenth is drawn, see roofs.test.mjs. Any smaller a picture, and the robin would have no room between the door and the map's button

async function open(t, address, p, towards) {
  const g = await openGame({ address, pads: true, every: EVERY }), { page } = g; t.after(g.close);
  await page.waitForSelector('body[data-ready]', SLOW);
  await page.evaluate(([p, yaw, DRAWN]) => {
    const { star, view, world } = window.GAME, draw = world.draw;
    let steps = 0;
    Object.assign(star.p, p);
    Object.assign(view, { on: null, back: false, yaw });
    world.draw = (camera) => (steps++ % DRAWN ? camera.updateMatrixWorld() : draw(camera)); // drawing does this
  }, [p, Math.atan2(towards.x - p.x, towards.z - p.z), DRAWN]);
  const frames = (n) => page.evaluate((n) => window.FRAMES(n), n), until = (what, more) => page.waitForFunction(what, more, SLOW);
  return { ...g, frames, until, now: () => page.evaluate(() => {
    const { star, progress, view, world } = window.GAME;
    return { p: { ...star.p }, shine: star.shine, doors: [...progress.doors], looks: view.looksIn, into: view.into, key: world.robin.root.children[2].visible };
  }) };
}
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('whoever stands at a door is shown the key, it opens the door, and the view looks in until the star walks on', async (t) => {
  const { page, errors, frames, until, now } = await open(t, '?test', THREE, doors.find(({ n }) => n === 3).at), { keyboard } = page;
  await until(() => window.GAME.world.robin.root.children[2].visible);
  assert.deepEqual((await now()).doors, [], 'nothing opens by itself');
  await keyboard.press('KeyE');
  await until(() => window.GAME.progress.doors.includes(3) && window.GAME.view.into > 0.95);
  const open3 = await now();
  assert.equal(open3.shine, 0, 'the key has done one thing');
  assert.equal(open3.key, false, 'the key is not shown any more');

  // Once more: the star shines as anywhere else, and the door stays open.
  await keyboard.press('KeyE');
  await until(() => window.GAME.star.shine > 0);
  // The map opens and closes meanwhile, and nothing is lost.
  await keyboard.press('KeyM');
  await page.locator('.card').waitFor({ state: 'visible', ...SLOW });
  await keyboard.press('KeyM');
  await page.locator('.card').waitFor({ state: 'hidden', ...SLOW });
  await frames(5);
  const again = await now();
  assert.deepEqual(again.doors, [3]);
  assert.equal(again.looks, true);

  await keyboard.down('KeyW');
  await until(({ x, z }) => Math.hypot(window.GAME.star.p.x - x, window.GAME.star.p.z - z) > 4 && window.GAME.view.into === 0, again.p);
  await keyboard.up('KeyW');
  assert.deepEqual((await now()).doors, [3]);
  assert.deepEqual(errors, []);
});

test('a door opens however long a picture takes, and walking off at once does no harm', async (t) => {
  const { page, errors, frames, until, now } = await open(t, '?test', THREE, doors.find(({ n }) => n === 3).at), { keyboard } = page;
  await page.evaluate(() => { window.EVERY = 1; });
  await frames(3);
  await keyboard.press('KeyE');
  await until(() => window.GAME.progress.doors.includes(3));
  const { p } = await now();
  await keyboard.down('KeyS');
  await until(({ x, z }) => Math.hypot(window.GAME.star.p.x - x, window.GAME.star.p.z - z) > 4 && window.GAME.view.into === 0, p);
  await keyboard.up('KeyS');
  assert.deepEqual((await now()).doors, [3]);
  assert.deepEqual(errors, []);
});

// Onto the right roof, and from there on to the right.
const above = { ...roofs[2].at, y: roofs[2].at.y + 2 };
test('one player alone opens the high door with a bounce to the right of the right roof', async (t) => {
  const { page, errors, until, now } = await open(t, '?test', above, roofs[2].back), { keyboard } = page;
  await page.evaluate(() => { window.GAME.star.air = true; });
  await keyboard.down('KeyD');
  await until((n) => window.GAME.progress.doors.includes(n), HIGH.n);
  await keyboard.up('KeyD');
  await until(() => window.GAME.view.into > 0.9);
  assert.ok(far((await now()).p, roofs[2].at) < 2.4, 'the star is still on its roof');
  assert.deepEqual((await now()).doors, [HIGH.n]);
  assert.deepEqual(errors, []);
});

// Flies the robin to the high door as somebody would who looks at the picture. `hold` presses in a direction, from -1 to 1.
async function fly({ page, now }, hold) {
  for (let i = 0; i < 200 && !(await now()).doors.length; i++) {
    const { x, y } = await page.evaluate((at) => {
      const { robin, view } = window.GAME, { x, y } = view.camera.position.clone().set(at.x, at.y + 1.2, at.z).project(view.camera);
      return { x: x - robin.x, y: y - robin.y };
    }, HIGH.at);
    await hold(Math.abs(x) > 0.04 ? Math.sign(x) : 0, Math.abs(y) > 0.08 ? Math.sign(y) : 0);
  }
}
const TWIG = ground.ways.find((way) => way.id === 'roof-twig').points.at(-10);

test('the second player opens the high door with the robin, and the star may press its key at the same time', async (t) => {
  const g = await open(t, '?test&players=2', TWIG, roofs[1].at), { page, errors, frames, until, now } = g, { keyboard } = page, held = new Set();
  await frames(30);
  assert.deepEqual((await now()).doors, [], 'it opens only when it is flown there');
  await fly(g, async (x, y) => {
    const want = new Set([...(x ? [x > 0 ? 'ArrowRight' : 'ArrowLeft'] : []), ...(y ? [y > 0 ? 'ArrowUp' : 'ArrowDown'] : [])]);
    for (const key of [...held]) if (!want.has(key)) { await keyboard.up(key); held.delete(key); }
    for (const key of want) if (!held.has(key)) { await keyboard.down(key); held.add(key); }
    await keyboard.press('KeyE');
    await frames(1);
  });
  for (const key of held) await keyboard.up(key);
  assert.deepEqual((await now()).doors, [HIGH.n]);
  await until(() => window.GAME.view.into > 0.9);
  await keyboard.down('KeyW');
  await until(() => window.GAME.view.into === 0);
  await keyboard.up('KeyW');
  assert.deepEqual(errors, []);
});

test('with two controllers the star opens a door below and the robin the high one', async (t) => {
  const { page, errors, until, now } = await open(t, '?test&players=2', THREE, doors.find(({ n }) => n === 3).at), star = controller(page, 0), robin = controller(page, 1);
  await star.press(LOW);
  await robin.stick(0, 0);
  await star.press(RIGHT);
  await until(() => window.GAME.progress.doors.includes(3) && window.GAME.view.into > 0.9);
  await star.stick(0, 1);
  await until(() => window.GAME.view.into === 0);
  await star.stick(0, 0);
  await page.evaluate(([p, yaw]) => { Object.assign(window.GAME.star.p, p); Object.assign(window.GAME.view, { on: null, back: false, yaw }); }, [TWIG, Math.atan2(roofs[1].at.x - TWIG.x, roofs[1].at.z - TWIG.z)]);
  await page.evaluate(() => window.FRAMES(30));
  await robin.fly({ ...HIGH.at, y: HIGH.at.y + 1.2 }, 0.1, 100);
  await until((n) => window.GAME.progress.doors.includes(n), HIGH.n);
  assert.deepEqual((await now()).doors, [3, HIGH.n]);
  assert.deepEqual(errors, []);
});
