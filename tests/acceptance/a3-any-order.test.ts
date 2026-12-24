// A3: "The three buttons can be found in every order, and nothing the player does can make one unreachable."
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieBough } from '../../src/places/cookie-bough.ts';
import { hold, spotAt, type Vec } from '../../src/rules/ground.ts';
import { newStar, shine, stepStar } from '../../src/rules/star.ts';
import { canGive, fresh, grant, NEAR, take, TOUCH, uncover, type Progress, type Thing } from '../../src/rules/wishes.ts';

const { ground, start, things, residents } = cookieBough;
const FRAME = 1 / 50, SIZE = 0.75;
const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const thing = (id: string) => things.find((t) => t.id === id)!;

// Where the star gets to on foot, starting at `from` and coming within `near` of `goal`, or null. It
// tries the nearest place first. Places that have led to a goal are remembered, so that the next
// search may stop at them: that keeps hundreds of searches quick.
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
      if (seen.has(cell(wanted))) continue; // been there: asking the ground where it really leads is slow
      const to = hold(ground, p, wanted, false);
      const next = { ...to, y: spotAt(ground, to)!.y };
      if (seen.has(cell(next))) continue;
      seen.add(cell(next));
      open.push({ p: next, off: far(next, goal), before: node });
    }
  }
  return null;
}

function nothingLost(p: Progress, from: Vec): void {
  for (const t of things) {
    assert.ok(p.found.includes(t.id) || walkTo(from, t.at, TOUCH), `${t.id} cannot be reached from ${JSON.stringify(from)}`);
  }
}

const IDS = ['button-plain', 'button-snow', 'button-dark'];
const ORDERS = IDS.flatMap((a) => IDS.flatMap((b) => IDS.filter((c) => a !== b && b !== c && a !== c).map((c) => [a, b, c])));

test('the three buttons can be given back in every order, with a jump or with the robin', () => {
  assert.equal(ORDERS.length, 6);
  assert.deepEqual(things.map((t) => t.id).sort(), [...IDS].sort());
  const ginger = residents.find((r) => r.id === 'ginger')!;
  for (const order of ORDERS) {
    for (const snowBy of ['jump', 'robin'] as const) {
      const p = fresh();
      let here: Vec = start;
      for (const id of order) {
        const t: Thing = thing(id);
        here = walkTo(here, t.at, TOUCH)!;
        nothingLost(p, here);
        if (t.cover) {
          assert.deepEqual(take(p, things, here), [], `${id} was picked up under its cover`);
          // The robin lands on the thing itself; the star jumps and shines where it stands.
          const by = t.cover === 'dark' ? 'shine' : snowBy;
          assert.deepEqual(uncover(p, things, by === 'robin' ? t.at : here, by), [id]);
          nothingLost(p, here);
        }
        assert.equal(canGive(p, cookieBough, ginger.at), null);
        assert.deepEqual(take(p, things, here), [id]);
        nothingLost(p, here);
      }
      here = walkTo(here, ginger.at, NEAR)!;
      const wish = canGive(p, cookieBough, here);
      assert.equal(wish?.id, 'buttons', `${order} with ${snowBy}`);
      grant(p, wish!);
      assert.equal(canGive(p, cookieBough, here), null);
    }
  }
});

// What the game does in every frame.
function play(p: Progress, star: ReturnType<typeof newStar>, input: { x: number; z: number; jump: boolean }): void {
  const events = stepStar(star, input, ground, FRAME);
  if (events.includes('land')) uncover(p, things, star.p, 'jump');
  if (star.shine > 0) uncover(p, things, star.p, 'shine');
  take(p, things, star.p);
}

test('each button is picked up by walking straight at it, with a jump for snow and light for the dark', () => {
  for (const [id, piece] of [['button-plain', 'upper-bough'], ['button-snow', 'snow-twig'], ['button-dark', 'hollow']] as const) {
    const t = thing(id), way = ground.ways.find((w) => w.id === piece)!;
    const p = fresh(), star = newStar(way.points[way.points.length >> 1]!);
    for (let time = 0; time < 30 && !p.found.includes(id); time += FRAME) {
      const dx = t.at.x - star.p.x, dz = t.at.z - star.p.z, off = Math.hypot(dx, dz), k = 1 / Math.max(off, 1);
      if (t.cover === 'dark' && off < 4 && !star.shine) shine(star);
      play(p, star, { x: dx * k, z: dz * k, jump: t.cover === 'snow' && off < 2 });
    }
    assert.deepEqual(p.found, [id], `${id} not picked up; the star is at ${JSON.stringify(star.p)}`);
  }
});

// The same "random" keys every time, so that a failure can be looked at again.
function dice(seed: number): () => number {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

test('two minutes of random walking, jumping and shining never leave a button out of reach', () => {
  // From the start, and from beside each button, where the random keys do meet it.
  for (const [i, from] of [start, ...things.map((t) => walkTo(start, t.at, NEAR)!)].entries()) {
    const roll = dice(i + 1), p = fresh(), star = newStar(from);
    let turn = 0, jump = false;
    for (let time = 0, next = 0; time < 30; time += FRAME) {
      if (time >= next) {
        nothingLost(p, { ...star.p, y: spotAt(ground, star.p)!.y });
        turn = roll() * Math.PI * 2;
        jump = roll() < 0.4;
        if (roll() < 0.3) shine(star);
        next = time + 0.2 + roll() * 2;
      }
      play(p, star, { x: Math.sin(turn), z: Math.cos(turn), jump });
    }
  }
});
