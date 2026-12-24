// Opens the built game in the Chrome that is already on the computer, straight from the file.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const GAME = pathToFileURL(new URL('../../dist/index.html', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')).href;
// GitHub's machines have no graphics card, so there the picture is drawn by the processor.
const DRAWING = process.platform === 'win32'
  ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export async function openGame({ address = '', width = 640, height = 360, no3d = false, locale = 'en-GB' } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: DRAWING });
  const page = await browser.newPage({ viewport: { width, height }, locale });
  const errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  if (no3d) await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  // Without this a missing build would leave the browser open and the tests would hang.
  try { await page.goto(GAME + address); } catch (e) { await browser.close(); throw e; }
  return { page, errors, requests, close: () => browser.close() };
}
