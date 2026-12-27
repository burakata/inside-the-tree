import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createView, follow, settle } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { errand, JOY, onErrand } from '../../src/rules/errand.ts';
import { beside } from '../../src/rules/ground.ts';
import { newStar } from '../../src/rules/star.ts';

// The scene asks the browser whether things should move less.
Object.assign(globalThis, { window: { matchMedia: () => ({ matches: false }) } });
const { createMoment } = await import('../../src/draw/moment.ts');

const STEP = 1 / 60, MOST = 0.045; // radians in one picture: more than twice as fast as it turns while somebody walks
const { ground, residents, mainLength, oven } = cookieBough, child = residents[0]!.at;

test('the view never jumps while the gingerbread child runs off, wherever the star stands and whichever way it looks', () => {
  const trip = errand(ground, mainLength, child, oven.at);
  for (const aspect of [16 / 9, 390 / 844]) {
    for (const back of [false, true]) {
      for (let main = 21; main <= 33; main += 1) {
        for (const left of [-2.4, -1.8, -1.2, -0.6, 0, 1.2, 2.4]) {
          const star = newStar(beside(ground, main, left).p), view = createView([], child);
          view.camera.aspect = aspect;
          view.camera.updateProjectionMatrix();
          settle(view, ground, star);
          if (back) Object.assign(view, { back, yaw: view.yaw + Math.PI });
          for (let time = 0; time < 4; time += STEP) follow(view, ground, star, STEP);
          const moment = createMoment(JOY, trip.cut, trip.arrives);
          let last = view.camera.quaternion.clone();
          for (let since = JOY + STEP; since < trip.cut!; since += STEP) {
            const { p } = onErrand(trip, since);
            moment.show(view.camera, view.camera.position.clone().set(p.x, p.y + 0.76, p.z), since);
            const turned = last.angleTo(view.camera.quaternion);
            assert.ok(turned < MOST, `${(turned * 57.3).toFixed(0)} degrees in one picture, ${since.toFixed(2)} s after the wish, ${main} m along, ${left} to the left, ${back ? 'on the way back' : 'on the way there'}, ${aspect.toFixed(2)}`);
            last = view.camera.quaternion.clone();
          }
        }
      }
    }
  }
});
