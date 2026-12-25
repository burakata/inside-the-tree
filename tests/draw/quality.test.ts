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
  assert.ok(quality.scale < before - 0.05, `still ${quality.scale}`);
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

test('sharpness goes before needles, because fewer needles save next to nothing', () => {
  detail.share = 0.6;
  const quality = createQuality(() => {}), before = quality.scale;
  run(quality, 60, 2);
  run(quality, 40, 1.5);
  assert.ok(quality.scale < before && detail.share === 0.6, `${quality.scale} and ${detail.share}`);
});

test('fifty frames a second is too few to stay there: a busy moment would push it under 45', () => {
  const quality = createQuality(() => {}), before = quality.scale;
  for (let i = 0; i < 250; i++) quality.watch(i % 5 ? 1 / 60 : 2 / 60); // the screen shows sixty, and every fifth comes too late
  assert.ok(quality.scale < before, `still ${quality.scale}`);
});

test('a screen that only shows fifty pictures a second is not a slow computer', () => {
  detail.share = 1;
  const quality = createQuality(() => {}), before = quality.scale;
  run(quality, 50, 20);
  assert.ok(quality.scale > before, `${quality.scale}`);
});

test('a fast screen that shows every third picture is a slow computer', () => {
  const quality = createQuality(() => {}), before = quality.scale;
  run(quality, 48, 10); // a third of 144
  assert.ok(quality.scale < before, `${quality.scale}`);
});

test('after a busy moment everything comes back, needles first, also when a few frames are still late', () => {
  detail.share = 1;
  let needles = 0;
  const quality = createQuality(() => { if (detail.share === 1) needles ||= quality.scale; }), before = quality.scale;
  run(quality, 60, 2);
  run(quality, 20, 10);
  assert.ok(quality.scale === 0.5 && detail.share === 0.5, `only fell to ${quality.scale} and ${detail.share}`);
  needles = 0;
  for (let i = 0; i < 60 * 90; i++) quality.watch(i % 20 ? 1 / 60 : 2 / 60);
  assert.equal(needles, 0.5);
  assert.ok(quality.scale >= before && detail.share === 1, `stuck at ${quality.scale} and ${detail.share}`);
});

test('one late frame now and then is not a slow computer', () => {
  detail.share = 1;
  let least = 1;
  const quality = createQuality(() => (least = Math.min(least, quality.scale))), before = quality.scale;
  for (let i = 0; i < 15; i++) {
    run(quality, 60, 20);
    quality.watch(0.13);
  }
  assert.ok(least >= before && detail.share === 1, `fell to ${least} and ${detail.share}`);
});

test('a computer that shows three frames a second gets less to draw too', () => {
  const quality = createQuality(() => {}), before = quality.scale;
  run(quality, 3, 40);
  assert.ok(quality.scale < before, `still ${quality.scale}`);
});

test('on a ride it draws less when it must, and never more than when the ride began', () => {
  detail.share = 1;
  const quality = createQuality(() => {}), began = quality.scale, ride = (frames: number, seconds: number) => {
    for (let time = 0; time < seconds; time += 1 / frames) quality.watch(1 / frames, began);
  };
  ride(60, 20); // an empty stretch, where more would be easy
  assert.equal(quality.scale, began);
  ride(40, 1.5);
  assert.ok(quality.scale < began, `still ${quality.scale}`);
  ride(60, 60);
  assert.equal(quality.scale, began);
  run(quality, 60, 20);
  assert.ok(quality.scale > began, 'and as before once it is over');
});
