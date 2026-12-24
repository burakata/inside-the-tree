// Plays the way through with real keys, from the landing to the clearing: walks, jumps, shines, turns back,
// presses opposite keys, looks round and changes the size of the window. Saves pictures to tmp/play-*.png.
// Fails on any error, or if the clearing is not reached.
import { mkdir } from 'node:fs/promises';
import { openGame } from '../tests/play/browser.mjs';

const EVERY = 6, LIMIT = 75; // seconds between two pictures, and for the whole way

await mkdir('tmp', { recursive: true });
const game = await openGame({ address: '?test', width: 1280, height: 720 }), { page, errors } = game, { keyboard, mouse } = page;
const where = () => page.evaluate(() => window.GAME.view.on?.id);
const say = (what, good = true) => {
  console.log(good ? 'ok  ' : 'FAIL', what);
  if (!good) process.exitCode = 1;
};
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
