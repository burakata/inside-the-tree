// Where a piece of paper hangs beside the robin without hiding anything. All in half heights of the picture, from its middle.
import type { Box } from '../rules/robin.ts';
import { clamp } from './shapes.ts';

export type { Box } from '../rules/robin.ts';
export type Place = { name: string; x: number; low: number; below: boolean; cost: number; free: boolean }; // x: its middle. low: its lower edge. below: it hangs under the robin. cost: how far from where it would best be

const GAP = 0.15; // from the middle of the robin to the paper
const ABOVE = 0.1, STAYS = 0.2; // how much better above is than below, and how much better another place has to be

/** Every place it could have: right above or below the robin, or against an edge of what has to stay in sight. `edge`: how far from the middle it may reach. */
export function places(robin: { x: number; y: number }, { wide, tall }: { wide: number; tall: number }, edge: { x: number; y: number }, keep: Box[]): Place[] {
  const half = wide / 2, above = robin.y + GAP, under = robin.y - GAP - tall;
  const xs = [robin.x, ...keep.flatMap(({ left, right }) => [left - half, right + half])].map((x) => clamp(x, half - edge.x, edge.x - half));
  const lows = [above, under, ...keep.flatMap(({ low, high }) => [high, low - tall])].map((low) => clamp(low, -edge.y, edge.y - tall));
  return lows.flatMap((low, k) => xs.map((x, i) => {
    const below = low + tall / 2 < robin.y;
    return {
      name: `${below} ${k} ${i}`, x, low, below,
      cost: Math.hypot(x - robin.x, low - (below ? under : above)) + (below ? ABOVE : 0),
      free: keep.every((it) => it.right < x - half + 1e-6 || it.left > x + half - 1e-6 || it.low > low + tall - 1e-6 || it.high < low + 1e-6),
    };
  }));
}

/** The best of them. Where it hangs `now` will do for as long as nothing is hidden and no other place is much better. */
export function choose(all: Place[], now: string): Place {
  const old = all.find(({ name }) => name === now), [best] = all.filter(({ free }) => free).sort((a, b) => a.cost - b.cost);
  if (!best) return old ?? all[0]!;
  return old?.free && old.cost < best.cost + STAYS ? old : best;
}
