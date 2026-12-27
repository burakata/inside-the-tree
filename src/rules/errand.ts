// A resident on its way somewhere: along the middle of the main way, from where it waits to where it is going.
import { beside, type Ground, type Vec } from './ground.ts';

// run: metres to each point. arrives: seconds until it is there. cut: the second at which it is suddenly further along, as at a cut in a
// film, or null when nothing is left out.
export type Errand = { points: Vec[]; run: number[]; arrives: number; cut: number | null };

export const JOY = 1.6; // seconds of jumping for joy first
const PACE = 8.5, STEP = 1.5; // metres a second, and between two points
const FIRST = 14, LAST = 26; // metres that are seen of a long run: from where it sets off, and up to where it is going

export function errand(g: Ground, mainLength: number, from: Vec, to: Vec): Errand {
  const start = nearest(g, mainLength, from), end = nearest(g, mainLength, to), way = Math.sign(end - start) || 1;
  const points = [from];
  for (let main = start + way * STEP; (end - main) * way > STEP; main += way * STEP) points.push(beside(g, main, 0).p);
  points.push(to);
  const run = [0];
  points.forEach((p, i) => {
    if (i) run.push(run[i - 1]! + far(p, points[i - 1]!));
  });
  const whole = { points, run, arrives: JOY + run.at(-1)! / PACE, cut: null };
  return run.at(-1)! > FIRST + LAST ? shortened(whole) : whole;
}

// Only the first and the last of it. The two points on both sides of the cut have the same number in `run`, so no time passes between them.
function shortened(whole: Errand): Errand {
  const { points, run } = whole, left = run.at(-1)! - FIRST - LAST, on = FIRST + left; // on: where it is again
  const before = run.filter((metres) => metres < FIRST).length, after = run.findIndex((metres) => metres > on);
  const at = (metres: number) => onErrand(whole, JOY + metres / PACE).p;
  return {
    points: [...points.slice(0, before), at(FIRST), at(on), ...points.slice(after)],
    run: [...run.slice(0, before), FIRST, FIRST, ...run.slice(after).map((metres) => metres - left)],
    arrives: JOY + (FIRST + LAST) / PACE,
    cut: JOY + FIRST / PACE,
  };
}

/** Where it is so many seconds after its wish came true, and which way it faces. */
export function onErrand({ points, run }: Errand, since: number): { p: Vec; face: number; running: boolean } {
  const gone = Math.min(Math.max(since - JOY, 0) * PACE, run.at(-1)!);
  const i = Math.max(1, run.findIndex((metres) => metres >= gone)), a = points[i - 1]!, b = points[i]!;
  const part = (gone - run[i - 1]!) / (run[i]! - run[i - 1]! || 1);
  return {
    p: { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part },
    face: Math.atan2(b.x - a.x, b.z - a.z),
    running: gone > 0 && gone < run.at(-1)!,
  };
}

const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function nearest(g: Ground, mainLength: number, p: Vec): number {
  let best = 0, least = Infinity;
  for (let main = 0; main <= mainLength; main += 0.5) {
    const away = far(beside(g, main, 0).p, p);
    if (away < least) [best, least] = [main, away];
  }
  return best;
}
