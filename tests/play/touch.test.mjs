// What is nice to touch, with real keys: the star walks into it, the robin of the second player flies into it, and nothing else comes of it.
// How things swing and fall is tested in tests/rules/touch.test.ts, and where they are in tests/places/branches.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { ahead, spotAt } from '../../src/rules/ground.ts';
import { openGame } from './browser.mjs';

const { ground, branches } = cookieBough, SLOW = { timeout: 120_000 }, EVERY = 0.05, DRAWN = 10; // only every tenth step is drawn, see doors.test.mjs
const SNOWY = branches.findIndex(({ snow }) => snow), kind = (i) => (branches[i].snow ? 'snow' : 'bare');

// With the star `before` metres before the tip of a branch, or where the game begins.
async function open(t, address, { branch = null, before = 3, calm = false } = {}) {
  const g = await openGame({ address, every: EVERY }), { page } = g; t.after(g.close);
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector('body[data-ready]', SLOW);
  const tip = branch === null ? null : branches[branch].to, p = tip && ahead(ground, spotAt(ground, tip), -before);
  await page.evaluate(([p, yaw, DRAWN]) => {
    const { star, view, world } = window.GAME, { draw, touched } = world;
    let steps = 0;
    if (p) {
      Object.assign(star.p, p);
      Object.assign(view, { on: null, back: false, yaw });
    }
    world.draw = (camera) => (steps++ % DRAWN ? camera.updateMatrixWorld() : draw(camera)); // drawing does this
    window.MET = { rung: [], shaken: [] };
    world.touched = (now, dt) => {
      for (const by of ['rung', 'shaken']) window.MET[by].push(...now[by].map((it) => ({ ...it })));
      window.NOW = now;
      touched(now, dt);
    };
  }, [p, p && Math.atan2(tip.x - p.x, tip.z - p.z), DRAWN]);
  const until = (what, more) => page.waitForFunction(what, more, SLOW), steps = (n) => page.evaluate((n) => new Promise((then) => { const next = () => (n-- ? requestAnimationFrame(next) : then()); next(); }), n);
  await steps(2);
  return { ...g, until, steps, met: () => page.evaluate(() => window.MET), kept: () => page.evaluate(() => { const { front, ...rest } = window.GAME.progress; return JSON.stringify(rest); }) }; // front: how far it has walked
}

test('whoever only walks on rings a bauble, shakes snow down and brushes past needles, and gains nothing by it', async (t) => {
  const { page, errors, until, met, kept } = await open(t, '?test'), { keyboard } = page, before = await kept();
  await keyboard.down('KeyW');
  await until((snowy) => window.MET.rung.length && window.MET.shaken.some(({ i }) => i !== snowy), SNOWY);
  await keyboard.up('KeyW');
  const { rung, shaken } = await met();
  assert.ok(rung.every(({ hard }) => hard > 0 && hard <= 1));
  assert.ok(shaken.some(({ i, fell }) => kind(i) === 'snow' && fell === 1), 'no snow fell');
  assert.ok(shaken.some(({ i, fell }) => kind(i) === 'bare' && fell === 0), 'no needles were brushed');
  assert.equal(await kept(), before);
  assert.deepEqual(errors, []);
});

test('a jump beside a branch shakes its snow down too, the map may be opened meanwhile, and the snow comes back by itself', async (t) => {
  const { page, errors, until, steps, met } = await open(t, '?test', { branch: SNOWY, before: 1.6 }), { keyboard } = page, left = () => page.evaluate((i) => window.NOW.loads[i].snow, SNOWY);
  assert.equal(await left(), 1);
  await keyboard.press('Space');
  await until((i) => window.MET.shaken.some((it) => it.i === i), SNOWY);
  const [{ fell }] = (await met()).shaken;
  assert.ok(fell > 0, 'nothing fell');
  await keyboard.press('KeyM'); // while it falls
  await page.locator('.card').waitFor({ state: 'visible', ...SLOW });
  await steps(20);
  await keyboard.press('KeyM');
  await page.locator('.card').waitFor({ state: 'hidden', ...SLOW });
  assert.ok(await left() < 1);
  await until((i) => window.NOW.loads[i].snow === 1, SNOWY);
  assert.deepEqual(errors, []);
});

test('the second player rings a bauble with the robin, which sets nothing off before it is flown', async (t) => {
  const { page, errors, steps, met } = await open(t, '?test&players=2', { branch: 0, before: 3.5 }), { keyboard } = page;
  await steps(60);
  assert.deepEqual(await met(), { rung: [], shaken: [] }, 'nobody has touched anything');
  const { hook } = await page.evaluate(() => window.GAME.world.baubles[0]), held = new Set();
  const hold = async (keys) => {
    for (const key of held) if (!keys.includes(key)) { held.delete(key); await keyboard.up(key); }
    for (const key of keys) if (!held.has(key)) { held.add(key); await keyboard.down(key); }
  };
  for (let i = 0; i < 400 && !(await met()).rung.length; i++) {
    const { x, y } = await page.evaluate(({ x, y, z }) => {
      const { robin, view } = window.GAME, { long } = window.GAME.world.baubles[0], p = view.camera.position.clone().set(x, y - long, z).project(view.camera);
      return { x: p.x - robin.x, y: p.y - robin.y };
    }, hook);
    await hold([...(Math.abs(x) > 0.04 ? [x > 0 ? 'ArrowRight' : 'ArrowLeft'] : []), ...(Math.abs(y) > 0.04 ? [y > 0 ? 'ArrowUp' : 'ArrowDown'] : [])]);
    await steps(1);
  }
  await hold([]);
  assert.equal((await met()).rung[0]?.i, 0);
  assert.deepEqual(errors, []);
});

test('for whoever wants less movement a bauble comes straight back and hangs still, and does not swing', async (t) => {
  // How far it swings to the other side once the star has passed, and how much it still moves two seconds later. By the game's own clock and noted in the
  // page, because the game runs on while a test asks.
  const swings = async (calm) => {
    const { page, errors, until } = await open(t, '?test', { branch: 0, calm }), { keyboard } = page;
    await page.evaluate(({ x, z }) => {
      const { star, world } = window.GAME, { touched } = world;
      let since = 0, out = null, beyond = 0;
      world.touched = (now, dt) => {
        touched(now, dt);
        if (!window.MET.rung.some(({ i }) => i === 0) || Math.hypot(star.p.x - x, star.p.z - z) < 1.5) return;
        const { x: x1, z: z1, vx, vz } = now.swings[0], far = Math.hypot(x1, z1);
        out ??= { x: x1 / far, z: z1 / far };
        beyond = Math.max(beyond, -(x1 * out.x + z1 * out.z));
        since += dt;
        if (since >= 2) window.SWINGS ??= { beyond, still: far + Math.hypot(vx, vz) * 0.3 };
      };
    }, branches[0].to);
    await keyboard.down('KeyW');
    await until(() => window.SWINGS !== undefined);
    await keyboard.up('KeyW');
    assert.deepEqual(errors, []);
    return page.evaluate(() => window.SWINGS);
  };
  const usual = await swings(false), calm = await swings(true), both = JSON.stringify({ usual, calm });
  assert.ok(usual.beyond > 0.05 && usual.still > 0.02, both);
  assert.ok(calm.beyond < 0.01 && calm.still < 0.01, both);
});
