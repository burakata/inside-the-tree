// The ride as the game puts it together, without a picture and without sound: stepping in, coming down, and doing it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, follow, settle } from '../src/draw/view.ts';
import type { World } from '../src/draw/world.ts';
import { cookieBough } from '../src/places/cookie-bough.ts';
import { newStar } from '../src/rules/star.ts';
import { fresh, type Progress } from '../src/rules/wishes.ts';
import type { Sound } from '../src/sound/notes.ts';

Object.assign(globalThis, { window: { matchMedia: () => ({ matches: false }) } });
const { createSledge } = await import('../src/sledge.ts');

const { ground, ride } = cookieBough, [top] = ride.points, STEP = 1 / 30;
const STILL = { walk: { x: 0, y: 0 }, jump: false, floats: false, act: false, pad: false };

function begin(progress: Progress = fresh(), place = cookieBough) {
  const star = newStar(top!), view = createView(), world = { roll: () => 0, rush: { value: 0 } } as unknown as World;
  const sledge = createSledge({ place, star, progress, view, world, sound: new Proxy({}, { get: () => () => {} }) as Sound });
  settle(view, ground, star);
  const step = () => {
    const events = sledge.step(STILL, null, STEP);
    if (!events) follow(view, ground, star, STEP);
    sledge.look(STEP);
  };
  const down = () => {
    for (let time = 0; time < 40 && (time === 0 || sledge.now.riding); time += STEP) step();
    assert.equal(sledge.now.riding, null, 'it did not come down');
  };
  return { star, sledge, progress, step, down };
}

test('the first ride makes the wish of the mouse come true, also when there are other small wishes', () => {
  const { down, progress } = begin(fresh(), { ...cookieBough, wishes: [{ id: 'another', from: 'mouse', needs: [], small: true }, ...cookieBough.wishes] });
  down();
  assert.deepEqual(progress.granted, ['mouse']);
});

test('the shell waits at the foot while the star is near, and can be ridden again from the top', () => {
  const { star, sledge, step, down, progress } = begin();
  down();
  step();
  assert.ok(sledge.now.foot && !sledge.now.riding, 'it is still at the foot');
  for (let again = 0; again < 2; again++) {
    Object.assign(star.p, ground.pads.find(({ id }) => id === 'clearing')!.at); // up at the clearing, not yet at the shell
    step();
    assert.ok(!sledge.now.foot && !sledge.now.riding, 'the mouse is back at the top, and nobody has stepped in');
    Object.assign(star.p, top);
    step();
    assert.ok(sledge.now.riding, 'stepping in starts it');
    down();
  }
  assert.deepEqual(progress.granted, ['mouse']);
});

test('whoever has ridden before finds a mouse that is not afraid any more', () => {
  assert.equal(begin().sledge.now.done, false);
  assert.equal(begin({ ...fresh(), granted: ['mouse'] }).sledge.now.done, true);
});
