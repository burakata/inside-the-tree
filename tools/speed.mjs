// Walks the main way at 1920x1080 with a real key held down, then gives the child its buttons and watches the lights
// run through the neighbourhood. Prints how fast the picture was in every part.
// Fails if any whole second was under 45 frames, or if the game took more than 10 seconds to open.
// `npm run speed two`: with two players, and everything that hangs high alight, which is the most there is to draw.
import { cookieBough } from '../src/places/cookie-bough.ts';
import { beside } from '../src/rules/ground.ts';
import { openGame } from '../tests/play/browser.mjs';

const two = process.argv.includes('two'), LEAST = 45, LONGEST = 10, LIMIT = 75; // seconds the walk may take

const began = performance.now();
const game = await openGame({ address: two ? '?test&players=2' : '?test', width: 1920, height: 1080 });
try {
  await game.page.evaluate(() => navigator.wakeLock.request('screen')); // the picture stands still for up to a second when Windows switches the screen off
  await game.page.waitForSelector('body[data-ready]', { timeout: 60000 });
  const opened = (performance.now() - began) / 1000;
  if (two) await game.page.evaluate((all) => window.GAME.progress.rung.push(...all), cookieBough.high.map((_, i) => i));
  await game.page.waitForTimeout(3000); // the game finds out how much this computer can draw
  await game.page.keyboard.down('KeyW');
  const seconds = await count(LIMIT, false);
  await game.page.keyboard.up('KeyW');
  await game.page.evaluate(([p, ids]) => {
    Object.assign(window.GAME.star.p, p);
    window.GAME.progress.found = ids;
  }, [beside(cookieBough.ground, 120, 0).p, cookieBough.things.map((thing) => thing.id)]);
  await game.page.waitForTimeout(1500);
  await game.page.keyboard.press('KeyE');
  seconds.push(...await count(20, true));
  if (!await game.page.evaluate(() => window.GAME.progress.granted.length)) throw new Error('the wish did not come true');

  const pieces = Map.groupBy(seconds, (second) => second.on);
  for (const [on, list] of pieces) {
    const fps = list.map((second) => second.fps), slowest = list.find((second) => second.fps === Math.min(...fps));
    console.log(`${on.padEnd(12)} ${String(list.length).padStart(2)} s   average ${Math.round(fps.reduce((a, b) => a + b) / fps.length)}   slowest ${slowest.fps} at ${slowest.s} ${on === 'the wish' ? 's' : 'm'}   longest frame ${Math.max(...list.map((second) => second.longest))} ms   drawn ${list.at(-1).wide} wide, needles ${list.at(-1).share}`);
  }
  const slowest = Math.min(...seconds.map((second) => second.fps));
  console.log(`opened in ${opened.toFixed(1)} s, played ${seconds.length} s, slowest second ${slowest} frames`);
  if (game.errors.length) console.log(game.errors.join('\n'));
  if (!pieces.has('clearing')) console.log('the walk ended before the clearing');
  if (!pieces.has('clearing') || slowest < LEAST || opened > LONGEST || game.errors.length) process.exitCode = 1;
} finally {
  await game.close();
}

// Counts the frames of each second until the star stands still, or until the wish has been watched.
function count(limit, wish) {
  return game.page.evaluate(([limit, wish]) => new Promise((done) => {
    const { star, view, world, renderer, watching } = window.GAME, seconds = [];
    let start = performance.now(), frames = 0, longest = 0, last = start;
    const count = (now) => {
      frames++;
      longest = Math.max(longest, now - last);
      last = now;
      if (now - start >= 1000) {
        const at = view.on;
        seconds.push({ on: wish ? 'the wish' : at?.id ?? '', s: wish ? seconds.length + 1 : Math.round(at?.s ?? 0), fps: Math.round((frames * 1000) / (now - start)), longest: Math.round(longest), wide: renderer.domElement.width, share: world.share() });
        [start, frames, longest] = [now, 0, 0];
        const over = wish ? !watching() : Math.hypot(star.v.x, star.v.z) < 0.5;
        if (seconds.length >= limit || (over && seconds.length > 5)) return done(seconds);
      }
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }), [limit, wish]);
}
