// Plays the game with real keys and saves pictures to tmp/play-*.png. Fails on any error.
// way: from the landing to the clearing. Walks, jumps, shines, turns back, presses opposite keys, looks round and
//   changes the size of the window.
// wish: finds the three buttons off and on the main way, gives them to the gingerbread child and watches the lights.
//   Looks at the map before, in between and after.
// two: the same with two players. The keys of both are held at once all the way. The robin lights what hangs high, and fetches the
//   third button from its high bough.
// `npm run play` plays all, `npm run play wish` only one.
import { mkdir } from 'node:fs/promises';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { beside } from '../src/rules/ground.ts';
import { lying } from '../src/rules/wishes.ts';
import { openGame } from '../tests/play/browser.mjs';

const EVERY = 6, LIMIT = 75; // seconds between two pictures, and for the whole way

const parts = process.argv.slice(2);
await mkdir('tmp', { recursive: true });
if (!parts.length || parts.includes('way')) await playTheWay();
if (!parts.length || parts.includes('wish')) await playTheWish();
if (!parts.length || parts.includes('two')) await playTheWish('two');

function say(what, good = true) {
  console.log(good ? 'ok  ' : 'FAIL', what);
  if (!good) process.exitCode = 1;
}

async function playTheWay() {
  const game = await openGame({ address: '?test', width: 1280, height: 720 }), { page, errors } = game, { keyboard, mouse } = page;
  const where = () => page.evaluate(() => window.GAME.view.on?.id);
  try {
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });

    await keyboard.down('KeyA');
    await keyboard.down('KeyD');
    await page.waitForTimeout(500);
    say('left and right together stand still', await page.evaluate(() => Math.hypot(window.GAME.star.v.x, window.GAME.star.v.z) < 0.1));
    await keyboard.up('KeyA');
    await keyboard.up('KeyD');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'tmp/play-phone.png' });
    await keyboard.press('KeyM');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'tmp/play-map-phone.png' });
    await keyboard.press('Escape');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    say('the picture follows the size of the window', await page.evaluate(() => Math.abs(window.GAME.view.camera.aspect - 1280 / 720) < 0.01));

    await mouse.move(600, 300);
    await mouse.down();
    await mouse.move(760, 340, { steps: 5 });
    await mouse.up();
    say('dragging looks round', await page.evaluate(() => Math.abs(window.GAME.view.look.x) > 0.3));

    await keyboard.down('KeyW');
    const began = Date.now();
    for (let seconds = 0; seconds < LIMIT && await where() !== 'clearing'; seconds++) {
      await page.waitForTimeout(Math.max(0, began + (seconds + 1) * 1000 - Date.now()));
      if (seconds % 5 === 2) await keyboard.press('Space', { delay: 350 });
      if (seconds % 9 === 4) await keyboard.press('KeyE');
      if (seconds % EVERY === 0) await page.screenshot({ path: `tmp/play-${String(seconds).padStart(2, '0')}.png` });
    }
    say(`forward leads to the clearing, in ${Math.round((Date.now() - began) / 1000)} s`, await where() === 'clearing');
    await keyboard.up('KeyW');

    await keyboard.down('KeyS');
    await page.waitForTimeout(5000);
    await keyboard.up('KeyS');
    say('back leads away from the clearing again', await where() !== 'clearing');
    await page.screenshot({ path: 'tmp/play-back.png' });
    say('no errors' + errors.map((error) => `\n     ${error}`).join(''), errors.length === 0);
  } finally {
    await game.close();
  }
}

async function playTheWish(who = 'one') {
  const { ground, residents, oven, mainLength } = cookieBough, two = who === 'two', things = lying(cookieBough.things, two ? 2 : 1);
  const { page, errors, close } = await openGame({ address: two ? '?test&players=2' : '?test', width: 1280, height: 720 }), { keyboard } = page;
  const now = () => page.evaluate(() => ({ ...window.GAME.star.p, yaw: window.GAME.view.yaw + window.GAME.view.look.x, ...window.GAME.progress, watching: window.GAME.watching() }));
  const picture = (name) => page.screenshot({ path: `tmp/play-${two ? 'two-' : ''}${name}.png` });
  const map = async (name) => {
    await keyboard.press('KeyM');
    await page.waitForTimeout(500);
    await picture(`map-${name}`);
    const opened = await page.locator('.card').isVisible();
    await keyboard.press('KeyM');
    await page.waitForTimeout(200);
    say(`the map opens and closes, ${name}`, opened && await page.locator('.card').isHidden());
  };
  const shown = (key) => page.evaluate((key) => window.GAME.world.robin.root.getObjectByName(key)?.visible ?? false, key);
  const held = new Set();
  // The second player flies in circles while the first one walks.
  const hold = async (star, robin = two && star.length ? [['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][Math.floor(Date.now() / 600) % 4]] : []) => {
    const keys = [...star, ...robin];
    for (const key of held) if (!keys.includes(key)) { held.delete(key); await keyboard.up(key); }
    for (const key of keys) if (!held.has(key)) { held.add(key); await keyboard.down(key); }
  };
  // Steers with W A S D towards one point after the other, as someone would who sees where they are going.
  const walk = async (points, close1 = 1.6) => {
    for (const to of points) {
      const since = Date.now();
      for (let me = await now(); Math.hypot(to.x - me.x, to.z - me.z) > close1; me = await now()) {
        if (Date.now() - since > 12_000) throw new Error(`stuck at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}, ${me.z.toFixed(1)} on the way to ${to.x.toFixed(1)}, ${to.z.toFixed(1)}`);
        const off = Math.atan2(to.x - me.x, to.z - me.z) - me.yaw, ahead = Math.cos(off), left = Math.sin(off);
        await hold([...(ahead > 0.38 ? ['KeyW'] : ahead < -0.38 ? ['KeyS'] : []), ...(left > 0.38 ? ['KeyA'] : left < -0.38 ? ['KeyD'] : [])]);
        await page.waitForTimeout(40);
      }
    }
  };
  // Flies the robin to a thing with the arrows, and sends it there.
  const send = async (at) => {
    const off = () => page.evaluate(({ x, y, z }) => {
      const { robin, view } = window.GAME, p = view.camera.position.clone().set(x, y + 0.5, z).project(view.camera);
      return { x: p.x - robin.x, y: p.y - robin.y };
    }, at);
    for (const since = Date.now(); Date.now() - since < 12_000;) {
      const { x, y } = await off();
      if (Math.hypot(x, y) < 0.15) break;
      await hold([], [...(Math.abs(x) > 0.08 ? [x > 0 ? 'ArrowRight' : 'ArrowLeft'] : []), ...(Math.abs(y) > 0.08 ? [y > 0 ? 'ArrowUp' : 'ArrowDown'] : [])]);
      await page.waitForTimeout(30);
    }
    await hold([], []);
    await page.waitForTimeout(500);
    say('the Enter key is shown beside the robin', await shown('enter'));
    await picture('enter');
    await keyboard.press('Enter');
    await page.waitForTimeout(700);
    await picture('fetches');
    await page.waitForTimeout(1600);
    await hold([]);
  };
  const main = (from, to, step = 5) => Array.from({ length: Math.floor(Math.abs(to - from) / step) + 1 }, (_, i) => beside(ground, from + Math.sign(to - from) * i * step, 0).p);
  const along = (id) => ground.ways.find((way) => way.id === id).points.filter((_, i) => i % 9 === 0);
  const thing = (id) => things.find((one) => one.id === id).at, nearest = (p) => { let best = 0; for (let m = 0; m < mainLength; m += 1) if (far(main(m, m)[0], p) < far(main(best, best)[0], p)) best = m; return best; };
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  try {
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    const twig = along('snow-twig'), hollow = along('hollow'), child = nearest(residents[0].at);

    await page.waitForTimeout(500);
    await picture('start');
    say(`the arrows are ${two ? '' : 'not '}shown at the start`, await shown('arrows') === two);
    await map('start');
    await walk([...main(5, nearest(twig[0])), ...twig, thing('button-snow')]);
    await hold([]);
    await picture('snow');
    if (two) say('and no more once the robin has been flown', !await shown('arrows'));
    say('walking over the snow finds nothing', (await now()).found.length === 0);
    await keyboard.press('Space', { delay: 250 });
    await page.waitForTimeout(1500);
    say('a jump shakes the snow off the first button', (await now()).open.includes('button-snow'));
    await walk([thing('button-snow')], 1);
    say('it is picked up', (await now()).found.join() === 'button-snow');

    await walk([...twig.reverse(), ...main(nearest(twig[0]), nearest(hollow[0])), ...hollow.filter((p) => p.z > 9 && p.x > 44)]);
    await hold([]);
    await picture('dark');
    await keyboard.press('KeyE');
    await page.waitForTimeout(700);
    await picture('shine');
    await walk([thing('button-dark')], 1.3);
    say('the second shows when the star shines', (await now()).found.length === 2);

    await walk(hollow.filter((p) => p.x < 41));
    await walk([...main(nearest(hollow.at(-1)), 284), ...(two ? [] : [thing('button-plain')])], 1.3);
    if (two) await send(thing('button-plain'));
    say(two ? 'the robin fetches the third' : 'the third lies on the way', (await now()).found.length === 3);
    await hold([]);
    await picture('three');
    await map('three');
    await walk([...main(284, child), ...main(child, child)]);
    await hold([]);
    await picture('give');
    await keyboard.press('KeyE');
    await page.waitForTimeout(200); // the game hears it with its next picture
    say('the child gets its buttons', (await now()).granted.join() === 'buttons');
    for (const second of [3, 5, 7, 9, 11]) {
      await page.waitForTimeout(2000);
      if (two) await keyboard.press('Enter');
      await picture(`lights-${second}`);
    }
    await page.waitForFunction(() => !window.GAME.watching(), null, { timeout: 20_000 });
    say('the lights have run through the whole neighbourhood', (await now()).front === oven.to);
    await walk(main(child, 160));
    await hold([]);
    await picture('after');
    await map('after');
    say('the star walks on to the bakery');
    const { length } = (await now()).rung;
    say(`${length} of ${cookieBough.high.length} lights that hang high are lit`, two ? length > 10 : length === 0);
    say('no errors' + errors.map((error) => `\n     ${error}`).join(''), errors.length === 0);
  } finally {
    await close();
  }
}
