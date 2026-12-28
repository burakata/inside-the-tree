import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createGarland } from '../../src/draw/bulbs.ts';
import { COLOURS } from '../../src/draw/tree.ts';
import { createView, follow, onPicture, settle } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { errand, JOY, onErrand } from '../../src/rules/errand.ts';
import { beside } from '../../src/rules/ground.ts';
import { newStar } from '../../src/rules/star.ts';

// The scene asks the browser whether things should move less.
Object.assign(globalThis, { window: { matchMedia: () => ({ matches: false }) } });
const { atBakery, BLINK, createMoment } = await import('../../src/draw/moment.ts');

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

test('the string of lights before the bakery goes and comes back while the picture is dark', () => {
  const trip = errand(ground, mainLength, child, oven.at), moment = createMoment(JOY, trip.cut, trip.arrives);
  let was = false, changes = 0;
  for (let since = 0; since < moment.lasts + 1; since += 1 / 60) {
    const now = atBakery(trip, since, since > JOY && since < moment.lasts ? 1 : 0);
    if (now !== was) assert.ok(Math.min(Math.abs(since - trip.cut!), Math.abs(since - moment.lasts)) < BLINK / 8, `${since.toFixed(2)} s after the wish`), changes++;
    was = now;
  }
  assert.equal(changes, 2);
});

// Seen by an outside review: the cable between the canes went straight across the faces of those who celebrate.
test('no cable hangs before a face at the bakery, wherever along its wall somebody jumps for joy', () => {
  const trip = errand(ground, mainLength, child, oven.at), moment = createMoment(JOY, trip.cut, trip.arrives), camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.25, 420);
  const wires = createGarland(cookieBough, COLOURS).wires.filter(({ aside }) => !aside).flatMap(({ points }) => points.slice(1).flatMap((p, i) => [0, 0.5].map((k) => p.clone().lerp(points[i]!, k))));
  const slope = Math.tan((camera.fov * Math.PI) / 360), walls = Array.from({ length: 33 }, (_, i) => beside(ground, 138 + i, -1.3).p); // from the one who sweeps to the last who comes out
  camera.position.set(50, 4, 30);
  for (let since = JOY; since < trip.cut!; since += STEP) moment.show(camera, new THREE.Vector3(child.x, child.y, child.z), since);
  let looked = 0;
  for (let since = trip.cut! + STEP; since < moment.lasts; since += 0.1) {
    const { p } = onErrand(trip, since);
    moment.show(camera, new THREE.Vector3(p.x, p.y + 0.76, p.z), since);
    const seen = wires.map((w) => onPicture(camera, w)).filter(({ deep }) => deep > 0);
    for (const at of [...walls, p]) for (const hop of [0, 0.2, 0.4]) {
      const face = onPicture(camera, { x: at.x, y: at.y + 1.42 + hop, z: at.z }), half = 0.4 / (face.deep * slope);
      if (face.deep < 1 || Math.abs(face.x) > 1) continue;
      looked++;
      const before = seen.some((w) => w.deep < face.deep && Math.hypot((w.x - face.x) * camera.aspect, w.y - face.y) < half);
      assert.ok(!before, `${since.toFixed(1)} s after the wish, before the face at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, ${hop} above the ground`);
    }
  }
  assert.ok(looked > 3000, `only ${looked}`);
});
