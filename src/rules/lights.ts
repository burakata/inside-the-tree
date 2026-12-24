// Which bulbs along the main way are on. They come on a little ahead of the star and stay on.
export const AHEAD = 4.5;

export type Passed = { front: number; lit: number[] };

/** `front` is how far the light has come, `at` where the star is. `lit` are the bulbs that came on just now. */
export function passBulbs(front: number, at: number, bulbs: number[]): Passed {
  const next = Math.max(front, at + AHEAD);
  return { front: next, lit: bulbs.flatMap((bulb, i) => (bulb > front && bulb <= next ? [i] : [])) };
}

const SWEEP = 45; // metres a second: fast enough to be a sight, slow enough to be followed

/** How far the light has come after dt seconds of sweeping on to `until`, 45 metres a second. Never goes back. */
export function sweep(front: number, until: number, dt: number): number {
  return Math.max(front, Math.min(until, front + SWEEP * dt));
}
