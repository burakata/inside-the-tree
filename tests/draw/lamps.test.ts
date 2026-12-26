// The light that falls on whoever moves about, from lamps that come on at different moments.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLamps } from '../../src/draw/lamps.ts';
import { air, BY_ROOFS } from '../../src/draw/shade.ts';
import { vec } from '../../src/draw/shapes.ts';

// Found in review: the time at which its lamps come on is an average, and a hair below 7000 it belonged to nobody.
test('whoever hops in a window that is lit stays in the light', () => {
  for (const [house, when] of [BY_ROOFS, BY_ROOFS + 100, BY_ROOFS + 200].entries()) {
    const lamps = createLamps(), light = vec();
    [[0, 1.2, -1, 2], [0, 1.7, 1.6, 2.6]].forEach(([x, y, z, power]) => lamps.add(vec(x!, y!, z!), '#ffc074', power!, when));
    air.uRoofs.value.set(0, 0, 0).setComponent(house, when + 6);
    for (let i = 0; i < 400; i++) {
      lamps.now(vec(0.013 * Math.sin(i), 0.8 + i * 0.0007, -2.42), light);
      assert.ok(light.x > 0.1, `dark at step ${i} in house ${house}`);
    }
  }
  air.uRoofs.value.set(0, 0, 0);
});
