// Which bulbs along the main way are on. They come on a little ahead of the star and stay on.
export const AHEAD = 4.5;

export type Passed = { front: number; lit: number[] };

/** `front` is how far the light has come, `at` where the star is. `lit` are the bulbs that came on just now. */
export function passBulbs(front: number, at: number, bulbs: number[]): Passed {
  const next = Math.max(front, at + AHEAD);
  return { front: next, lit: bulbs.flatMap((bulb, i) => (bulb > front && bulb <= next ? [i] : [])) };
}
