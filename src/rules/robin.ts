// The second player's bird: how it flies, how it fetches a small thing, what it lights high up, and when it gives a hint.
// It lives on the picture, not in the world: x and y from -1 to 1, up is up.
import { uncover, type Progress, type Thing } from './wishes.ts';

export type Robin = {
  x: number; y: number; // place on the picture
  vx: number; vy: number;
  out: number; // on an errand: 0 beside the star, 1 where the thing is
  from: { x: number; y: number }; // where the flight there, or back, began
  errand: string | null; // the thing it is flying to
  begun: string | null; // the errand that `from` belongs to: `out` cannot tell, it may be left over from the one before
  carries: string | null; // the thing it is bringing to the star
  flown: number; // seconds the arrow keys have flown it: after a little, nobody needs to be shown them
  room: Room;
};
export type Box = { left: number; right: number; low: number; high: number }; // on the picture, in half heights of it, from its middle
// How far out the whole bird is still seen: `across` and the two heights like the robin's x and y. aspect: how wide the picture is for its
// height. corner: x * aspect + y goes no further than this, or it would be behind the button in the upper right corner.
export type Room = { aspect: number; across: number; low: number; high: number; corner: number };
export type Seen = { id: string; x: number; y: number; far: number }; // a thing on the picture. far: metres from the star
export type RobinEvent = { id: string; did: 'snow' | 'dark' | 'took' | 'brought' };
// One of place.high on the picture. x, y: like Robin. r: half its height there, in half heights of the picture. far: metres from the star.
export type SeenHigh = { i: number; x: number; y: number; r: number; far: number };

const SPEED = 1.6; // across the picture in a second
const FLIGHT = 0.9, REST = 0.6; // seconds there or back, and for `out` to run down when there is nothing to do
const REACH = 0.25, FAR = 16; // how near a thing must be: on the picture, and in metres from the star
const BIRD = 0.1; // half the height of the bird as it is drawn, in half heights of the picture
const SIZE = { across: 0.15, up: 0.12 }; // how far it reaches to each side, and up and down, where it must not cover anything
const BY = 0.45; // how near on the picture what hangs high is when it is close by
export const LIGHTS = 26; // metres from the star beyond which nothing that hangs high can be lit
const HINT = 20; // seconds without progress
const FLOWN = 1; // seconds of flying after which the arrows are known
const PAUSE = 0.9; // seconds between something finished and the hint, so that both are seen
const LINGER = 3; // seconds where the key helps before it is shown: longer than anybody takes to walk past
const PAUSED = 0.25; // seconds between two pictures that still count as waiting, on a slow computer too. After more the page was hidden
const LONGEST = 0.05; // seconds in one step, so that nothing jumps after a pause

const within = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

// The place in the room nearest to x, y. The corner is cut off by a slanting line: the room stays convex, so the bird slides along it.
function held({ aspect, across, low, high, corner }: Room, x: number, y: number): { x: number; y: number } {
  const to = { x: within(x, -across, across), y: within(y, low, high) };
  const over = to.x * aspect + to.y - corner;
  if (over <= 0) return to;
  // Back to the line by the shortest way, and along it if that ends beyond another limit.
  return { x: within(to.x - over / 2 / aspect, -across, (corner - low) / aspect), y: within(to.y - over / 2, low, corner + across * aspect) };
}

export function newRobin(): Robin {
  const room = { aspect: 1, across: 0.85, low: -0.6, high: 0.8, corner: Infinity };
  return { x: 0.3, y: 0.25, vx: 0, vy: 0, out: 0, from: { x: 0.3, y: 0.25 }, errand: null, begun: null, carries: null, flown: 0, room };
}

/** The keys fly it, unless it is fetching something. */
export function stepRobin(r: Robin, input: { x: number; y: number }, dt: number): void {
  dt = Math.min(dt, LONGEST);
  if (r.errand || r.carries) {
    r.vx = r.vy = 0;
    return;
  }
  if (input.x || input.y) r.flown += dt;
  r.out = Math.max(0, r.out - dt / REST);
  const ease = 1 - Math.exp(-9 * dt);
  r.vx += (input.x * SPEED - r.vx) * ease;
  r.vy += (input.y * SPEED - r.vy) * ease;
  const at = held(r.room, r.x, r.y); // the window may have changed
  const x = at.x + r.vx * dt, y = at.y + r.vy * dt, to = held(r.room, x, y);
  // At a limit it stops pushing, and goes on only as fast as it really moved along it.
  if ((to.x !== x || to.y !== y) && dt > 0) {
    r.vx = (to.x - at.x) / dt;
    r.vy = (to.y - at.y) / dt;
  }
  r.x = to.x;
  r.y = to.y;
}

/** Until somebody has flown it, it makes room for what has to be seen. `over`: where that is. `flown`: also once it has been. `large`: how much larger than usual it is drawn. */
export function giveWay(r: Robin, over: Box[], dt: number, { flown = false, large = 1 } = {}): void {
  if ((hasFlown(r) && !flown) || r.errand || r.carries) return;
  const { aspect, corner } = r.room, x = r.x * aspect, { y } = r, across = SIZE.across * large, up = SIZE.up * large;
  const hides = (u: number, v: number) => over.filter((it) => u + across > it.left + 1e-9 && u - across < it.right - 1e-9 && v + up > it.low + 1e-9 && v - up < it.high - 1e-9);
  // Left, right, down and up out of it, or up beside the button in the corner, all in half heights: the shortest that ends in its room and before nothing else.
  const [out] = hides(x, y).flatMap((it) => [[it.left - across, y], [it.right + across, y], [x, it.low - up], [x, it.high + up], [corner - it.high - up, it.high + up]])
    .map(([u, v]) => ({ x: u!, y: v!, far: Math.hypot(u! - x, v! - y) }))
    .filter((to) => {
      const at = held(r.room, to.x / aspect, to.y);
      return Math.hypot(at.x * aspect - to.x, at.y - to.y) < 1e-9 && !hides(to.x, to.y).length;
    })
    .sort((a, b) => a.far - b.far);
  if (!out || !out.far) return;
  const part = Math.min(1, (SPEED / 2) * Math.min(dt, LONGEST) / out.far);
  r.x += ((out.x - x) * part) / aspect;
  r.y += (out.y - y) * part;
}

/** What it can be sent to from where it is: the nearest on the picture that is near enough. */
export function reach(r: Robin, seen: Seen[]): string | null {
  const off = (s: Seen) => Math.hypot(s.x - r.x, s.y - r.y);
  const [nearest] = seen.filter((s) => off(s) <= REACH && s.far <= FAR).sort((a, b) => off(a) - off(b));
  return nearest?.id ?? null;
}

/** Which of its keys the picture shows now. near: what `reach` gives. */
export function shows(r: Robin, near: string | null, p: Progress, things: Thing[]): 'arrows' | 'enter' | null {
  if (r.errand || r.carries) return null;
  const thing = things.find((t) => t.id === near && !p.found.includes(t.id));
  // In the dark Enter does nothing: the star has to shine there first.
  if (thing && (thing.cover !== 'dark' || p.open.includes(thing.id))) return 'enter';
  return hasFlown(r) ? null : 'arrows';
}

const hasFlown = (r: Robin) => r.flown >= FLOWN - 1e-6; // many short steps do not add up exactly

/** Flies it to its thing, or back to the star with it. To be called in every frame. */
export function stepErrand(
  r: Robin, p: Progress, things: Thing[], seen: Seen[], star: { x: number; y: number }, dt: number,
): RobinEvent | null {
  dt = Math.min(dt, LONGEST);
  if (r.carries) return bring(r, r.carries, p, star, dt);
  if (r.errand) return goTo(r, r.errand, p, things, seen, dt);
  return null;
}

function goTo(r: Robin, id: string, p: Progress, things: Thing[], seen: Seen[], dt: number): RobinEvent | null {
  const thing = things.find((t) => t.id === id), there = seen.find((s) => s.id === id);
  if (!thing || !there || p.found.includes(id)) {
    r.errand = r.begun = null;
    return null;
  }
  if (r.begun !== id) {
    r.begun = id;
    r.from = { x: r.x, y: r.y };
    r.out = 0;
  }
  r.out = after(r.out, dt);
  place(r, there, r.out);
  if (r.out < 1) return null;
  r.errand = r.begun = null;
  return { id, did: arrive(r, thing, p) };
}

// What there is to do where the thing is.
function arrive(r: Robin, thing: Thing, p: Progress): 'snow' | 'dark' | 'took' {
  if (thing.cover && !p.open.includes(thing.id)) {
    if (thing.cover === 'dark') return 'dark';
    uncover(p, [thing], thing.at, 'robin');
    return 'snow';
  }
  r.carries = thing.id;
  r.from = { x: r.x, y: r.y };
  return 'took';
}

function bring(r: Robin, id: string, p: Progress, star: { x: number; y: number }, dt: number): RobinEvent | null {
  r.out = 1 - after(1 - r.out, dt);
  place(r, star, 1 - r.out);
  if (r.out > 0) return null;
  if (!p.found.includes(id)) p.found.push(id);
  r.carries = null;
  return { id, did: 'brought' };
}

// How much of a flight is done a moment later. Rounding must not cost a frame at the end.
function after(done: number, dt: number): number {
  const next = done + dt / FLIGHT;
  return next > 1 - 1e-9 ? 1 : next;
}

// `to` may be far off the picture: it flies to the limit nearest to it.
function place(r: Robin, to: { x: number; y: number }, done: number): void {
  const eased = done * done * (3 - 2 * done), end = held(r.room, to.x, to.y);
  const at = held(r.room, r.from.x + (end.x - r.from.x) * eased, r.from.y + (end.y - r.from.y) * eased);
  r.x = at.x;
  r.y = at.y;
}

/** What hangs high that the bird touches now, by number, and the nearest that it is close to but does not touch. */
export function touches(r: Robin, seen: SeenHigh[], aspect: number): { on: number[]; near: number | null } {
  const off = (s: SeenHigh) => Math.hypot((s.x - r.x) * aspect, s.y - r.y), touched = (s: SeenHigh) => off(s) <= BIRD + s.r;
  const lit = seen.filter((s) => s.far <= LIGHTS);
  const [nearest] = lit.filter((s) => !touched(s) && off(s) <= BY).sort((a, b) => off(a) - off(b));
  return { on: lit.filter(touched).map((s) => s.i), near: nearest?.i ?? null };
}

/** Lights what has been touched, for good. Gives those that came on just now. */
export function ring(p: Progress, touched: number[]): number[] {
  const came = [...new Set(touched)].filter((i) => !p.rung.includes(i));
  p.rung.push(...came);
  return came;
}

export type Hint = { quiet: number; soon: number }; // seconds without progress, and until it shows what comes next (0: nothing to show)
export const newHint = (): Hint => ({ quiet: 0, soon: 0 });

/** Whether the robin shows the way now: a moment after something has been finished, and when nothing has moved forward for a while. */
export function stepHint(h: Hint, now: { forward: boolean; finished: boolean; busy: boolean }, dt: number): boolean {
  dt = Math.min(dt, LONGEST);
  if (now.finished || (now.busy && h.soon > 0)) h.soon = PAUSE; // busy: the whole moment again once the view is back
  h.quiet = now.forward || now.finished || now.busy ? 0 : h.quiet + dt;
  if (now.busy) return false;
  const due = h.soon > 0 && (h.soon -= dt) < 1e-6; // many short frames do not add up exactly
  if (!due && h.quiet < HINT - 1e-6) return false;
  h.quiet = h.soon = 0;
  return true;
}

export type Linger = { stood: number }; // seconds without a break where the key helps
export const newLinger = (): Linger => ({ stood: 0 });

/** Whether to show the key: somebody has stood where it helps for a little and not used it. */
export function stepLinger(l: Linger, helps: boolean, dt: number): boolean {
  l.stood = helps ? l.stood + Math.min(dt, PAUSED) : 0;
  return l.stood >= LINGER - 1e-6; // many short frames do not add up exactly
}
