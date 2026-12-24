// Nobody walks through what stands on the bough. That there is room to get past is tested by A2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { BODY, spotAt } from '../../src/rules/ground.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';

const { ground, houses, cookies, gate } = cookieBough, solids = ground.solids!;

test('whoever walks at a thing from any side never ends up inside it', () => {
  for (const { x, z, r, y } of solids.slice(0, -1)) {
    for (let turn = 0; turn < 6.2; turn += 0.52) {
      const p = { x: x + Math.sin(turn) * (r + 2), y: y + 0.4, z: z + Math.cos(turn) * (r + 2) }, spot = spotAt(ground, p);
      if (!spot || Math.abs(spot.y - y) > 1.5 || solids.some((it) => Math.hypot(p.x - it.x, p.z - it.z) < it.r + BODY)) continue;
      const star = newStar({ ...p, y: spot.y });
      for (let time = 0; time < 1.5; time += 1 / 60) {
        stepStar(star, { x: -Math.sin(turn), z: -Math.cos(turn), jump: false }, ground, 1 / 60);
        assert.ok(Math.hypot(star.p.x - x, star.p.z - z) > r + BODY - 0.02, `inside the thing at ${x}, ${z}`);
      }
    }
  }
});

test('the gate, the cookies and the houses are there', () => {
  assert.ok(gate.main < 15 && cookies.length > 10 && houses.length === 3, `${gate.main} ${cookies.length} ${houses.length}`);
});
