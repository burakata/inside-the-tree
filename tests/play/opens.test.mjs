import test from 'node:test';
import assert from 'node:assert/strict';
import { openGame } from './browser.mjs';

// A8 in the scope document: the game makes no request to another site.
test('opens from the file and asks nothing of the internet', async (t) => {
  const g = await openGame(); t.after(g.close);
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  assert.deepEqual(g.errors, []);
  assert.deepEqual(g.requests.map((r) => new URL(r).protocol), ['file:']); // only the file itself
});

for (const [locale, words] of [['en-GB', /could not open/], ['tr-TR', /açılamadı/]]) {
  test(`says so when 3D is not available, ${locale}`, async (t) => {
    const g = await openGame({ no3d: true, locale }); t.after(g.close);
    await g.page.getByText(words).waitFor({ timeout: 20_000 });
    assert.equal(await g.page.locator('html').getAttribute('lang'), locale.slice(0, 2));
  });
}

test('hands its insides to the tests only when asked', async (t) => {
  const g = await openGame(); t.after(g.close);
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  assert.equal(await g.page.evaluate(() => 'GAME' in window), false);
  await g.page.goto(g.page.url() + '?test');
  await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
  assert.equal(await g.page.evaluate(() => 'GAME' in window), true);
});

// Whoever draws with a shader that is not ready waits for it, and one after the other they took half of the opening. Something new
// that is only added to the scene, and not asked for, would bring that back without anybody noticing.
for (const [who, address] of [['one player', ''], ['two players', '?players=2']]) {
  test(`every shader has been asked for before the first picture, ${who}`, async (t) => {
    const g = await openGame({ address, before: () => {
      const { linkProgram } = WebGL2RenderingContext.prototype, next = window.requestAnimationFrame.bind(window);
      let drawing = false;
      window.ASKED = { early: 0, late: 0 };
      WebGL2RenderingContext.prototype.linkProgram = function (program) {
        window.ASKED[drawing ? 'late' : 'early']++;
        return linkProgram.call(this, program);
      };
      window.requestAnimationFrame = (then) => next((now) => {
        drawing = true;
        then(now);
        drawing = false;
      });
    } });
    t.after(g.close);
    await g.page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    const { early, late } = await g.page.evaluate(() => window.ASKED);
    assert.equal(late, 0);
    assert.ok(early > 20, `only ${early} were seen at all`);
  });
}
