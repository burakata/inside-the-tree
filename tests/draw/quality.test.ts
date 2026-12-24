import test from 'node:test';
import assert from 'node:assert/strict';
import { detail } from '../../src/draw/needles.ts';
import { createQuality, type Quality } from '../../src/draw/quality.ts';

const run = (quality: Quality, frames: number, seconds: number) => {
  for (let time = 0; time < seconds; time += 1 / frames) quality.watch(1 / frames);
};

test('a computer that cannot keep up gets less to draw within seconds, and as much as before once it can', () => {
  const quality = createQuality(() => {}), before = quality.scale;
  run(quality, 60, 2);
  run(quality, 30, 4);
  assert.ok(quality.scale < before - 0.1, `still ${quality.scale}`);
  run(quality, 60, 60);
  assert.ok(quality.scale >= before && detail.share === 1, `stuck at ${quality.scale} and ${detail.share}`);
});

test('the picture does not keep changing when a little more is just too much', () => {
  let changes = 0;
  const quality = createQuality(() => changes++), limit = quality.scale + 0.01;
  for (let minute = 0; minute < 5; minute++) {
    for (let time = 0; time < 60;) {
      const frame = quality.scale > limit ? 1 / 45 : 1 / 60;
      quality.watch(frame);
      time += frame;
    }
  }
  assert.ok(changes < 25, `${changes} changes in five minutes`);
});
