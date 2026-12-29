// What leans in over the ways to be touched: all of it can be reached, it is met early, and nothing that matters is behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, follow, inTheWorld, resize, settle } from '../../src/draw/view.ts';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { BODY, mainAt, spotAt, type Vec } from '../../src/rules/ground.ts';
import { onGarland } from '../../src/rules/ride.ts';
import { newStar, stepStar } from '../../src/rules/star.ts';
import { newLoad, newSwing, stepLoads, stepSwings } from '../../src/rules/touch.ts';

const { branches, ground, doors, things, residents, high, ride, oven, gate } = cookieBough, STEP = 1 / 60;
const hung = branches.flatMap((branch, i) => (branch.bauble ? [{ i, hook: branch.to, ...branch.bauble }] : []));
const kind = (i: number) => (branches[i]!.snow ? 'snow' : branches[i]!.bauble ? 'bauble' : 'bare');
const flat = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

// Walks as `towards` says and gives what was touched, and where along the main way.
function walk(from: Vec, seconds: number, step: (star: ReturnType<typeof newStar>) => { x: number; z: number; jump: boolean }) {
  const star = newStar(from), swings = hung.map(newSwing), loads = branches.map(newLoad), touched: { i: number; hard: number; by: 'rung' | 'shaken'; at: number | null }[] = [];
  for (let time = 0; time < seconds; time += STEP) {
    const landed = stepStar(star, step(star), ground, STEP).some((event) => event === 'land' || event === 'bounce'), spot = spotAt(ground, star.p), at = spot && mainAt(ground, spot);
    for (const { i, hard } of stepSwings(hung, swings, star, STEP)) touched.push({ i: hung[i]!.i, hard, by: 'rung', at });
    for (const { i, hard } of stepLoads(branches, loads, star, landed, STEP)) touched.push({ i, hard, by: 'shaken', at });
  }
  return touched;
}

test('whoever only holds forward soon runs into one of each kind', () => {
  const view = createView([...cookieBough.sights, ...residents.slice(1).map(({ at }) => at)], residents[0]!.at), first = newStar(cookieBough.start);
  resize(view, 1280, 720);
  settle(view, ground, first);
  const met = walk(cookieBough.start, 12, (star) => {
    follow(view, ground, star, STEP);
    return { ...inTheWorld(view, ground, star, { x: 0, y: 1 }), jump: false };
  });
  const at = (by: string, what: string) => met.find((it) => it.by === by && kind(it.i) === what)?.at ?? Infinity;
  assert.ok(at('rung', 'bauble') < 10, `the first bauble rings at ${at('rung', 'bauble')} m`);
  assert.ok(at('shaken', 'snow') < 20, `the first snow falls at ${at('shaken', 'snow')} m`);
  assert.ok(at('shaken', 'bare') < 40, `the first bare branch is brushed at ${at('shaken', 'bare')} m`);
});

test('everything that leans in can be touched, and only what hangs high needs a jump', () => {
  branches.forEach(({ from, to, bauble }, i) => {
    // Straight at the tip, along the way: across the line from the root to it.
    const x = to.x - from.x, z = to.z - from.z, long = Math.hypot(x, z), needs = to.y - (bauble ? bauble.long + bauble.r : 0) > spotAt(ground, to)!.y + 1.8;
    const by = [-1, 1].map((side) => {
      const p = { x: to.x + (z / long) * side * 2.5, y: to.y, z: to.z - (x / long) * side * 2.5 }, spot = spotAt(ground, p);
      if (!spot) return [];
      return [false, true].map((jumps) => walk({ ...p, y: spot.y }, 1.6, (star) => {
        const dx = to.x - star.p.x, dz = to.z - star.p.z, far = Math.hypot(dx, dz) || 1;
        return { x: far < 0.2 ? 0 : dx / far, z: far < 0.2 ? 0 : dz / far, jump: jumps };
      }).some((it) => it.i === i && it.by === (bauble ? 'rung' : 'shaken')));
    }).flat();
    assert.ok(by.includes(true), `${kind(i)} ${i} cannot be touched`);
    if (!needs) assert.ok(by.some((yes, k) => k % 2 === 0 && yes), `${kind(i)} ${i} needs a jump`);
  });
});

test('it grows beside the ways and not out of them, and its tip is above one', () => {
  for (const [i, { from, to }] of branches.entries()) {
    const under = spotAt(ground, from), spot = spotAt(ground, to)!;
    assert.ok(!under || from.y - under.y > 3, `the root of ${i} is on the way ${under?.id}`);
    assert.ok(spot && to.y - spot.y > 1.4 && to.y - spot.y < 3.6, `the tip of ${i} is ${spot && to.y - spot.y} above the way`);
  }
});

test('nobody who stands at something is hidden or crowded by it', () => {
  for (const [i, { to, bauble }] of branches.entries()) {
    for (const { id, at } of residents) assert.ok(flat(at, to) > 4.5, `${i} is ${flat(at, to).toFixed(1)} from ${id}`);
    for (const { id, at, high } of things) for (const p of [at, ...(high ? [high] : [])]) assert.ok(flat(p, to) > 2.5, `${i} is ${flat(p, to).toFixed(1)} from ${id}`);
    for (const { n, at } of doors) assert.ok(flat(at, to) > 4, `${i} is ${flat(at, to).toFixed(1)} from door ${n}`);
    assert.ok(flat(oven.at, to) > 5, `${i} is ${flat(oven.at, to).toFixed(1)} from the oven`);
    for (const pad of ground.pads) if (pad.bounce) assert.ok(flat(pad.at, to) > pad.r + 2, `${i} is over a roof`);
    const r = bauble ? bauble.r : 0, low = to.y - (bauble ? bauble.long : 0);
    for (const s of ground.solids!) if (low - r < s.y + s.high && to.y > s.y) assert.ok(flat({ ...to, x: s.x, z: s.z }, to) > s.r + r, `${i} is inside what stands at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
    for (const it of high) assert.ok(Math.hypot(it.at.x - to.x, it.at.y - low, it.at.z - to.z) > it.r + r + 0.8, `${i} is against something that waits for the robin`);
  }
  assert.ok(gate.main - mainAt(ground, spotAt(ground, branches[0]!.to)!)! > 1, 'the first is in the gate');
});

test('the ride down the garland goes past all of it', () => {
  for (let t = 1; t < ride.seconds; t += 0.05) {
    const { p } = onGarland(ride, t);
    for (const [i, { to, bauble }] of branches.entries()) assert.ok(Math.hypot(p.x - to.x, p.y - to.y, p.z - to.z) > BODY + 1 + (bauble?.r ?? 0), `${i} is in the way of the ride after ${t.toFixed(1)} s`);
  }
});
