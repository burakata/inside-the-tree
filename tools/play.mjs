// Plays the game with real keys and saves pictures to tmp/play-*.png. Fails on any error.
// way: from the landing to the clearing. Walks, jumps, shines, turns back, presses opposite keys, looks round and
//   changes the size of the window.
// wish: finds the three buttons off and on the main way, gives them to the gingerbread child and watches the lights.
//   Looks at the map before, in between and after.
// two: the same with two players. The keys of both are held at once all the way. The robin lights what hangs high, and fetches the
//   third button from its high bough.
// ride: steps into the shell at the clearing and rides down, once with one player and once with two. Opens the map on the way, presses
//   opposite keys, changes the size of the window, hides the page, and rides a second time.
// pads: `wish`, `two` and `ride` with made-up controllers instead of keys.
// `npm run play` plays all, `npm run play wish` only one, `npm run play two pads` only that one with controllers.
import { mkdir } from 'node:fs/promises';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { beside } from '../src/rules/ground.ts';
import { lying } from '../src/rules/wishes.ts';
import { openGame } from '../tests/play/browser.mjs';
import { controller, LEFT, LOW, MENU } from '../tests/play/pads.mjs';

const EVERY = 6, LIMIT = 75; // seconds between two pictures, and for the whole way

const named = process.argv.slice(2), pads = named.includes('pads'), parts = named.filter((part) => part !== 'pads'), wants = (part) => !parts.length || parts.includes(part);
await mkdir('tmp', { recursive: true });
if (!pads && wants('way')) await playTheWay();
for (const withPads of pads ? [true] : named.length ? [false] : [false, true]) {
  if (wants('wish')) await playTheWish('one', withPads);
  if (wants('two')) await playTheWish('two', withPads);
  if (wants('ride')) await Promise.all(['one', 'two'].map((who) => playTheRide(who, withPads)));
}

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

async function playTheWish(who, pads) {
  const { ground, residents, oven, mainLength } = cookieBough, two = who === 'two', things = lying(cookieBough.things, two ? 2 : 1);
  const { page, errors, close } = await openGame({ address: two ? '?test&players=2' : '?test', width: 1280, height: 720, pads }), { down, up, press } = pads ? controllers(page) : keys(page);
  const now = () => page.evaluate(() => ({ ...window.GAME.star.p, yaw: window.GAME.view.yaw + window.GAME.view.look.x, ...window.GAME.progress, watching: window.GAME.watching() }));
  const picture = (name) => page.screenshot({ path: `tmp/play-${pads ? 'pads-' : ''}${two ? 'two-' : ''}${name}.png` });
  const map = async (name) => {
    await press('KeyM');
    await page.waitForTimeout(500);
    await picture(`map-${name}`);
    const opened = await page.locator('.card').isVisible();
    await press('KeyM');
    await page.waitForTimeout(200);
    say(`the map opens and closes, ${name}`, opened && await page.locator('.card').isHidden());
  };
  const shown = (key) => page.evaluate((key) => window.GAME.world.robin.root.getObjectByName(key)?.visible ?? false, key);
  const held = new Set();
  // The second player flies in circles while the first one walks.
  const hold = async (star, robin = two && star.length ? [['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][Math.floor(Date.now() / 600) % 4]] : []) => {
    const keys = [...star, ...robin];
    for (const key of held) if (!keys.includes(key)) { held.delete(key); await up(key); }
    for (const key of keys) if (!held.has(key)) { held.add(key); await down(key); }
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
    say(`${pads ? 'the round buttons are' : 'the Enter key is'} shown beside the robin`, await shown(pads ? 'round' : 'enter'));
    await picture('enter');
    await press('Enter');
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
    await walk(main(5, child - 1));
    await hold([]);
    await page.waitForTimeout(1500);
    await picture('child');
    say('the child is met before any side way', child < Math.min(nearest(twig[0]), nearest(hollow[0])));
    await walk([...main(child, nearest(twig[0])), ...twig, thing('button-snow')]);
    await hold([]);
    await picture('snow');
    if (two) say('and no more once the robin has been flown', !await shown(pads ? 'stick' : 'arrows'));
    say('walking over the snow finds nothing', (await now()).found.length === 0);
    await press('Space', { delay: 250 });
    await page.waitForTimeout(1500);
    say('a jump shakes the snow off the first button', (await now()).open.includes('button-snow'));
    await walk([thing('button-snow')], 1);
    say('it is picked up', (await now()).found.join() === 'button-snow');

    await walk([...twig.reverse(), ...main(nearest(twig[0]), nearest(hollow[0])), ...hollow.filter((p) => p.z > 9 && p.x > 44)]);
    await hold([]);
    await picture('dark');
    await press('KeyE');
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
    await press('KeyE');
    await page.waitForTimeout(200); // the game hears it with its next picture
    say('the child gets its buttons', (await now()).granted.join() === 'buttons');
    for (const second of [3, 5, 7, 9, 11]) {
      await page.waitForTimeout(2000);
      if (two) await press('Enter');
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
    if (pads) say('without one key', await page.evaluate(() => window.KEYS) === 0);
    say('no errors' + errors.map((error) => `\n     ${error}`).join(''), errors.length === 0);
  } finally {
    await close();
  }
}

async function playTheRide(who, pads) {
  const { ride, ground } = cookieBough, two = who === 'two', clearing = ground.pads.find(({ id }) => id === 'clearing').at, name = `${pads ? 'pads-' : ''}${two ? 'two-' : ''}`, tell = (what, good) => say(`${name || 'one-'}ride: ${what}`, good);
  const { page, errors, close } = await openGame({ address: two ? '?test&players=2' : '?test', width: 1280, height: 720, pads }), { down, up, press } = pads ? controllers(page) : keys(page);
  const picture = (what) => page.screenshot({ path: `tmp/play-${name}ride-${what}.png` });
  const now = () => page.evaluate(() => ({ p: { ...window.GAME.star.p }, t: window.GAME.ride.riding?.t ?? null, lean: window.GAME.ride.riding?.lean ?? 0, foot: window.GAME.ride.foot, ...window.GAME.progress }));
  const until = (t) => page.waitForFunction((t) => (window.GAME.ride.riding?.t ?? 99) >= t, t, { timeout: 60_000 });
  // From the middle of the clearing, looking at the shell: forward leads into it.
  const walksIn = async () => {
    await page.evaluate(([p, yaw]) => { Object.assign(window.GAME.star.p, p); window.GAME.view.yaw = yaw; }, [{ ...clearing, y: clearing.y + 0.3 }, Math.atan2(ride.points[0].x - clearing.x, ride.points[0].z - clearing.z)]);
    await page.waitForTimeout(1800);
    await picture('waits');
    await down('KeyW');
    if (await page.evaluate(() => window.GAME.ride.dare !== null)) { // before the first ride the star stops, and sees what the mouse is afraid of
      await page.waitForFunction(() => window.GAME.ride.dare.heard, null, { timeout: 15_000 });
      await picture('asks');
    }
    await page.waitForFunction(() => window.GAME.ride.riding, null, { timeout: 8000 });
    await up('KeyW');
  };
  try {
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    await page.evaluate(() => { // with every picture: how near to the edge the robin has been drawn, 1 being the edge
      const { world, view } = window.GAME, first = world.draw;
      window.EDGE = 0;
      world.draw = (camera) => {
        first(camera);
        const { x, y, z } = world.robin.root.children[0].position.clone().project(view.camera);
        if (window.GAME.ride.riding) window.EDGE = Math.max(window.EDGE, z > 1 ? 9 : Math.max(Math.abs(x), Math.abs(y)));
      };
    });
    await walksIn();
    await page.waitForTimeout(350);
    await picture('hop');
    if (two) await down('ArrowRight');
    await until(2);
    await picture('leans');
    if (two) await up('ArrowRight');
    await down('KeyA');
    const lefts = ride.bulbs.flatMap(({ side }, i) => (side < 0 ? [i] : []));
    await page.waitForFunction((lefts) => window.GAME.ride.riding.lean < -0.9 && window.GAME.progress.garland.some((i) => lefts.includes(i)), lefts, { timeout: 5000 });
    tell('the shell leans to the left, and bulbs come on');
    await picture('left');
    if (!pads) {
      await down('KeyD');
      await page.waitForTimeout(900);
      tell('both keys together lean to neither side', Math.abs((await now()).lean) < 0.1);
      await up('KeyD');
    }
    await up('KeyA');
    await press('KeyM');
    await page.waitForTimeout(400);
    const { t } = await now();
    await picture('map');
    await page.waitForTimeout(700);
    tell('the ride waits while the map is open', (await now()).t === t);
    await press('KeyM');
    await press('KeyE');
    if (two) await press('Enter');
    await until(8);
    await picture('glides');
    await page.setViewportSize({ width: 390, height: 844 });
    await down('KeyD');
    await until(13.4);
    await picture('phone');
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const at of [15, 18, 21, 24]) {
      await until(at);
      await picture(String(Math.floor(at)));
      await up(at % 2 ? 'KeyD' : 'KeyA');
      await down(at % 2 ? 'KeyA' : 'KeyD');
    }
    await until(27);
    await up('KeyA'); // before the end, or the star walks on from the landing at once
    await up('KeyD');
    await picture('27');
    await until(29.6);
    await picture('29');
    await page.waitForFunction(() => !window.GAME.ride.riding, null, { timeout: 60_000 });
    await page.waitForTimeout(900);
    await picture('foot');
    const landed = await now();
    tell('the wish of the mouse has come true, and nothing else', landed.granted.join() === 'mouse' && !landed.found.length);
    tell(`${landed.garland.length} of ${ride.bulbs.length} bulbs are lit`, landed.garland.length > 20);
    const beside = Math.hypot(landed.p.x - ride.to.x, landed.p.y - ride.to.y, landed.p.z - ride.to.z);
    tell(`the star stands on the landing, ${beside.toFixed(2)} m from where it should`, beside < 0.1);
    await down('KeyW');
    await page.waitForTimeout(4200);
    await up('KeyW');
    const gone = await now();
    tell(`it walks on from there, ${Math.round(landed.p.x - gone.p.x)} m`, landed.p.x - gone.p.x > 12 && !gone.foot);
    await walksIn();
    await until(5);
    await picture('again');
    tell('it can be ridden again, and the bulbs have stayed lit', (await now()).garland.length >= landed.garland.length);
    const edge = await page.evaluate(() => window.EDGE);
    tell(`the robin stays in the picture, at most ${edge.toFixed(2)} from its middle`, edge < 1);
    if (pads) tell('without one key', await page.evaluate(() => window.KEYS) === 0);
    tell('no errors' + errors.map((error) => `\n     ${error}`).join(''), errors.length === 0);
  } finally {
    await close();
  }
}

function keys({ keyboard }) {
  return { down: (key) => keyboard.down(key), up: (key) => keyboard.up(key), press: (key, more) => keyboard.press(key, more) };
}

// A controller for each of the two, spoken to like the keyboard: what is said in keys is done with sticks and buttons.
function controllers(page) {
  const star = controller(page, 0), robin = controller(page, 1), held = new Set(), is = (key) => Number(held.has(key));
  const buttons = { Space: [star, LOW], KeyE: [star, LEFT], KeyM: [star, MENU], Enter: [robin, LOW] };
  const tilt = (key) => (key.startsWith('Arrow') ? robin.stick(is('ArrowRight') - is('ArrowLeft'), is('ArrowUp') - is('ArrowDown')) : star.stick(is('KeyD') - is('KeyA'), is('KeyW') - is('KeyS')));
  return {
    down: (key) => { held.add(key); return tilt(key); },
    up: (key) => { held.delete(key); return tilt(key); },
    async press(key, { delay = 0 } = {}) {
      const [it, button] = buttons[key];
      if (!delay) return it.press(button);
      await it.down(button);
      await page.waitForTimeout(delay);
      await it.up(button);
    },
  };
}
