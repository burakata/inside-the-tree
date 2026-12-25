// A ride down a garland: it begins when the star steps in, nothing can go wrong on it, and it ends by itself.
import type { Vec } from './ground.ts';
import { within } from './wishes.ts';

export type RideBulb = { t: number; side: -1 | 1; note: number }; // t: seconds after the start at which the ride passes it. side: -1 to the left. note: which note of the neighbourhood's carol it plays
export type Ride = { id: string; points: Vec[]; seconds: number; to: Vec; bulbs: RideBulb[] }; // to: where the star jumps out

export type Riding = { id: string; t: number; lean: number; lit: number[]; from: Vec };
// t: seconds since the shell set off. Less than 0 while the star is still jumping in, more than the ride's seconds while it jumps out.
// lean: -1 left to 1 right. lit: the bulbs that came on during this ride, by number, in the order in which they did. from: where the star jumped in from.

export const HOP = 0.7; // seconds a jump into the shell or out of it takes
export const STEP_IN = 2.2; // metres from the shell from which the star steps in by itself
const HIGH_HOP = 1.2; // how far a jump rises above the straight line
const ASIDE = 0.55; // metres the shell moves sideways when it leans all the way
const EARLY = 0.15, LATE = 0.25; // seconds before and after a bulb in which it can still be lit: loose on purpose
const STAR_LEAN = 0.3, ROBIN_OFF = 0.1; // how far to a bulb's side the star must lean, or the robin fly, to light it
const LONGEST = 0.05; // seconds in one step, so that nothing jumps after a pause

const clamp = (t: number, low: number, high: number) => Math.min(high, Math.max(low, t));
const smooth = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

export function stepsIn(ride: Ride, p: Vec, far = STEP_IN): boolean {
  return within(p, ride.points[0]!, far);
}

export function newRiding(ride: Ride, from: Vec): Riding {
  return { id: ride.id, t: -HOP, lean: 0, lit: [], from: { ...from } };
}

/** One step of the ride, with x from the keys and how far to the right of the shell the robin flies. True once it is over. */
export function stepRide(r: Riding, ride: Ride, x: number, dt: number, robin?: number): boolean {
  dt = Math.min(dt, LONGEST);
  const over = ride.seconds + HOP;
  r.t = Math.min(r.t + dt, over);
  const sliding = r.t >= 0 && r.t <= ride.seconds;
  r.lean += ((sliding ? clamp(x, -1, 1) : 0) - r.lean) * (1 - Math.exp(-6 * dt));
  for (const [i, { t, side }] of ride.bulbs.entries()) {
    if (r.t < t - EARLY || r.t > t + LATE || r.lit.includes(i)) continue;
    if (r.lean * side >= STAR_LEAN || (robin !== undefined && robin * side >= ROBIN_OFF)) r.lit.push(i);
  }
  return r.t >= over;
}

// When the shell passes each point, how fast it goes there and which way. Worked out once a ride: a ride is not changed after
// it has first been used.
type Timed = { times: Float64Array; speeds: Float64Array; along: Vec[]; far: Float64Array };
const timings = new WeakMap<Ride, Timed>();

function time(ride: Ride): Timed {
  let timed = timings.get(ride);
  if (timed) return timed;
  const { points } = ride, count = points.length;
  const far = new Float64Array(count); // metres along the garland
  for (let i = 1; i < count; i++) {
    const a = points[i - 1]!, b = points[i]!;
    far[i] = far[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  const length = far[count - 1]!;
  const heightAt = (s: number) => {
    let i = 1;
    while (i < count - 1 && far[i]! < s) i++;
    const a = points[i - 1]!, b = points[i]!;
    return a.y + (b.y - a.y) * clamp((s - far[i - 1]!) / (far[i]! - far[i - 1]! || 1), 0, 1);
  };
  // Gentle at the start, fast where it is steep, soft at the end. The drop is taken over 4 m to each side, so that it is smooth.
  const weights = Float64Array.from(far, (s) => {
    const low = Math.max(s - 4, 0), high = Math.min(s + 4, length), drop = (heightAt(low) - heightAt(high)) / (high - low || 1);
    return (0.16 + 0.84 * smooth(s / 28)) * (0.1 + 0.9 * smooth((length - s) / 34)) * clamp(1 + 3 * drop, 0.7, 1.6);
  });
  const times = new Float64Array(count);
  for (let i = 1; i < count; i++) times[i] = times[i - 1]! + (far[i]! - far[i - 1]!) / ((weights[i - 1]! + weights[i]!) / 2);
  const scale = times[count - 1]! / ride.seconds; // metres a second for a weight of 1
  for (let i = 0; i < count; i++) times[i] = times[i]! / scale;
  const along = points.map((_, i) => {
    const a = points[Math.max(i - 1, 0)]!, b = points[Math.min(i + 1, count - 1)]!;
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, long = Math.hypot(x, y, z) || 1;
    return { x: x / long, y: y / long, z: z / long };
  });
  timings.set(ride, (timed = { times, speeds: weights.map((w) => w * scale), along, far }));
  return timed;
}

const mix = (a: Vec, b: Vec, k: number): Vec => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/** Where the garland is t seconds after the shell set off, its direction there, how fast the shell goes there in metres a second, and how many metres of it lie behind. */
export function onGarland(ride: Ride, t: number): { p: Vec; along: Vec; speed: number; far: number } {
  const { times, speeds, along, far } = time(ride);
  let low = 0, high = times.length - 1; // a time before the start or after the end is held by k
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (times[middle]! <= t) low = middle;
    else high = middle;
  }
  const k = clamp((t - times[low]!) / (times[high]! - times[low]! || 1), 0, 1);
  const way = mix(along[low]!, along[high]!, k), long = Math.hypot(way.x, way.y, way.z) || 1;
  return {
    p: mix(ride.points[low]!, ride.points[high]!, k),
    along: { x: way.x / long, y: way.y / long, z: way.z / long },
    speed: speeds[low]! + (speeds[high]! - speeds[low]!) * k,
    far: far[low]! + (far[high]! - far[low]!) * k,
  };
}

/** Where the shell is: on the garland, moved level to the player's right by how far it leans. */
export function shellAt(ride: Ride, r: Riding): Vec {
  const { p, along } = onGarland(ride, r.t), off = (r.lean * ASIDE) / (Math.hypot(along.x, along.z) || 1);
  return { x: p.x - along.z * off, y: p.y, z: p.z + along.x * off };
}

// An arc from a to b, k of the way there.
function hop(a: Vec, b: Vec, k: number): Vec {
  const part = clamp(k, 0, 1), p = mix(a, b, part);
  p.y += 4 * HIGH_HOP * part * (1 - part);
  return p;
}

/** Where the star's feet are: in the shell while it slides, and on an arc while it jumps in or out. */
export function starAt(ride: Ride, r: Riding): Vec {
  const shell = shellAt(ride, r);
  if (r.t < 0) return hop(r.from, shell, (r.t + HOP) / HOP);
  if (r.t > ride.seconds) return hop(shell, ride.to, (r.t - ride.seconds) / HOP);
  return shell;
}
