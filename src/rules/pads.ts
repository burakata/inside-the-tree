// Game controllers: which one belongs to the star's player and which to the robin's, and what their sticks and buttons mean.
// Nobody may walk on by themselves: a controller that is gone, or one that is not listened to, is at rest.
export type Pad = { index: number; id: string; axes: readonly number[]; buttons: readonly { readonly pressed: boolean }[] }; // a controller as the browser shows it, in its standard layout
export type Tilt = { x: number; y: number }; // to the right, and forward or up. Length at most 1
export type Does = {
  walk: Tilt; look: Tilt; // the left stick or the cross, and the right stick
  low: boolean; round: boolean; menu: boolean; // just pressed: the lowest of the four round buttons, one of the other three, the menu button
  holds: boolean; // the lowest is held down, since a press that counted
  used: boolean; // anything on it is touched now
  there: boolean; // there is such a controller at all
};
type Who = { index: number; id: string };
// Buttons as bits. down: in the last step. held: since a press that counted.
type Memory = { down: number; held: number };
export type Pads = { memory: Map<string, Memory>; owners: [Who | null, Who | null] }; // the star's and the robin's

const DEAD = 0.27, FULL = 0.9, CLAIMS = 0.5; // how far a stick is tilted: at rest below, because worn ones rest up to a quarter off the middle, at its fastest, and enough to claim a controller
const LOW = 1 << 0, ROUND = 1 << 1 | 1 << 2 | 1 << 3, MENU = 1 << 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

const still = (): Tilt => ({ x: 0, y: 0 });
const rest = (there = false): Does => ({ walk: still(), look: still(), low: false, round: false, menu: false, holds: false, used: false, there });
const long = (t: Tilt) => Math.hypot(t.x, t.y);
const same = (a: Who | null, b: Who) => a?.index === b.index && a.id === b.id;

export const newPads = (): Pads => ({ memory: new Map(), owners: [null, null] });

/** The window lost the focus, or the map opened or closed: what is down now counts for nothing until it is pressed again. */
export function letGo(p: Pads): void {
  for (const m of p.memory.values()) {
    m.down = -1; // everything: whatever is down next is not fresh
    m.held = 0;
  }
}

// The browser's axes are positive downwards.
const raw = (pad: Pad, i: number): Tilt => ({ x: pad.axes[i] ?? 0, y: 0 - (pad.axes[i + 1] ?? 0) });

function stick(t: Tilt): Tilt {
  const length = long(t);
  if (length < DEAD) return still();
  const by = Math.min((length - DEAD) / (FULL - DEAD), 1) / length;
  return { x: t.x * by, y: t.y * by };
}

function walk(pad: Pad, down: number): Tilt {
  const is = (b: number) => down >> b & 1;
  if (!(is(UP) | is(DOWN) | is(LEFT) | is(RIGHT))) return stick(raw(pad, 0));
  const x = is(RIGHT) - is(LEFT), y = is(UP) - is(DOWN), by = 1 / Math.max(Math.hypot(x, y), 1);
  return { x: x * by, y: y * by };
}

// One controller in this step. claims: how strongly it asks to be somebody's (2 a press, 1 a tilt, 0 not).
function read(p: Pads, pad: Pad, listens: boolean, memory: Map<string, Memory>) {
  const key = `${pad.index} ${pad.id}`, was = p.memory.get(key) ?? { down: 0, held: 0 };
  const down = pad.buttons.reduce((mask, b, i) => (b.pressed ? mask | 1 << i : mask), 0);
  const fresh = listens ? down & ~was.down : 0, held = listens ? (was.held & down) | fresh : 0;
  memory.set(key, { down, held });
  const does = rest(true);
  if (listens) {
    does.walk = walk(pad, down);
    does.look = stick(raw(pad, 2));
    does.low = !!(fresh & LOW);
    does.round = !!(fresh & ROUND);
    does.menu = !!(fresh & MENU);
    does.holds = !!(held & LOW);
    does.used = down !== 0 || long(stick(raw(pad, 0))) > 0 || long(does.look) > 0;
  }
  const tilted = listens && Math.max(long(raw(pad, 0)), long(raw(pad, 2))) > CLAIMS;
  return { index: pad.index, id: pad.id, does, claims: fresh ? 2 : tilted ? 1 : 0 };
}

const both = (a: Does, b: Does): Does => ({
  walk: long(b.walk) > long(a.walk) ? b.walk : a.walk,
  look: long(b.look) > long(a.look) ? b.look : a.look,
  low: a.low || b.low, round: a.round || b.round, menu: a.menu || b.menu,
  holds: a.holds || b.holds, used: a.used || b.used, there: a.there || b.there,
});

// Gives a controller that is nobody's to a player who has none just now, the star first. One that comes back with its index and id never lost its player.
function claim(p: Pads, pad: Who, shown: Who[]): void {
  if (p.owners.some((o) => same(o, pad))) return;
  const gone = (i: 0 | 1) => p.owners[i] !== null && !shown.some((s) => same(p.owners[i], s));
  const players = [0, 1] as const;
  const to = players.find((i) => gone(i) && p.owners[i]!.id === pad.id)
    ?? players.find((i) => p.owners[i] === null || gone(i)); // the only one there is the star's, also if it has another name on its cable
  if (to !== undefined) p.owners[to] = { index: pad.index, id: pad.id };
}

/** What the star's and the robin's controllers do. To be called in every frame. */
export function stepPads(p: Pads, shown: Pad[], players: 1 | 2, listens: boolean): [Does, Does] {
  const memory = new Map<string, Memory>(); // only of those shown: one that is gone starts anew
  const pads = shown.map((pad) => read(p, pad, listens, memory));
  p.memory = memory;
  if (players === 1) return [pads.reduce((all, pad) => both(all, pad.does), rest()), rest()];
  for (const pad of pads.filter((c) => c.claims).sort((a, b) => b.claims - a.claims || a.index - b.index)) claim(p, pad, pads);
  const of = (owner: Who | null) => pads.find((c) => same(owner, c))?.does ?? rest();
  return [of(p.owners[0]), of(p.owners[1])];
}
