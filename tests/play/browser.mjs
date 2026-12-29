// Opens the built game in the Chrome that is already on the computer, straight from the file.
import { chromium } from 'playwright-core';
import { plugIn } from './pads.mjs';

const GAME = new URL('../../dist/index.html', import.meta.url).href;
// GitHub's machines have no graphics card, so there the picture is drawn by the processor.
const DRAWING = process.platform === 'win32'
  ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export async function openGame({ address = '', width = 640, height = 360, no3d = false, every = 0, pads = false, before = null, locale = 'en-GB' } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: DRAWING });
  const page = await browser.newPage({ viewport: { width, height }, locale });
  const errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  if (no3d) await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  if (before) await page.addInitScript(before); // runs in the page before the game does
  if (pads) await page.addInitScript(plugIn); // made-up controllers, see pads.mjs
  // As on a slow computer: for the game, `every` seconds go by from one picture to the next. A test can change `EVERY` on its way.
  if (every) await page.addInitScript((every) => {
    const next = window.requestAnimationFrame.bind(window);
    window.EVERY = every;
    let last = 0, clock = performance.now();
    window.requestAnimationFrame = (then) => next((now) => {
      if (now !== last) [last, clock] = [now, clock + window.EVERY * 1000];
      then(clock);
    });
  }, every);
  // Without this a missing build would leave the browser open and the tests would hang.
  try { await page.goto(GAME + address); } catch (e) { await browser.close(); throw e; }
  return { page, errors, requests, close: () => browser.close() };
}
