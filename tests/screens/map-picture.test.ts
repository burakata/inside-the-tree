import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { onGarland } from '../../src/rules/ride.ts';
import { mapPicture } from '../../src/screens/map-picture.ts';

test('the star is on the map all through the ride, although the garland hangs beside the ways', () => {
  const goal = { id: null, at: cookieBough.start };
  for (const [wide, high] of [[390, 844], [360, 640], [768, 1024], [1000, 560]] as const) {
    for (let t = 0; t <= cookieBough.ride.seconds; t += 1.5) {
      const picture = mapPicture(cookieBough, wide, high, { star: onGarland(cookieBough.ride, t).p, front: 0, goal });
      const [x, y] = [...picture.matchAll(/translate\((-?[\d.]+)[ ,](-?[\d.]+)\) scale/g)].at(-1)!.slice(1).map(Number) as [number, number];
      assert.ok(x > 12 && x < wide - 12 && y > 12 && y < high - 12, `${wide} x ${high}, second ${t}: ${x}, ${y}`);
    }
  }
});
