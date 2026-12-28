// The ride down the garland, from stepping into the shell to the landing. Its rules are tested in tests/rules/ride.test.ts and
// tests/acceptance/a2-ride.test.ts. Here is what only shows in the game: that the keys lead in, that the robin stays in the picture
// (A5), that the map holds the ride, and that the view keeps still for whoever has asked for that (R24).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { openGame } from './browser.mjs';

const { ride, ground } = cookieBough, SLOW = { timeout: 120_000 };
// The ride moves on by at most 0.05 seconds a step, however slow the computer is, so it takes more than 600 steps. GitHub's machine
// needs a quarter of a second or more to draw one. The game takes them all and the test looks at each, but only every tenth is drawn.
const EVERY = 0.05, DRAWN = 10;

test('the star steps into the shell, and with two players both come down safely and stay in the picture', async (t) => {
  const { page, errors, close } = await openGame({ address: '?test&players=2', pads: true, every: EVERY, width: 320, height: 180 }), { keyboard } = page; t.after(close);
  const until = (what, arg = null) => page.waitForFunction(what, arg, SLOW), frames = (n) => page.evaluate((n) => window.FRAMES(n), n);
  const tap = async (key) => { await keyboard.down(key); await frames(2); await keyboard.up(key); };
  await page.waitForSelector('body[data-ready]', SLOW);

  const [top] = ride.points, { at } = ground.pads.find(({ id }) => id === 'clearing'), part = 4 / Math.hypot(top.x - at.x, top.z - at.z);
  await page.evaluate(([p, yaw, DRAWN]) => {
    const { star, view, world, ride } = window.GAME, first = world.draw, seen = window.SEEN = { edge: 0, times: 0, drawn: 0, tilt: 0, blur: 0 };
    let steps = 0;
    Object.assign(star.p, p);
    view.yaw = yaw;
    world.draw = (camera) => {
      const draws = steps++ % DRAWN === 0;
      if (draws) first(camera);
      else camera.updateMatrixWorld(); // drawing does this
      if (!ride.riding) return;
      const { x, y, z } = world.robin.root.children[0].position.clone().project(camera);
      Object.assign(seen, {
        edge: Math.max(seen.edge, z > 1 ? 9 : Math.max(Math.abs(x), Math.abs(y))), // 1 is the edge of the picture, and 9 behind the eye
        times: seen.times + 1,
        drawn: seen.drawn + Number(draws),
        tilt: Math.max(seen.tilt, Math.abs(camera.matrixWorld.elements[1])),
        blur: Math.max(seen.blur, world.rush.value),
      });
    };
  }, [{ x: top.x - (top.x - at.x) * part, y: at.y + 0.3, z: top.z - (top.z - at.z) * part }, Math.atan2(top.x - at.x, top.z - at.z), DRAWN]);

  await keyboard.down('KeyW');
  await until(() => window.GAME.ride.riding);
  await keyboard.up('KeyW');

  // The one leans to the left and the other flies to the right, as far apart as they get.
  await keyboard.down('KeyA');
  await keyboard.down('ArrowRight');
  await until(() => window.GAME.ride.riding.t > 9);
  const moving = await page.evaluate(() => ({ ...window.SEEN }));
  assert.ok(moving.tilt > 0.02 && moving.blur > 0.2, `the view leans and rushes: ${JSON.stringify(moving)}`);

  await tap('KeyM');
  await page.waitForSelector('.card', { state: 'visible', ...SLOW });
  const held = await page.evaluate(() => window.GAME.ride.riding.t);
  await frames(4);
  assert.equal(await page.evaluate(() => window.GAME.ride.riding.t), held, 'the ride waits for the map');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.assign(window.SEEN, { tilt: 0, blur: 0 }));
  await tap('KeyM');

  // From here on nobody touches a key.
  await keyboard.up('KeyA');
  await keyboard.up('ArrowRight');
  await until(() => !window.GAME.ride.riding);
  const { seen, p, granted, lit } = await page.evaluate(() => ({ seen: window.SEEN, p: window.GAME.star.p, granted: window.GAME.progress.granted, lit: window.GAME.progress.garland }));
  assert.ok(seen.times > 600 && seen.drawn > 55, `only ${seen.times} steps were looked at, and ${seen.drawn} of them drawn`);
  assert.ok(seen.edge < 0.98, `the robin has been at ${seen.edge.toFixed(2)}`);
  assert.ok(seen.tilt < 1e-6 && seen.blur === 0, `with reduced motion nothing tilts or blurs: ${JSON.stringify(seen)}`);
  assert.ok(Math.hypot(p.x - ride.to.x, p.y - ride.to.y, p.z - ride.to.z) < 0.3, 'the star is not on the landing');
  assert.deepEqual(granted, ['mouse']);
  for (const side of [-1, 1]) assert.ok(lit.some((i) => ride.bulbs[i].side === side), `no bulb is lit on side ${side}`);
  assert.deepEqual(errors, []);
});

test('E pressed on the way to the mouse is kept until it has asked, and nobody has to press it twice', async (t) => {
  const { page, errors, close } = await openGame({ address: '?test', pads: true, every: EVERY, width: 320, height: 180 }), { keyboard } = page; t.after(close);
  await page.waitForSelector('body[data-ready]', SLOW);
  const [top] = ride.points, { at } = ground.pads.find(({ id }) => id === 'clearing'), part = 5 / Math.hypot(top.x - at.x, top.z - at.z);
  await page.evaluate(([p, yaw, DRAWN]) => {
    const { star, view, world, ride } = window.GAME, first = world.draw, seen = window.SEEN = { shine: 0, dare: 0 };
    let steps = 0;
    Object.assign(star.p, p);
    view.yaw = yaw;
    world.draw = (camera) => {
      if (steps++ % DRAWN === 0) first(camera);
      if (ride.riding || !ride.dare) return;
      Object.assign(seen, { shine: Math.max(seen.shine, star.shine), dare: ride.dare.t });
    };
  }, [{ x: top.x - (top.x - at.x) * part, y: at.y + 0.3, z: top.z - (top.z - at.z) * part }, Math.atan2(top.x - at.x, top.z - at.z), DRAWN]);
  await page.evaluate((n) => window.FRAMES(n), 3);
  await keyboard.down('KeyE');
  await page.evaluate((n) => window.FRAMES(n), 2);
  await keyboard.up('KeyE');
  await page.waitForFunction(() => window.GAME.ride.riding, null, SLOW); // and nobody holds a key
  const seen = await page.evaluate(() => window.SEEN);
  assert.ok(seen.shine > 0, 'the star has not answered the key');
  assert.ok(seen.dare > 4, `aboard when the mouse was only ${seen.dare.toFixed(1)} s into it`);
  assert.deepEqual(errors, []);
});
