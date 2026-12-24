// Walks the main way at 1920x1080 with a real key held down and prints how fast the picture was in every part.
// Fails if any whole second was under 45 frames, or if the game took more than 10 seconds to open.
import { openGame } from '../tests/play/browser.mjs';

const LEAST = 45, LONGEST = 10, LIMIT = 75; // seconds the walk may take

const began = performance.now();
const game = await openGame({ address: '?test', width: 1920, height: 1080 });
try {
  await game.page.waitForSelector('body[data-ready]', { timeout: 60000 });
  const opened = (performance.now() - began) / 1000;
  await game.page.waitForTimeout(3000); // the game finds out how much this computer can draw
  await game.page.keyboard.down('KeyW');
  const seconds = await game.page.evaluate((limit) => new Promise((done) => {
    const { star, view, world, renderer } = window.GAME, seconds = [];
    let start = performance.now(), frames = 0, longest = 0, last = start;
    const count = (now) => {
      frames++;
      longest = Math.max(longest, now - last);
      last = now;
      if (now - start >= 1000) {
        const at = view.on;
        seconds.push({ on: at?.id ?? '', s: Math.round(at?.s ?? 0), fps: Math.round((frames * 1000) / (now - start)), longest: Math.round(longest), wide: renderer.domElement.width, share: world.share() });
        [start, frames, longest] = [now, 0, 0];
        const still = Math.hypot(star.v.x, star.v.z) < 0.5;
        if (seconds.length >= limit || (still && seconds.length > 5)) return done(seconds);
      }
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }), LIMIT);
  await game.page.keyboard.up('KeyW');

  const pieces = Map.groupBy(seconds, (second) => second.on);
  for (const [on, list] of pieces) {
    const fps = list.map((second) => second.fps), slowest = list.find((second) => second.fps === Math.min(...fps));
    console.log(`${on.padEnd(12)} ${String(list.length).padStart(2)} s   average ${Math.round(fps.reduce((a, b) => a + b) / fps.length)}   slowest ${slowest.fps} at ${slowest.s} m   longest frame ${Math.max(...list.map((second) => second.longest))} ms   drawn ${list.at(-1).wide} wide, needles ${list.at(-1).share}`);
  }
  const slowest = Math.min(...seconds.map((second) => second.fps));
  console.log(`opened in ${opened.toFixed(1)} s, walked ${seconds.length} s, slowest second ${slowest} frames`);
  if (game.errors.length) console.log(game.errors.join('\n'));
  if (!pieces.has('clearing')) console.log('the walk ended before the clearing');
  if (!pieces.has('clearing') || slowest < LEAST || opened > LONGEST || game.errors.length) process.exitCode = 1;
} finally {
  await game.close();
}
