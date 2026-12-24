// Cookie Bough: from the bough where the star lands, round the trunk past the bakery, up to the clearing.
// The trunk stands at 0, 0. Lengths are in metres of the small world: the star is about 1.8 tall.
import { lengthOf, trace, type Vec, type Way } from '../rules/ground.ts';
import type { Place } from './place.ts';

const at = (x: number, y: number, z: number): Vec => ({ x, y, z });
// A place seen from the trunk: which way, how far, how high.
const round = (degrees: number, far: number, y: number): Vec =>
  at(Math.cos((degrees * Math.PI) / 180) * far, y, Math.sin((degrees * Math.PI) / 180) * far);
const steps = (count: number, make: (part: number) => Vec): Vec[] =>
  Array.from({ length: count + 1 }, (_, i) => make(i / count));

const LEDGE = steps(14, (part) => round(280 * part, 11.7, 2.6 + 1.9 * part));
const STAIR = steps(11, (part) => round(296 + 225 * part, 10.8, 4.6 + 14 * part));

// One smooth line, cut into pieces afterwards, so that there is no corner where they meet.
const MAIN = trace([
  at(72, 1.4, 1), at(63.5, 1, 2.5), at(57.5, 0.5, 11), at(57, 0.1, 25), at(49, 0, 36.5), at(39.5, 0.1, 31),
  at(37, 0.3, 16), at(35.5, 0.7, 1), at(29.5, 1.2, -11), at(21, 1.8, -13), at(14.8, 2.3, -6.5),
  ...LEDGE, ...STAIR,
  at(-12.2, 18.9, -1.5), at(-17, 19.2, -8.5), at(-26, 19.8, -13), at(-36, 20.8, -8), at(-45, 22, 2),
  at(-56, 22.6, 5), at(-65, 22.6, -3), at(-69, 23, -15), at(-74, 24, -27), at(-84, 25, -36),
]);

function nearest(line: Vec[], p: Vec): number {
  const far = line.map((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
  return far.indexOf(Math.min(...far));
}

function mainPieces(): Way[] {
  const cuts = [0, nearest(MAIN, LEDGE[0]!), nearest(MAIN, STAIR[0]!), nearest(MAIN, STAIR.at(-1)!), MAIN.length - 1];
  let main = 0;
  return ([['main-bough', 'bough', 2.6], ['ledge', 'ledge', 2.2], ['stair', 'stair', 1.35], ['upper-bough', 'bough', 2.5]] as const)
    .map(([id, kind, half], i) => {
      const points = MAIN.slice(cuts[i]!, cuts[i + 1]! + 1);
      const way: Way = { id, kind, points, half: points.map(() => half), main };
      main += lengthOf(way);
      return way;
    });
}

function side(id: string, half: number, line: Vec[]): Way {
  const points = trace(line);
  return { id, kind: 'bough', points, half: points.map(() => half) };
}

const main = mainPieces(), mainLength = main.reduce((sum, way) => sum + lengthOf(way), 0);
const FIRST_POST = 6, BETWEEN = 7.4, EACH = 4; // four bulbs between two posts
const posts = Array.from({ length: Math.floor((mainLength - 14) / BETWEEN) + 1 }, (_, i) => FIRST_POST + i * BETWEEN);

export const cookieBough: Place = {
  id: 'cookie-bough',
  start: at(70, 1.4, 1.2),
  mainLength,
  posts,
  bulbs: posts.slice(1).flatMap((_, i) =>
    Array.from({ length: EACH }, (_, k) => FIRST_POST + (i + (k + 0.5) / EACH) * BETWEEN)),
  ground: {
    ways: [
      ...main,
      side('snow-twig', 1.6, [at(56, 0.1, 27.5), at(63, 0.6, 35), at(63.5, 1.4, 46), at(54, 2.2, 54.5)]),
      side('hollow', 1.8, [
        at(50, 0, 36), at(50, -1.4, 26.5), at(48.5, -4.2, 15.5), at(43, -6.2, 8), at(34, -6.6, 9.5),
        at(27, -5, 18), at(20, -2.6, 21.5), at(12.5, 0.2, 18), round(65, 14.7, 2.98),
      ]),
      side('roof-twig', 1.5, [round(462, 10.8, 14.9), at(-5, 14.9, 18), at(-12, 14.2, 21.5), at(-20.5, 12.8, 20), at(-25.5, 11.6, 14)]),
      side('quiet-twig', 1.7, [at(-46, 22.1, 3), at(-50, 23.4, 14), at(-46, 24.8, 26), at(-36, 26, 34)]),
    ],
    pads: [
      { id: 'landing', at: at(71, 1.4, 1), r: 5, main: 0 },
      { id: 'bakery', at: round(148, 18, 3.6), r: 6 },
      { id: 'clearing', at: at(-85.5, 25, -37.5), r: 8, main: mainLength },
    ],
  },
};
