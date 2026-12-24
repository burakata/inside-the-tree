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
