import test from 'node:test';
import assert from 'node:assert/strict';
import { letGo, newPads, stepPads, type Does, type Pad, type Pads } from '../../src/rules/pads.ts';

const LOW = 0, RIGHT = 1, LEFT = 2, TOP = 3, SHOULDER = 4, MENU = 9, UP = 12, DOWN = 13, WEST = 14, EAST = 15;
const REST: Does = {
  walk: { x: 0, y: 0 }, look: { x: 0, y: 0 }, low: false, round: false, menu: false, holds: false, used: false, there: false,
};
const IDLE: Does = { ...REST, there: true };

const pad = (index: number, down: number[] = [], axes: number[] = [0, 0, 0, 0], id = 'pad'): Pad =>
  ({ index, id, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) });
const one = (p: Pads, ...shown: Pad[]) => stepPads(p, shown, 1, true)[0];
const two = (p: Pads, ...shown: Pad[]) => stepPads(p, shown, 2, true);
const close = (got: { x: number; y: number }, x: number, y: number) =>
  assert.ok(Math.abs(got.x - x) < 1e-6 && Math.abs(got.y - y) < 1e-6, `tilted ${got.x}, ${got.y}, not ${x}, ${y}`);
// Which player each controller moves: the star is pushed right by 'S', the robin by 'R'.
const whose = (got: [Does, Does]) => got.map((d) => (d.there ? d.walk.x : null));
const lean = (index: number, x: number, id = 'pad', down: number[] = []) => pad(index, down, [x, 0], id);
// Two controllers that have been claimed: the star's at 0, the robin's at 1.
function paired(first = 'pad', second = 'pad'): Pads {
  const p = newPads();
  two(p, pad(0, [LOW], [0, 0], first));
  two(p, pad(0, [], [0, 0], first), pad(1, [LOW], [0, 0], second));
  return p;
}

test('with no controller, and with nothing on it touched, everything is at rest', () => {
  assert.deepEqual(stepPads(newPads(), [], 1, true), [REST, REST]);
  assert.deepEqual(stepPads(newPads(), [], 2, true), [REST, REST]);
  assert.deepEqual(one(newPads(), pad(0)), IDLE);
  assert.deepEqual(one(newPads(), { index: 0, id: 'bare', axes: [], buttons: [] }), IDLE);
});

test('a stick has a dead middle, grows evenly and is full before its end', () => {
  const walk = (x: number, y = 0) => one(newPads(), pad(0, [], [x, y])).walk;
  close(walk(0.265), 0, 0); // as far off the middle as a worn stick may rest
  // Each axis alone is inside the dead middle, the tilt as a whole is just outside it.
  const just = (Math.hypot(0.2, 0.2) - 0.27) / 0.63 * Math.SQRT1_2;
  close(walk(0.2, 0.2), just, -just);
  close(walk(0.585), 0.5, 0);
  close(walk(-0.585), -0.5, 0);
  close(walk(0.9), 1, 0);
  close(walk(1), 1, 0);
  close(walk(1, 1), Math.SQRT1_2, -Math.SQRT1_2);
});

test('pushing a stick forward is up, and the right stick looks round', () => {
  const d = one(newPads(), pad(0, [], [0, -1, 0.3, 0.4]));
  close(d.walk, 0, 1);
  close(d.look, 0.6 * 0.23 / 0.63, -0.8 * 0.23 / 0.63);
  assert.equal(d.used, true);
});

test('the cross walks fully, also on a slant, and wins over the stick', () => {
  const walk = (down: number[]) => one(newPads(), pad(0, down, [-1, 0])).walk;
  close(walk([UP]), 0, 1);
  close(walk([DOWN]), 0, -1);
  close(walk([WEST]), -1, 0);
  close(walk([EAST]), 1, 0);
  close(walk([UP, EAST]), Math.SQRT1_2, Math.SQRT1_2);
  close(walk([WEST, EAST]), 0, 0);
  close(walk([]), -1, 0);
});

test('one press counts once, and the lowest is held until it is up', () => {
  const p = newPads(), seen = (down: number[]) => {
    const d = one(p, pad(0, down));
    return [d.low, d.holds, d.used];
  };
  assert.deepEqual(seen([LOW]), [true, true, true]);
  assert.deepEqual(seen([LOW]), [false, true, true]);
  assert.deepEqual(seen([LOW]), [false, true, true]);
  assert.deepEqual(seen([]), [false, false, false]);
  assert.deepEqual(seen([LOW]), [true, true, true]);
});

test('each button says what it is', () => {
  const press = (button: number) => {
    const d = one(newPads(), pad(0, [button]));
    return [d.low, d.round, d.menu, d.holds, d.used];
  };
  assert.deepEqual(press(LOW), [true, false, false, true, true]);
  for (const b of [RIGHT, LEFT, TOP]) assert.deepEqual(press(b), [false, true, false, false, true]);
  assert.deepEqual(press(MENU), [false, false, true, false, true]);
  assert.deepEqual(press(SHOULDER), [false, false, false, false, true]);
});

test('after letting go, what is down counts for nothing until pressed again', () => {
  const p = newPads();
  one(p, pad(0, [LOW]));
  letGo(p);
  let d = one(p, pad(0, [LOW, RIGHT, MENU], [1, 0]));
  assert.deepEqual([d.low, d.round, d.menu, d.holds], [false, false, false, false]);
  close(d.walk, 1, 0);
  d = one(p, pad(0, [LOW, RIGHT, UP]));
  assert.deepEqual([d.low, d.round, d.holds], [false, false, false]);
  close(d.walk, 0, 1);
  one(p, pad(0));
  d = one(p, pad(0, [LOW, RIGHT]));
  assert.deepEqual([d.low, d.round, d.holds], [true, true, true]);
});

test('without the focus nobody does anything, and nothing pressed meanwhile counts later', () => {
  for (const players of [1, 2] as const) {
    const p = paired();
    const both = [pad(0, [LOW], [1, 0, 1, 0]), pad(1, [UP, MENU])];
    assert.deepEqual(stepPads(p, both, players, false), [IDLE, players === 2 ? IDLE : REST]);
    const [star, robin] = stepPads(p, both, players, true);
    assert.deepEqual([star.low, star.holds, star.menu, robin.menu], [false, false, false, false]);
    close(star.walk, 1, 0);
  }
  const p = newPads();
  one(p, pad(0, [LOW]));
  stepPads(p, [pad(0, [LOW])], 1, false);
  assert.equal(one(p, pad(0, [LOW])).holds, false);
});

test('without the focus a controller is not claimed', () => {
  const p = newPads();
  stepPads(p, [pad(0, [LOW], [1, 0])], 2, false);
  assert.deepEqual(two(p, pad(0, [LOW])), [REST, REST]);
});

test('one player has all the controllers: the longer tilt wins and every press counts', () => {
  const p = newPads();
  const [star, robin] = stepPads(p, [pad(0, [LOW], [0.55, 0, 0, -1]), pad(1, [RIGHT, MENU], [-1, 0, 0.55, 0]), pad(2)], 1, true);
  close(star.walk, -1, 0);
  close(star.look, 0, 1);
  assert.deepEqual([star.low, star.round, star.menu, star.holds, star.used, star.there], [true, true, true, true, true, true]);
  assert.deepEqual(robin, REST);
});

test('a controller is nobody\'s until it is used, and that use already counts', () => {
  const p = newPads();
  assert.deepEqual(two(p, lean(0, 0.5), pad(1)), [REST, REST]);
  const [star, robin] = two(p, pad(0), pad(1, [LOW]));
  assert.deepEqual([star.low, star.holds, robin], [true, true, REST]);
  const [, second] = two(p, lean(0, 0.51), pad(1));
  assert.equal(second.there, true);
  assert.ok(second.walk.x > 0.3);
});

test('a press claims before a tilt, then the lower index, and a third controller does nothing', () => {
  const pressed = two(newPads(), lean(0, 1), lean(1, -1, 'pad', [LOW]), pad(2, [RIGHT]));
  assert.deepEqual(whose(pressed), [-1, 0]);
  assert.deepEqual([pressed[0].low, pressed[1].round], [true, true]);
  const p = newPads();
  assert.deepEqual(whose(two(p, lean(2, 1), lean(1, -1), lean(0, 0.7))).map((x) => Math.sign(x!)), [1, -1]);
  assert.ok(two(p, lean(0, 0.7), lean(1, -1), lean(2, 1))[0].walk.x > 0);
  const third = two(p, pad(0), pad(1), pad(2, [LOW, MENU], [1, 0]));
  assert.deepEqual(third, [IDLE, IDLE]);
});

test('a controller that is gone leaves its player at rest at once', () => {
  const p = paired();
  two(p, lean(0, 1, 'pad', [LOW]), lean(1, 1, 'pad', [LOW]));
  const [star, robin] = two(p, lean(1, 1, 'pad', [LOW]));
  assert.deepEqual(star, REST);
  close(robin.walk, 1, 0);
  assert.deepEqual(two(p), [REST, REST]);
});

test('it comes back to its player, also with a stick held and no press', () => {
  const p = paired();
  two(p, pad(0));
  const robin = two(p, pad(0), lean(1, 0.3));
  assert.ok(robin[1].walk.x > 0 && robin[0].walk.x === 0);
  two(p, pad(1));
  const star = two(p, lean(0, 0.4), pad(1));
  assert.ok(star[0].walk.x > 0 && star[1].walk.x === 0);
});

test('a new controller goes to the player whose own had the same id', () => {
  const p = paired('A', 'B');
  two(p);
  assert.deepEqual(whose(two(p, lean(5, 1, 'B'))), [null, 1]);
});

test('the same index and id come before the same id', () => {
  const p = paired();
  two(p);
  assert.deepEqual(whose(two(p, lean(1, 1, 'pad', [LOW]))), [null, 1]);
});

test('the only controller there is the star\'s, also when it comes back under another name, as with its cable', () => {
  const p = newPads();
  two(p, pad(0, [LOW], [0, 0], 'by air'));
  two(p);
  assert.deepEqual(whose(two(p, lean(0, 1, 'by cable'))), [1, null]);
});

test('a controller whose place has been taken goes to the player who has none', () => {
  const p = newPads();
  two(p, pad(0, [LOW], [0, 0], 'A'));
  two(p, lean(1, 1, 'C'));
  assert.deepEqual(whose(two(p, lean(0, 0.5, 'A', [LOW]), lean(1, 1, 'C'))).map(Boolean), [true, true]);
  assert.equal(whose(two(p, pad(0, [], [0, 0], 'A'), lean(1, 1, 'C')))[0], 1);
});

test('a new controller takes a gone player\'s place, the star\'s first', () => {
  const p = paired('A', 'B');
  two(p);
  assert.deepEqual(two(p, lean(3, 0.3, 'C')), [REST, REST]);
  assert.deepEqual(whose(two(p, lean(3, 1, 'C'))), [1, null]);
  const q = paired('A', 'B');
  assert.deepEqual(whose(two(q, pad(0, [], [0, 0], 'A'), lean(3, 1, 'C'))), [0, 1]);
});

test('another controller at the same index is not taken for the one that was there', () => {
  const p = paired('A', 'B');
  assert.deepEqual(two(p, pad(0, [], [0.3, 0], 'C'), pad(1, [], [0, 0], 'B')), [REST, IDLE]);
});

test('a button that is down when a controller comes back is a press', () => {
  const p = newPads();
  one(p, pad(0, [LOW]));
  one(p);
  assert.equal(one(p, pad(0, [LOW])).low, true);
  letGo(p);
  one(p);
  assert.equal(one(p, pad(0, [LOW])).low, true);
});

test('one player leaves nobody owning a controller', () => {
  const p = newPads();
  one(p, pad(0, [LOW], [0, 0], 'A'));
  assert.deepEqual(two(p, pad(0, [LOW], [0, 0], 'A')), [REST, REST]);
});
