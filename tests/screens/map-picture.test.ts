import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { onGarland } from '../../src/rules/ride.ts';
import { newRiding, starAt } from '../../src/rules/ride.ts';
import { mapPicture } from '../../src/screens/map-picture.ts';

const SIZES = [[390, 844], [360, 640], [768, 1024], [1000, 560], [1080, 635]] as const, { ride } = cookieBough, goal = { id: null, at: cookieBough.start };

test('the star is on the map all through the ride, although the garland hangs beside the ways', () => {
  for (const [wide, high] of SIZES) {
    for (let t = 0; t <= cookieBough.ride.seconds; t += 1.5) {
      const picture = mapPicture(cookieBough, wide, high, { star: onGarland(cookieBough.ride, t).p, front: 0, goal, rides: true });
      const [x, y] = [...picture.matchAll(/translate\((-?[\d.]+)[ ,](-?[\d.]+)\) scale/g)].at(-1)!.slice(1).map(Number) as [number, number];
      assert.ok(x > 12 && x < wide - 12 && y > 12 && y < high - 12, `${wide} x ${high}, second ${t}: ${x}, ${y}`);
    }
  }
});

// Where the star stands on the picture, and how large it is drawn there.
const starOn = (picture: string) => [...picture.matchAll(/translate\((-?[\d.]+)[ ,](-?[\d.]+)\) scale\((-?[\d.]+)/g)].at(-1)!.slice(1).map(Number) as [number, number, number];
const garlandOn = (picture: string) => [...picture.matchAll(/<path class="ride" d="([^"]*)"/g)].map(([, d]) => d!.slice(1).split(/[ML]/).map((p) => p.split(' ').map(Number) as [number, number]));

test('on the ride the map shows the garland from where it starts to the landing, and all of the star upon it', () => {
  for (const [wide, high] of SIZES) {
    for (let t = -0.7; t <= ride.seconds + 0.7; t += 0.7) {
      const riding = { ...newRiding(ride, cookieBough.ground.pads.find(({ id }) => id === 'clearing')!.at), t, lean: Math.sin(t) }, where = `${wide} x ${high}, second ${t.toFixed(2)}`;
      const picture = mapPicture(cookieBough, wide, high, { star: starAt(ride, riding), front: 0, goal, rides: true }), [x, y, size] = starOn(picture), pieces = garlandOn(picture), line = pieces.flat();
      // Its corners reach 21 to each side, its hat 55 up, and it bobs by 3.
      assert.ok(x - 21 * size > 0 && x + 21 * size < wide && y - 58 * size > 0 && y < high, `cut off at ${x}, ${y}: ${where}`);
      if (t < 0 || t > ride.seconds) continue; // it jumps in and out
      const off = Math.min(...line.map(([a, b]) => Math.hypot(a - x, b - y)));
      assert.ok(off < 9 * size, `${off.toFixed(0)} away from the garland: ${where}`);
    }
    const picture = (at: typeof goal.at) => mapPicture(cookieBough, wide, high, { star: at, front: 0, goal, rides: true });
    const line = garlandOn(picture(goal.at)).flat();
    for (const [name, at] of [['the start', ride.points[0]!], ['the landing', ride.points.at(-1)!]] as const) {
      const [x, y] = starOn(picture(at));
      assert.ok(line.some(([a, b]) => Math.hypot(a - x, b - y) < 2), `it does not reach ${name}: ${wide} x ${high}`);
    }
  }
});

test('whoever walks sees no garland on the map', () => {
  assert.deepEqual(garlandOn(mapPicture(cookieBough, 390, 844, { star: cookieBough.start, front: 0, goal, rides: false })), []);
});
