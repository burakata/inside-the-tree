// A3 with two players, where one button lies out of the star's reach for the robin to fetch (R26): "The three
// buttons can be found in every order, and nothing the player does can make one unreachable."
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { hold, spotAt, type Vec } from '../../src/rules/ground.ts';
import { newRobin, stepErrand } from '../../src/rules/robin.ts';
import { newStar, shine, stepStar } from '../../src/rules/star.ts';
import { canGive, fresh, lying, NEAR, take, TOUCH, uncover, type Progress, type Thing } from '../../src/rules/wishes.ts';

const { ground, start, things, residents } = cookieBough;
const FRAME = 1 / 50, SIZE = 0.75;
const FAR = 16; // metres from the star within which the robin can be sent to a thing
const HIGH = 'button-plain', IDS = [HIGH, 'button-snow', 'button-dark'];
const ORDERS = IDS.flatMap((a) => IDS.flatMap((b) => IDS.filter((c) => a !== b && b !== c && a !== c).map((c) => [a, b, c])));
const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const ginger = residents.find((r) => r.id === 'ginger')!;
const two = lying(things, 2), high = two.find((t) => t.id === HIGH)!;

// The search of a3-any-order.test.ts: where the star gets to on foot within `near` of `goal`, or null.
const led = new Map<string, Map<string, Vec>>();
function walkTo(from: Vec, goal: Vec, near: number): Vec | null {
  const cell = (p: Vec) => `${Math.round(p.x / SIZE)},${Math.round(p.y / 3)},${Math.round(p.z / SIZE)}`;
  const key = `${near} of ${goal.x} ${goal.z}`, known = led.get(key) ?? new Map<string, Vec>();
  led.set(key, known);
  type Node = { p: Vec; off: number; before: Node | null };
  const seen = new Set([cell(from)]), open: Node[] = [{ p: from, off: far(from, goal), before: null }];
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.off < open[best]!.off) best = i;
    const node = open.splice(best, 1)[0]!, { p } = node;
    const end = node.off <= near ? p : known.get(cell(p));
    if (end) {
      for (let n: Node | null = node; n; n = n.before) known.set(cell(n.p), end);
      return end;
    }
    for (let k = 0; k < 8; k++) {
      const turn = (k * Math.PI) / 4;
      const wanted = { x: p.x + Math.sin(turn) * SIZE, y: p.y, z: p.z + Math.cos(turn) * SIZE };
      if (seen.has(cell(wanted))) continue;
      const to = hold(ground, p, wanted, false);
      const next = { ...to, y: spotAt(ground, to)!.y };
      if (seen.has(cell(next))) continue;
      seen.add(cell(next));
      open.push({ p: next, off: far(next, goal), before: node });
    }
  }
  return null;
}

// The star walks to a thing on the ground, takes its cover off and picks it up.
function onFoot(p: Progress, all: Thing[], id: string, from: Vec): Vec {
  const t = all.find((one) => one.id === id)!, here = walkTo(from, t.at, TOUCH)!;
  assert.ok(here, `${id} cannot be walked to`);
  if (t.cover) uncover(p, all, here, t.cover === 'dark' ? 'shine' : 'jump');
  assert.deepEqual(take(p, all, here), [id]);
  return here;
}

// All three fetched in this order by two players. `check` is called after everything that happens.
function together(order: string[], check: (p: Progress, here: Vec) => void): { p: Progress; here: Vec } {
  const p = fresh();
  let here: Vec = start;
  for (const id of order) {
    if (id === HIGH) {
      here = walkTo(here, high.at, FAR)!;
      assert.ok(here && far(here, high.at) <= FAR, 'nowhere to send the robin from');
      check(p, here);
      const robin = newRobin(), picture = { x: 0.5, y: 0.5 }, seen = [{ id, ...picture, far: far(here, high.at) }];
      robin.errand = id;
      for (let time = 0; time < 5 && !p.found.includes(id); time += FRAME) {
        if (stepErrand(robin, p, two, seen, { x: 0, y: 0 }, FRAME)?.did === 'took') check(p, here); // carried is not found
      }
      assert.ok(p.found.includes(id), 'the robin did not bring it');
    } else here = onFoot(p, two, id, here);
    check(p, here);
  }
  return { p, here };
}

test('with two players the three buttons can be given back in every order', () => {
  assert.equal(ORDERS.length, 6);
  for (const order of ORDERS) {
    const { p, here } = together(order, (now, from) => {
      for (const t of two) {
        const near = t.id === HIGH ? FAR : TOUCH;
        assert.ok(now.found.includes(t.id) || walkTo(from, t.at, near), `${order}: ${t.id} is out of reach from ${JSON.stringify(from)}`);
      }
    });
    assert.equal(canGive(p, cookieBough, walkTo(here, ginger.at, NEAR)!)?.id, 'buttons', `${order}`);
  }
});

test('no ground lies under or beside the high button, so no jump or float ends at it', () => {
  const wide = TOUCH + 1, STEP = 0.2;
  for (let x = -wide; x <= wide; x += STEP) {
    for (let z = -wide; z <= wide; z += STEP) {
      if (Math.hypot(x, z) > wide) continue;
      // One look sees only some 12 metres down, so look from many heights.
      for (let y = -40; y <= 80; y += 10) assert.equal(spotAt(ground, { x: high.at.x + x, y, z: high.at.z + z }), null);
    }
  }
});

test('a star that runs and jumps straight at the high button never gets it', () => {
  // The places on the ways nearest to it, a few metres apart from each other.
  const points = [...ground.ways.flatMap((way) => way.points), ...ground.pads.map((pad) => pad.at)].sort((a, b) => flat(a, high.at) - flat(b, high.at));
  const from: Vec[] = [];
  for (const q of points) if (from.length < 5 && from.every((f) => far(f, q) > 4)) from.push(q);
  for (const q of from) {
    const p = fresh(), star = newStar({ ...q, y: spotAt(ground, { ...q, y: q.y + 0.4 })!.y });
    for (let time = 0, next = 0; time < 6; time += FRAME) {
      if (time >= next) { shine(star); next += 2; }
      const dx = high.at.x - star.p.x, dz = high.at.z - star.p.z, k = 1 / Math.max(Math.hypot(dx, dz), 1);
      // Held all through the air to float, and let go for one frame on the ground to jump again.
      const events = stepStar(star, { x: dx * k, z: dz * k, jump: star.air || !star.jumped }, ground, FRAME);
      if (events.includes('land')) uncover(p, two, star.p, 'jump');
      if (star.shine > 0) uncover(p, two, star.p, 'shine');
      take(p, two, star.p);
      assert.ok(!p.found.includes(HIGH), `picked up at ${JSON.stringify(star.p)}, starting from ${JSON.stringify(q)}`);
    }
  }
});

test('when one player goes on alone, every missing button can be walked to and the wish can come true', () => {
  const one = lying(things, 1);
  assert.deepEqual(one, things);
  assert.notDeepEqual(high.at, things.find((t) => t.id === HIGH)!.at); // and asking for two has not moved it for one
  for (const order of ORDERS) {
    together(order, (then, from) => {
      const p = structuredClone(then);
      let here = from;
      for (const id of IDS) if (!p.found.includes(id)) here = onFoot(p, one, id, here);
      assert.equal(canGive(p, cookieBough, walkTo(here, ginger.at, NEAR)!)?.id, 'buttons', `${order} from ${JSON.stringify(from)}`);
    });
  }
});
