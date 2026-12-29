// Walks the main way at 1920x1080 with a real key held down, rides down the garland and leans to both sides, bounces on
// the roofs, then gives the child its buttons and watches the lights run through the neighbourhood. Prints how fast the picture was in every part.
// Fails if any whole second was under 45 frames, or if the game took more than 10 seconds to open.
// `npm run speed two`: with two players, and everything that hangs high alight, which is the most there is to draw.
// `npm run speed ride`: only that part, or `way`, `roofs` or `wish`.
import { cookieBough } from '../src/places/cookie-bough.ts';
import { beside } from '../src/rules/ground.ts';
import { openGame } from '../tests/play/browser.mjs';

const named = process.argv.slice(2).filter((name) => name !== 'two'), wants = (part) => !named.length || named.includes(part);
const two = process.argv.includes('two'), LEAST = 45, LONGEST = 10, LIMIT = 75; // seconds the walk may take

const began = performance.now();
const game = await openGame({ address: two ? '?test&players=2' : '?test', width: 1920, height: 1080 });
try {
  await game.page.evaluate(() => navigator.wakeLock.request('screen')); // the picture stands still for up to a second when Windows switches the screen off
  await game.page.waitForSelector('body[data-ready]', { timeout: 60000 });
  const opened = (performance.now() - began) / 1000, own = await game.page.evaluate(() => performance.now()) / 1000; // own: without the start of Chrome, which is not the game's
  if (two) await game.page.evaluate((all) => window.GAME.progress.rung.push(...all), cookieBough.high.map((_, i) => i));
  await game.page.waitForTimeout(3000); // the game finds out how much this computer can draw
  const seconds = [], { page } = game, { keyboard } = page;
  if (wants('way')) {
    await keyboard.down('KeyW');
    seconds.push(...await count(LIMIT, null));
    await keyboard.up('KeyW');
  }
  if (wants('ride')) {
    const [top] = cookieBough.ride.points, { at } = cookieBough.ground.pads.find(({ id }) => id === 'clearing'), rim = 7.6 / Math.hypot(top.x - at.x, top.z - at.z);
    await page.evaluate((p) => Object.assign(window.GAME.star.p, p), { x: at.x + (top.x - at.x) * rim, y: at.y + 0.3, z: at.z + (top.z - at.z) * rim });
    await page.waitForTimeout(1500);
    await keyboard.press('KeyE');
    await page.waitForFunction(() => window.GAME.ride.riding, null, { timeout: 15_000 }); // the mouse has to ask first
    const riding = count(40, 'the ride');
    for (let i = 0; i < 9; i++) await keyboard.press(i % 2 ? 'KeyD' : 'KeyA', { delay: 3300 });
    seconds.push(...await riding);
    if (!await page.evaluate(() => window.GAME.progress.granted.includes('mouse'))) throw new Error('the ride did not end');
  }
  if (wants('roofs')) {
    await page.evaluate((p) => Object.assign(window.GAME.star.p, p), cookieBough.ground.ways.find(({ id }) => id === 'roof-twig').points.at(-16));
    await page.waitForTimeout(1500);
    const bouncing = count(12, 'the roofs');
    const until = (roof) => page.waitForFunction((roof) => window.GAME.progress.open.includes(roof), roof, { timeout: 10_000 });
    await keyboard.down('KeyW');
    const jumps = setInterval(() => keyboard.press('Space', { delay: 250 }), 600);
    await until('roof-middle').finally(() => clearInterval(jumps));
    await keyboard.up('KeyW');
    for (const [key, roof] of [['KeyD', 'roof-right'], ['KeyA', 'roof-left']]) {
      await keyboard.down(key);
      await until(roof);
      await keyboard.up(key);
    }
    seconds.push(...await bouncing);
  }
  if (wants('wish')) {
    await page.evaluate(([p, ids]) => {
      Object.assign(window.GAME.star.p, p);
      window.GAME.progress.found = ids;
    }, [beside(cookieBough.ground, 26, 0).p, cookieBough.things.map((thing) => thing.id)]);
    await page.waitForTimeout(1500);
    await keyboard.press('KeyE');
    seconds.push(...await count(20, 'the wish'));
    if (!await page.evaluate(() => window.GAME.progress.granted.includes('buttons'))) throw new Error('the wish did not come true');
  }

  const pieces = Map.groupBy(seconds, (second) => second.on);
  for (const [on, list] of pieces) {
    const fps = list.map((second) => second.fps), slowest = list.find((second) => second.fps === Math.min(...fps));
    console.log(`${on.padEnd(12)} ${String(list.length).padStart(2)} s   average ${Math.round(fps.reduce((a, b) => a + b) / fps.length)}   slowest ${slowest.fps} at ${slowest.s} ${on.startsWith('the ') ? 's' : 'm'}   longest frame ${Math.max(...list.map((second) => second.longest))} ms   drawn ${list.at(-1).wide} wide, needles ${list.at(-1).share}`);
  }
  const slowest = Math.min(...seconds.map((second) => second.fps));
  console.log(`opened in ${opened.toFixed(1)} s (${own.toFixed(1)} of them the game itself), played ${seconds.length} s, slowest second ${slowest} frames`);
  if (game.errors.length) console.log(game.errors.join('\n'));
  const early = wants('way') && !pieces.has('clearing');
  if (early) console.log('the walk ended before the clearing');
  if (early || slowest < LEAST || opened > LONGEST || game.errors.length) process.exitCode = 1;
} finally {
  await game.close();
}

// Counts the frames of each second until the star stands still, until the ride is over, or until the wish has been watched. `name`: null for the walk.
function count(limit, name) {
  return game.page.evaluate(([limit, name]) => new Promise((done) => {
    const { star, view, world, renderer, watching, ride } = window.GAME, seconds = [];
    let start = performance.now(), frames = 0, longest = 0, last = start;
    const count = (now) => {
      frames++;
      longest = Math.max(longest, now - last);
      last = now;
      if (now - start >= 1000) {
        const at = view.on;
        seconds.push({ on: name ?? at?.id ?? '', s: name ? seconds.length + 1 : Math.round(at?.s ?? 0), fps: Math.round((frames * 1000) / (now - start)), longest: Math.round(longest), wide: renderer.domElement.width, share: world.share() });
        [start, frames, longest] = [now, 0, 0];
        const over = name === 'the wish' ? !watching() : name === 'the roofs' ? false : name ? !ride.riding : Math.hypot(star.v.x, star.v.z) < 0.5;
        if (seconds.length >= limit || (over && seconds.length > 5)) return done(seconds);
      }
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }), [limit, name]);
}
