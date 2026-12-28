import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { beside } from '../../src/rules/ground.ts';
import { lying } from '../../src/rules/wishes.ts';
import { openGame } from './browser.mjs';

const { ground, things, mainLength, ride } = cookieBough, ids = things.map((thing) => thing.id);

async function open(t, address) {
  const g = await openGame({ address }); t.after(g.close);
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  return g;
}

// Puts the star somewhere, with what it has found.
const put = (page, p, found = []) => page.evaluate(([p, found]) => {
  Object.assign(window.GAME.star.p, p);
  window.GAME.progress.found.push(...found);
}, [p, found]);

// The game goes on with every picture, but only one in ten is drawn: GitHub's machine takes a second for one.
const hurry = (page) => page.evaluate(() => {
  const { world } = window.GAME, first = world.draw;
  let steps = 0;
  world.draw = (camera) => (steps++ % 10 ? camera.updateMatrixWorld() : first(camera)); // drawing does this
});
const steps = (page, n) => page.evaluate((n) => new Promise((then) => { const next = () => (n-- ? requestAnimationFrame(next) : then()); next(); }), n);

// How far from the middle of the picture the bird has been drawn, 1 being the edge. Looked at with every picture.
const watch = (page) => page.evaluate(() => {
  const { world, view } = window.GAME, bird = world.robin.root.children[0].position, seen = window.SEEN = { x: 0, y: 0, times: 0 };
  const look = () => {
    const { x, y, z } = bird.clone().project(view.camera);
    if (z < 1) [seen.x, seen.y, seen.times] = [Math.max(seen.x, Math.abs(x)), Math.max(seen.y, Math.abs(y)), seen.times + 1];
    else seen.x = 9; // behind the eye
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
// Which picture of a key is to be seen: the robin's own two, and the star's E.
const keysShown = (page) => page.evaluate(() => {
  const { root } = window.GAME.world.robin;
  return [...['arrows', 'enter'].filter((name) => root.getObjectByName(name)?.visible), ...(root.children[2].visible ? ['e'] : [])];
});
const sparks = (page) => page.evaluate(() => window.GAME.world.robin.root.children[1].visible);

for (const [who, address] of [['alone', '?test'], ['with two players', '?test&players=2']]) {
  test(`the robin is in the picture all the time, ${who}`, async (t) => {
    const { page, errors } = await open(t, address), { keyboard } = page;
    await put(page, beside(ground, 90, 0).p);
    await page.waitForTimeout(1500);
    await watch(page);
    for (const keys of [['KeyW', 'ArrowRight'], ['KeyW', 'ArrowDown'], ['KeyS', 'ArrowLeft'], ['KeyA', 'ArrowUp']]) {
      const before = await page.evaluate(() => window.SEEN.times);
      for (const key of keys) await keyboard.down(key);
      await page.waitForTimeout(2000);
      await keyboard.press('Enter');
      await page.waitForFunction((before) => window.SEEN.times > before + 6, before, { timeout: 60_000 }); // GitHub's machine draws about one picture a second
      for (const key of keys) await keyboard.up(key);
    }
    const { x, y } = await page.evaluate(() => window.SEEN);
    assert.ok(x < 0.95 && y < 0.95, `it has been at ${x.toFixed(2)}, ${y.toFixed(2)}`);
    assert.deepEqual(errors, []);
  });
}

test('the robin lands on the hat, however long a picture takes', async (t) => {
  const g = await openGame({ address: '?test', every: 1 }); t.after(g.close);
  const { page, errors } = g;
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  await put(page, beside(ground, 90, 0).p);
  await page.evaluate(() => new Promise((then) => requestAnimationFrame(() => requestAnimationFrame(then)))); // the view follows the star there with the next picture
  await watch(page);
  await page.evaluate(() => { window.GAME.hint.quiet = 0; }); // or it would soon be off to show the way
  await page.keyboard.press('KeyW', { delay: 100 });
  await page.waitForFunction(() => window.SEEN.times > 15, null, { timeout: 60_000 });
  const off = await page.evaluate(() => {
    const { world, view } = window.GAME, [bird, hat] = [world.robin.root.children[0].position, world.hat].map((p) => p.clone().project(view.camera));
    return Math.hypot(bird.x - hat.x, bird.y - hat.y); // on the picture, because it is drawn nearer to the eye than it is
  });
  assert.ok(off < 0.2, `it is ${off.toFixed(2)} from the hat`);
  const { x, y } = await page.evaluate(() => window.SEEN);
  assert.ok(x < 0.95 && y < 0.95, `it has been at ${x.toFixed(2)}, ${y.toFixed(2)}`);
  assert.deepEqual(errors, []);
});

test('the robin stays in the picture while it shows a way back and the star walks on', async (t) => {
  const { page, errors } = await open(t, '?test'), { keyboard } = page;
  await put(page, beside(ground, 280, 0).p);
  await page.waitForTimeout(1500);
  await watch(page);
  await keyboard.down('KeyW');
  await page.waitForFunction(() => window.GAME.progress.found.length === 1, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.GAME.world.robin.root.children[1].visible, null, { timeout: 30_000 });
  await page.waitForTimeout(5000);
  await keyboard.up('KeyW');
  const { x, y } = await page.evaluate(() => window.SEEN);
  assert.ok(x < 0.95 && y < 0.95, `it has been at ${x.toFixed(2)}, ${y.toFixed(2)}`);
  assert.deepEqual(errors, []);
});

test('two players do not get into each other\'s keys', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  const now = () => page.evaluate(() => ({ star: { ...window.GAME.star.p }, shine: window.GAME.star.shine, robin: { ...window.GAME.robin } }));
  const before = await now();
  await keyboard.down('ArrowLeft');
  await page.waitForFunction(() => window.GAME.robin.x < -0.5, null, { timeout: 30_000 });
  await keyboard.press('Enter');
  await page.waitForTimeout(500);
  await keyboard.up('ArrowLeft');
  const after = await now();
  assert.ok(Math.hypot(after.star.x - before.star.x, after.star.z - before.star.z) < 0.01, 'the arrows walked the star');
  assert.equal(after.shine, 0);
  await keyboard.down('KeyW');
  await page.waitForFunction(({ x, z }) => Math.hypot(window.GAME.star.p.x - x, window.GAME.star.p.z - z) > 2, after.star, { timeout: 30_000 });
  await keyboard.up('KeyW');
  assert.deepEqual(errors, []);
});

test('what hangs high is dark until the robin flies into it, and stays lit', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  const pictures = (n) => page.evaluate((n) => new Promise((then) => { const next = () => (n-- ? requestAnimationFrame(next) : then()); next(); }), n);
  const rung = () => page.evaluate(() => [...window.GAME.progress.rung]);
  await pictures(8);
  assert.deepEqual(await rung(), [], 'something lit up before anybody pressed a key');
  await keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.GAME.progress.rung.length > 0, null, { timeout: 60_000 });
  await keyboard.up('ArrowRight');
  const lit = await rung();
  await keyboard.down('ArrowLeft');
  await page.waitForFunction(() => window.GAME.robin.x < 0, null, { timeout: 60_000 });
  await keyboard.up('ArrowLeft');
  assert.deepEqual((await rung()).slice(0, lit.length), lit);
  assert.deepEqual(errors, []);
});

test('the arrows are shown beside the robin until it has been flown a little', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  await page.waitForFunction(() => window.GAME.world.robin.root.getObjectByName('arrows').visible, null, { timeout: 30_000 });
  assert.deepEqual(await keysShown(page), ['arrows']);
  await keyboard.down('ArrowLeft');
  await page.waitForFunction(() => !window.GAME.world.robin.root.getObjectByName('arrows').visible, null, { timeout: 60_000 });
  await keyboard.up('ArrowLeft');
  assert.deepEqual(errors, []);
});

test('alone, none of the robin\'s keys are shown', async (t) => {
  const { page } = await open(t, '?test');
  await page.waitForTimeout(500);
  assert.deepEqual(await keysShown(page), []);
});

test('at the button in the dark E is shown and not Enter, and Enter once the star has shone', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  const cone = things.find((thing) => thing.cover === 'dark'), off = (p) => Math.hypot(p.x - cone.at.x, p.z - cone.at.z);
  await page.evaluate(() => { window.GAME.robin.flown = 9; });
  await put(page, ground.ways.find((way) => way.id === 'hollow').points.find((p) => off(p) > 3 && off(p) < 4.5));
  await page.waitForTimeout(1500);
  // Held at the thing, wherever the view turns.
  await page.evaluate(({ x, y, z }) => {
    const { robin, view } = window.GAME;
    const hold = () => { const p = view.camera.position.clone().set(x, y + 2.4, z).project(view.camera); if (!robin.errand && !robin.carries) [robin.x, robin.y] = [p.x, p.y]; requestAnimationFrame(hold); };
    hold();
  }, cone.at);
  await keyboard.press('Enter');
  // It has been there and shows the way with its sparks. E may come before that, for whoever waits, and pressed too early it opens the cone while the robin is still flying there.
  await page.waitForFunction(() => window.GAME.world.robin.asks && !window.GAME.robin.errand && window.GAME.world.robin.root.children[1].visible, null, { timeout: 30_000 });
  await page.waitForFunction(() => window.GAME.world.robin.root.children[2].visible, null, { timeout: 30_000 });
  assert.deepEqual(await keysShown(page), ['e']);
  await keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.world.robin.root.getObjectByName('enter').visible, null, { timeout: 30_000 });
  await page.waitForFunction(() => !window.GAME.world.robin.root.children[2].visible, null, { timeout: 30_000 });
  assert.deepEqual(errors, []);
});

for (const [who, address] of [['alone', '?test'], ['with two players', '?test&players=2']]) {
  test(`whoever waits at the pine cone is soon shown E, ${who}`, async (t) => {
    const g = await openGame({ address, every: 0.2 }); t.after(g.close); // seconds of the game from one picture to the next
    const { page, errors } = g, cone = things.find((thing) => thing.cover === 'dark');
    const goesBy = (seconds) => page.evaluate((n) => new Promise((then) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : then()); next(); }), seconds / 0.2);
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    await put(page, ground.ways.find((way) => way.id === 'hollow').points.find((p) => Math.hypot(p.x - cone.at.x, p.z - cone.at.z) < 4));
    await page.evaluate(() => { window.GAME.hint.quiet = 0; window.GAME.robin && (window.GAME.robin.flown = 9); }); // so that it is not the hint that comes after 20 seconds
    await goesBy(1.4);
    assert.deepEqual(await keysShown(page), [], 'shown to somebody who has only just come');
    await goesBy(3.6);
    assert.deepEqual(await keysShown(page), ['e']);
    await page.keyboard.down('KeyE');
    await goesBy(1);
    await page.keyboard.up('KeyE');
    assert.ok(await page.evaluate((id) => window.GAME.progress.open.includes(id), cone.id));
    assert.ok(!(await keysShown(page)).includes('e'), 'shown when it does nothing any more');
    assert.deepEqual(errors, []);
  });
}

test('the robin fetches the button from the high bough', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  const { id, at } = lying(things, 2).find((thing) => thing.high);
  await put(page, beside(ground, 288, 0).p);
  const held = new Set(), since = Date.now();
  while (Date.now() - since < 90_000) {
    const { x, y, on } = await page.evaluate(({ x, y, z }) => {
      const { robin, view } = window.GAME, p = view.camera.position.clone().set(x, y, z).project(view.camera);
      return { x: p.x - robin.x, y: p.y - robin.y, on: view.on?.id };
    }, at);
    if (on && Math.hypot(x, y) < 0.15) break;
    const keys = [...(Math.abs(x) > 0.08 ? [x > 0 ? 'ArrowRight' : 'ArrowLeft'] : []), ...(Math.abs(y) > 0.08 ? [y > 0 ? 'ArrowUp' : 'ArrowDown'] : [])];
    for (const key of held) if (!keys.includes(key)) { held.delete(key); await keyboard.up(key); }
    for (const key of keys) if (!held.has(key)) { held.add(key); await keyboard.down(key); }
    await page.waitForTimeout(30);
  }
  for (const key of held) await keyboard.up(key);
  await page.waitForFunction(() => window.GAME.world.robin.root.getObjectByName('enter').visible, null, { timeout: 30_000 }); // the key is shown
  await keyboard.press('NumpadEnter'); // and the other one like it will do
  await page.waitForFunction((id) => window.GAME.progress.found.includes(id), id, { timeout: 60_000 });
  assert.deepEqual(errors, []);
});

test('once sent it fetches the button, also when the view is turned far away meanwhile', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard, mouse } = page, { id, at } = lying(things, 2).find((thing) => thing.high);
  await hurry(page);
  await put(page, beside(ground, 288, 0).p);
  await steps(page, 60);
  await page.evaluate(({ x, y, z }) => { // it hovers beside the button until it is sent
    const { robin, view } = window.GAME;
    const hold = () => { if (robin.errand || robin.carries) return; const p = view.camera.position.clone().set(x, y, z).project(view.camera); [robin.x, robin.y] = [p.x, p.y]; requestAnimationFrame(hold); };
    hold();
  }, at);
  await page.waitForFunction(() => window.GAME.world.robin.root.getObjectByName('enter').visible, null, { timeout: 30_000 });
  await mouse.move(620, 180);
  await mouse.down();
  await keyboard.press('Enter');
  await page.waitForFunction(() => window.GAME.robin.errand, null, { timeout: 30_000 });
  await mouse.move(20, 180, { steps: 3 }); // 600 to the left
  const gone = await page.evaluate(({ x, y, z }) => { const { view } = window.GAME; view.camera.updateMatrixWorld(); const p = view.camera.position.clone().set(x, y, z).project(view.camera); return { turned: Math.abs(view.look.x), x: p.x }; }, at);
  await mouse.up();
  await page.waitForFunction((id) => window.GAME.progress.found.includes(id), id, { timeout: 60_000 });
  assert.ok(gone.turned > 1.2, `the view has only been turned by ${gone.turned.toFixed(2)}`);
  assert.deepEqual(errors, []);
});

test('in every window the whole robin is seen beside the button of the map, and nothing lies over what the child or the mouse asks for', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  // In half heights of the picture, from its middle: the bird, its paper with the arrows, the child with its bubble, and the button.
  const boxes = () => page.evaluate(() => new Promise((then) => requestAnimationFrame(() => {
    const { world, view: { camera } } = window.GAME, [bird] = world.robin.root.children, note = world.robin.root.getObjectByName('arrows'), all = [];
    bird.traverse(({ geometry, matrixWorld }) => {
      const at = geometry?.attributes.position;
      for (let i = 0; i < (at?.count ?? 0); i += 3) all.push(camera.position.clone().fromBufferAttribute(at, i).applyMatrix4(matrixWorld).project(camera));
    });
    const xs = all.map(({ x }) => x * camera.aspect), ys = all.map(({ y }) => y), foot = note.position.clone().project(camera), eye = camera.position.clone().sub(note.position).dot(camera.getWorldDirection(camera.position.clone())) * -1;
    const wide = note.scale.x / (eye * Math.tan(camera.fov * Math.PI / 360)), { left, bottom } = document.querySelector('.round').getBoundingClientRect();
    then({
      aspect: camera.aspect, asks: world.asks(camera),
      bird: { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) },
      paper: note.visible && { left: foot.x * camera.aspect - wide / 2, right: foot.x * camera.aspect + wide / 2, low: foot.y, high: foot.y + wide * 304 / 512 },
      button: { left: (2 * left - innerWidth) / innerHeight, right: camera.aspect, low: 1 - 2 * bottom / innerHeight, high: 1 },
    });
  })));
  const over = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.high, b.high) - Math.max(a.low, b.low));
  await hurry(page);
  const [top] = ride.points, { at } = ground.pads.find(({ id }) => id === 'clearing'), part = 4.5 / Math.hypot(top.x - at.x, top.z - at.z);
  const shell = { p: { x: top.x + (at.x - top.x) * part, y: at.y, z: top.z + (at.z - top.z) * part }, yaw: Math.atan2(top.x - at.x, top.z - at.z) };
  for (const [who, { p, yaw }] of Object.entries({ child: beside(ground, 24, 0), mouse: shell })) for (const [width, height] of [[1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await put(page, p);
    await page.evaluate((yaw) => { Object.assign(window.GAME.robin, { x: 0.2, y: 0.4 }); window.GAME.view.yaw = yaw ?? window.GAME.view.yaw; }, yaw);
    await steps(page, 120);
    const { bird, paper, asks } = await boxes(), all = (asks.right - asks.left) * (asks.high - asks.low);
    assert.ok(paper, `no arrows, ${width} by ${height}`);
    assert.ok(over(paper, asks) < 0.01 * all && over(bird, asks) < 0.01 * all, `the paper or the robin lies over the bubble of the ${who}, ${width} by ${height}`);
  }
  await put(page, beside(ground, 90, 0).p);
  for (const [width, height] of [[1280, 720], [390, 844], [736, 414]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { Object.assign(window.GAME.robin, { x: 0, y: 0 }); });
    for (const key of ['ArrowUp', 'ArrowRight']) await keyboard.down(key);
    await steps(page, 120); // as far as it goes
    const { aspect, bird, button } = await boxes(), where = `${width} by ${height}: ${JSON.stringify({ bird, button })}`;
    for (const key of ['ArrowUp', 'ArrowRight']) await keyboard.up(key);
    assert.ok(bird.right > 0.4 * aspect && bird.right <= aspect && bird.high <= 1, `outside, ${where}`);
    assert.equal(over(bird, button), 0, `behind the button, ${where}`);
  }
  assert.deepEqual(errors, []);
});

test('the robin\'s key does not end the scene of the wish', async (t) => {
  const { page, errors } = await open(t, '?test&players=2'), { keyboard } = page;
  await put(page, beside(ground, 26, 0).p, ids);
  await keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.watching(), null, { timeout: 30_000 });
  // Until the child has reached its oven and the lights run on from there, long after it could have been ended.
  while (await page.evaluate(() => window.GAME.front()) < cookieBough.oven.from) {
    await keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.ok(await page.evaluate(() => window.GAME.watching()), 'Enter ended it');
  }
  assert.deepEqual(errors, []);
});

test('what comes next is shown at once, but not while the view is with the child', async (t) => {
  const { page, errors } = await open(t, '?test'), { keyboard } = page;
  await put(page, beside(ground, 26, 0).p);
  await page.waitForTimeout(500);
  assert.equal(await sparks(page), false);
  await put(page, beside(ground, 26, 0).p, ids);
  await page.waitForFunction(() => window.GAME.world.robin.asks, null, { timeout: 30_000 });
  assert.equal(await sparks(page), true);

  await keyboard.press('KeyE');
  await page.waitForFunction(() => window.GAME.watching(), null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => window.GAME.world.robin.asks), false);
  await page.evaluate(() => { window.EARLY = window.GAME.world.robin; const { lead } = window.EARLY; window.EARLY.lead = (...all) => { window.LED = window.GAME.watching() ? 'early' : 'in time'; lead(...all); }; });
  await page.waitForFunction(() => window.LED, null, { timeout: 90_000 });
  assert.equal(await page.evaluate(() => window.LED), 'in time');

  // At the top there is nothing left to go to.
  await put(page, beside(ground, mainLength, 0).p);
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.LED = null; window.GAME.hint.quiet = 19.9; });
  await page.waitForFunction(() => window.GAME.hint.quiet < 19, null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => window.LED), null);
  assert.deepEqual(errors, []);
});

test('the robin waits while the map is open', async (t) => {
  const { page } = await open(t, '?test&players=2'), { keyboard } = page;
  await keyboard.down('ArrowLeft');
  await page.waitForFunction(() => window.GAME.robin.x < 0, null, { timeout: 30_000 });
  await keyboard.press('KeyM');
  await page.locator('.card').waitFor({ timeout: 30_000 });
  const before = await page.evaluate(() => ({ ...window.GAME.robin }));
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => ({ ...window.GAME.robin })), before);
});

test('nothing stands before the key that helps, not even a cane', async (t) => {
  const { page } = await open(t, '?test');
  // As somebody who comes back down from the bakery: the view is on the other side of the star.
  await put(page, beside(ground, 24, 1).p, ids);
  await page.evaluate(() => { const { view } = window.GAME; [view.yaw, view.back] = [view.yaw + Math.PI, true]; });
  await page.waitForTimeout(1500);
  await put(page, beside(ground, 24.5, 1).p); // there a cane stands between the eye and the key
  await page.waitForFunction(() => window.GAME.world.robin.asks, null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  const middle = await page.evaluate(() => {
    const { world, view } = window.GAME, note = world.robin.root.children[2], p = note.position.clone();
    p.y += note.scale.x * 0.35;
    p.project(view.camera);
    return { x: (p.x + 1) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 };
  });
  const picture = (await page.screenshot({ clip: { x: middle.x - 24, y: middle.y - 12, width: 48, height: 24 } })).toString('base64');
  const paper = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const pen = Object.assign(document.createElement('canvas'), { width: 48, height: 24 }).getContext('2d');
    pen.drawImage(image, 0, 0);
    const dots = Array.from({ length: 48 * 24 }, (_, i) => pen.getImageData(i % 48, Math.floor(i / 48), 1, 1).data);
    return dots.filter(([r, g, b]) => r > 170 && g > 150 && b > 110).length / dots.length;
  }, picture);
  assert.ok(paper > 0.8, `only ${Math.round(paper * 100)}% of it is to be seen`);
});

test('at the snow E helps, and the robin does not stand before the star', async (t) => {
  const { page, errors } = await open(t, '?test'), { keyboard } = page;
  const heap = things.find((thing) => thing.cover === 'snow'), off = (p) => Math.hypot(p.x - heap.at.x, p.z - heap.at.z);
  // With the snow between the star and the eye, as Burak stood when nothing seemed to help.
  await put(page, ground.ways.find((way) => way.id === 'snow-twig').points.findLast((p) => off(p) > 1.9 && off(p) < 2.6), ids.filter((id) => id !== heap.id));
  await page.waitForTimeout(800);
  await page.evaluate(() => { const { view } = window.GAME; [view.yaw, view.back] = [view.yaw + Math.PI, !view.back]; });
  await page.waitForFunction(() => window.GAME.world.robin.asks, null, { timeout: 30_000 });
  await page.waitForTimeout(3000);
  const apart = await page.evaluate(() => {
    const { world, view, star } = window.GAME, bird = world.robin.root.children[0].position.clone(), middle = bird.clone().set(star.p.x, star.p.y + 1, star.p.z);
    for (const p of [bird, middle]) p.project(view.camera);
    return { x: Math.abs(bird.x - middle.x) * view.camera.aspect, y: Math.abs(bird.y - middle.y) }; // both in half heights of the picture
  });
  assert.ok(apart.x > 0.3 || apart.y > 0.4, `only ${apart.x.toFixed(2)} beside and ${apart.y.toFixed(2)} above it`);
  await keyboard.press('KeyE');
  await page.waitForFunction((id) => window.GAME.progress.open.includes(id), heap.id, { timeout: 30_000 });
  assert.deepEqual(errors, []);
});
