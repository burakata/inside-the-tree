// Cookie Bough: from the bough where the star lands, round the trunk past the bakery, up to the clearing.
// The trunk stands at 0, 0. Lengths are in metres of the small world: the star is about 1.8 tall.
import { ahead, beside, lengthOf, spotAt, trace, type Ground, type Solid, type Spot, type Vec, type Way } from '../rules/ground.ts';
import type { Ride, RideBulb } from '../rules/ride.ts';
import type { Thing } from '../rules/wishes.ts';
import type { Branch, Door, High, Place, Roof } from './place.ts';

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
const GATE = { main: 9.7, tower: 3.25 }, FIRST_POST = 13.4, BETWEEN = 7.4, EACH = 4; // the lights begin behind the gate, with four bulbs between two posts
const posts = Array.from({ length: Math.floor((mainLength - FIRST_POST - 8) / BETWEEN) + 1 }, (_, i) => FIRST_POST + i * BETWEEN);

// The small square at the end of the roof twig, with three roofs round it on the side away from the twig, named as they lie for
// whoever comes along it. Each has a cushion of snow to bounce on, and behind that the part of the house with the chimney.
const COURT = at(-20.6, 12.2, 20.6), COURT_R = 4.4;
const CUSHION = { far: 4.7, up: 0.8, r: 2.3, bounce: 12 }, BEHIND = 2.8; // far: from the middle of the square. BEHIND: how much further the back is
// The round front of a house holds whoever walks, from `below` the square to `above` it, but not one that jumps onto the roof.
const FRONT = { r: 1.8, below: 1.2, above: 0.3 }, REAR = { r: 0.95, asides: [-0.9, 0, 0.9], below: 1, high: 6 }; // REAR: the wall with the window, three round things side by side. below: below the height of the cushion
function roofAt(id: string, degrees: number): Roof {
  const out = (far: number): Vec => {
    const p = round(degrees, far, COURT.y + CUSHION.up);
    return at(COURT.x + p.x, p.y, COURT.z + p.z);
  };
  return { id, at: out(CUSHION.far), back: out(CUSHION.far + BEHIND) };
}
const TOWARDS = 184, roofs = [roofAt('roof-left', TOWARDS - 52), roofAt('roof-middle', TOWARDS), roofAt('roof-right', TOWARDS + 52)]; // TOWARDS: which way the twig leads into it

const land: Ground = {
  ways: [
    ...main,
    side('snow-twig', 1.6, [at(56, 0.1, 27.5), at(63, 0.6, 35), at(63.5, 1.4, 46), at(54, 2.2, 54.5)]),
    side('hollow', 1.8, [
      at(50, 0, 36), at(50, -1.4, 26.5), at(48.5, -4.2, 15.5), at(43, -6.2, 8), at(34, -6.6, 9.5),
      at(27, -5, 18), at(20, -2.6, 21.5), at(12.5, 0.2, 18), round(65, 14.7, 2.98),
    ]),
    side('roof-twig', 1.5, [round(462, 10.8, 14.9), at(-5, 14.7, 18), at(-10.5, 13.4, 21), at(-17, 12.3, 20.9)]),
    side('quiet-twig', 1.7, [at(-46, 22.1, 3), at(-50, 23.4, 14), at(-46, 24.8, 26), at(-36, 26, 34)]),
  ],
  pads: [
    { id: 'landing', at: at(71, 1.4, 1), r: 5, main: 0 },
    { id: 'bakery', at: round(148, 18, 3.6), r: 6 },
    { id: 'clearing', at: at(-85.5, 25, -37.5), r: 8, main: mainLength },
    { id: 'roofs', at: COURT, r: COURT_R },
    ...roofs.map((roof) => ({ id: roof.id, at: roof.at, r: CUSHION.r, bounce: CUSHION.bounce })),
  ],
};

// A place beside or over a way: how far along it, how far to its left, how high over its middle line.
const MAIN_WAY = 'main-bough'; // `ahead` goes on from it along the whole main way
const over = (id: string, far: number, left: number, high: number): Vec => {
  const [p, a, b] = [0, -0.7, 0.7].map((more) => ahead(land, { id, s: far } as Spot, more)) as [Vec, Vec, Vec], long = Math.hypot(b.x - a.x, b.z - a.z);
  return at(p.x + ((b.z - a.z) / long) * left, p.y + high, p.z + ((a.x - b.x) / long) * left);
};

// The gingerbread child stands off the rim, far enough out that nobody walks into it. It is met before the first side way leaves, so that
// nobody misses it, on the side without lights and canes, and on a mound, so that its chest is seen past the star.
const MOUND = 0.55, ginger = over(MAIN_WAY, 27, -3.45, MOUND);

// Its three sugar buttons, each lying on the snow. With two players the first lies on the end of a bough that hangs in from the
// side, with nothing near it that the star could stand on.
const lying = (p: Vec): Vec => ({ ...p, y: spotAt(land, p)!.y });
const twig = land.ways.find((way) => way.id === 'snow-twig')!;
const things: Thing[] = [
  { id: 'button-plain', at: lying(beside(land, 288, 0).p), high: over(MAIN_WAY, 302, -5.4, 4.6) },
  { id: 'button-snow', at: lying(ahead(land, { id: twig.id, s: lengthOf(twig) - 1.2 } as Spot, 0)), cover: 'snow' },
  // In a pine cone at the bottom of the hollow, to one side, so that there is room to walk past.
  { id: 'button-dark', at: lying(at(43.25, -6.2, 6.92)), cover: 'dark' },
];

// The oven at the bakery. The main way is all lit before its light starts on the rest, further along than any of it.
const oven: Place['oven'] = { at: lying(round(145, 10.9, 3.6)), from: mainLength + 14, to: mainLength + 14 + 105, aside: [131, 169] };

// Iced cookies on the side without lights, the first of them right behind the gate. Not at the gingerbread child, not at the trunk, and not over or beside a side way, where the star would walk into their feet.
const FIRST_COOKIE = GATE.main + 7;
const bySideWay = (p: Vec) => land.ways.some(({ main: on, points, half }) => on === undefined
  && points.some((q, i) => Math.abs(q.y - p.y) < 3 && Math.hypot(q.x - p.x, q.z - p.z) < half[i]! + 1.2));
const cookies = Array.from({ length: Math.floor((mainLength - FIRST_COOKIE) / 14.8) + 1 }, (_, i) => beside(land, FIRST_COOKIE + i * 14.8, -2.75).p)
  .filter((p) => Math.hypot(p.x, p.z) > 14 && Math.hypot(p.x - ginger.x, p.z - ginger.z) >= 4 && !bySideWay(p));

// Three houses round the square, with their doors at its edge.
const square = land.pads.find((pad) => pad.id === 'bakery')!;
function houseAt(turn: number, size: number, tall: number): Place['houses'][number] {
  const out = Math.atan2(square.at.z, square.at.x) + turn, far = square.r + 1.35 * size;
  return { at: at(square.at.x + Math.cos(out) * far, square.at.y, square.at.z + Math.sin(out) * far), size, tall };
}
const houses = [houseAt(-0.75, 1, 2.1), houseAt(0.08, 1.15, 2.5), houseAt(0.95, 0.95, 2)];

// Strings of bulbs high across the ways, like lights over a street: on which way, how far along it, how far to the left they begin and
// end, and how high the middle hangs. Where the way climbs round the trunk they hang beside it, or they would be above the picture.
type Across = [way: string, far: number, from: number, to: number, high: number];
const ACROSS: Across[] = [
  [MAIN_WAY, 6, -4, 10.5, 6.1], ...[22, 37, 52, 67, 82, 97, 112].map((far): Across => [MAIN_WAY, far, -5.5, 5.5, 5.3]),
  ...[142, 154, 166, 178].map((far): Across => [MAIN_WAY, far, -1.4, 4.6, 5.1]),
  ...[192, 203, 214, 225].map((far): Across => [MAIN_WAY, far, 2.4, 7, 3.2]),
  ...[244, 257, 270, 283, 316, 328, 341].map((far): Across => [MAIN_WAY, far, -5.5, 5.5, 5.3]),
  ['snow-twig', 12, -4.5, 4.5, 5.3], ['snow-twig', 27, -4.5, 4.5, 5.3],
  ['hollow', 13, -4.5, 4.5, 5.2], ['hollow', 52, -4.5, 4.5, 5.2], ['hollow', 66, -4.5, 4.5, 5.2],
  ['roof-twig', 8, -4.5, 4.5, 5.3], ['roof-twig', 17, -4.5, 4.5, 5.3],
  ['quiet-twig', 12, -4.5, 4.5, 5.3], ['quiet-twig', 27, -4.5, 4.5, 5.3],
];
const SAG = 1.3, ON_STRING = 5; // how much higher the ends hang than the middle, and how many bulbs there are on each
const strings: High[] = ACROSS.flatMap(([way, far, from, to, high], string) => Array.from({ length: ON_STRING }, (_, i) => {
  const part = (i + 0.5) / ON_STRING;
  return { at: over(way, far, from + (to - from) * part, high + SAG * (2 * part - 1) ** 2), r: i === 2 ? 0.85 : 0.6, string };
}));
// One more in a bow behind the three chimneys, so that the robin has something to light while the star bounces.
const bow: High[] = Array.from({ length: ON_STRING }, (_, i) => {
  const part = (i + 0.5) / ON_STRING, p = round(TOWARDS + 95 * (part - 0.5), 9.1, COURT.y + 6 + SAG * (2 * part - 1) ** 2);
  return { at: at(COURT.x + p.x, p.y, COURT.z + p.z), r: i === 2 ? 0.85 : 0.6, string: ACROSS.length };
});
// Large glass baubles beside the main way, and the largest behind the clearing at its end: how far along, how far to the left, how high, how big.
const BESIDE: [number, number, number, number][] = [
  [9, -8, 1.7, 2.1], [27, 8, 2.2, 1.5], [82, -6.6, 1.9, 1.9], [112, -6.2, 2.4, 1.6], [252, -6.6, 1.9, 2.1], [292, -6.8, 2.2, 1.8], [318, 7.4, 1.8, 1.7],
];
const top = land.pads.find((pad) => pad.id === 'clearing')!, behind = 1 + (top.r + 6.5) / Math.hypot(top.at.x, top.at.z);
const baubles: High[] = [
  ...BESIDE.map(([far, left, high, r]) => ({ at: over(MAIN_WAY, far, left, high + r / 2), r })),
  { at: at(top.at.x * behind, top.at.y + 4.6, top.at.z * behind), r: 4.4 },
];

// The garland down from the clearing: out over the dark room, once and a half round the trunk with the big drop after the strings of
// lights before the gate, and from outside to the landing. The first point and the last are where the shell stands, just outside the
// rim of the clearing and of the landing, so that nobody ever walks into it.
const GARLAND = trace([
  at(-84.4, 25.35, -46.7), at(-83.6, 24.9, -52), at(-78, 23.4, -61.5), at(-64, 21.9, -68), at(-46, 22.6, -64), at(-28, 23.4, -53),
  round(270, 41, 22.2), round(296, 36, 21.6), round(322, 34, 23.2), round(348, 34, 23.6), round(374, 36, 23), round(400, 38, 22.2),
  round(424, 41, 18.8), round(448, 43, 14.6), round(470, 44, 11.6), round(494, 43, 10.6), round(518, 40, 11.2), round(542, 37, 9.4), round(566, 37, 7.2),
  round(590, 39, 7.4), round(614, 44, 7), round(636, 52, 5.4), round(655, 62, 5), round(671, 72, 4.4), round(684, 80, 3.4), round(693, 82.5, 2.7),
  at(79.6, 2.1, -9.6), at(75.4, 1.62, -3.4),
]);

// Its bulbs hang in the rhythm of the carol, so that whoever leans after them plays the tune: its first line, its third and its last. In
// each bar the tune is on one side. On the first beat and the third one hangs on the other side too, for the robin or for another ride.
const LINE = [1.5, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 1.5, 0.5, 1, 1, 2], MIDDLE = [1.5, 0.5, 1, 1, 1.5, 0.5, 1, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, 1, 1, 2]; // how many beats each note is long
const BEAT = 0.52, FIRST_BULB = 2.9, SIDE_OF_BAR = [-1, -1, 1, 1, -1, 1, -1, 1, -1, -1, 1, 1] as const; // seconds
let beat = 0;
const along: RideBulb[] = [LINE, MIDDLE, LINE].flatMap((line, part) => line.flatMap((long, i) => {
  const side = SIDE_OF_BAR[Math.floor(beat / 4)]!, t = FIRST_BULB + beat * BEAT, note = i + LINE.length * (part && part + 1), strong = beat % 2 === 0;
  beat += long;
  return [{ t, side, note }, ...(strong ? [{ t, side: -side as -1 | 1, note }] : [])];
}));
const ride: Ride = { id: 'garland', points: GARLAND, seconds: 30, to: lying(at(73, 1.4, -1)), bulbs: along };

const upright = ({ x, y, z }: Vec, r: number, high: number): Solid => ({ x, y, z, r, high });
const solids = [
  ...posts.map((far) => upright(beside(land, far).p, 0.15, 3)),
  ...cookies.map((p) => upright(p, 0.6, 2.2)),
  ...[-1, 1].map((m) => upright(beside(land, GATE.main, m * GATE.tower).p, 0.6, 4)),
  ...houses.map((house) => upright(house.at, 1.45 * house.size, 4)),
  upright(things.find((thing) => thing.id === 'button-dark')!.at, 0.45, 2), // the pine cone
  ...roofs.flatMap(({ at: cushion, back }) => [
    upright({ ...cushion, y: COURT.y - FRONT.below }, FRONT.r, FRONT.below + FRONT.above),
    ...REAR.asides.map((aside) => upright(
      at(back.x + ((back.z - cushion.z) / BEHIND) * aside, cushion.y - REAR.below, back.z - ((back.x - cushion.x) / BEHIND) * aside), REAR.r, REAR.high)),
  ]),
  { x: 0, z: 0, r: 9.55, y: -50, high: 150 }, // the trunk, with the doors and windows on it
];

// Little numbered doors in hollow logs, for whoever looks into corners. Each stands off the rim, on a mound of snow, so that nobody walks into it.
const door = (n: number, from: Vec, towards: Vec): Door => ({ n, at: from, faces: Math.atan2(towards.x - from.x, towards.z - from.z) });
// Beside a way, facing its middle a little before it, so that whoever comes along sees it.
const byWay = (n: number, way: string, far: number, left: number): Door => door(n, over(way, far, left, 0), over(way, far - 4, 0, 0));
// One past the end of the quiet twig, turned aside, so that whoever turns round there does not have it right behind them.
const quiet = land.ways.find((way) => way.id === 'quiet-twig')!, TIP = quiet.points.at(-1)!, BEFORE_TIP = over(quiet.id, lengthOf(quiet) - 0.7, 0, 0);
const PAST = 3.35, ASIDE = Math.atan2(TIP.x - BEFORE_TIP.x, TIP.z - BEFORE_TIP.z) - (35 * Math.PI) / 180;
// And one as high as the roofs, just past the right one, for a bounce or the robin. There it hides neither the chimney nor its bubble.
const aloft = round(TOWARDS + 78, 8, COURT.y + 3.5);
const doors: Door[] = [
  byWay(3, MAIN_WAY, 98, -4.2),
  byWay(8, MAIN_WAY, 320, -4.2),
  byWay(17, 'hollow', 50, -3.4),
  door(12, at(TIP.x + Math.sin(ASIDE) * PAST, TIP.y, TIP.z + Math.cos(ASIDE) * PAST), over(quiet.id, lengthOf(quiet) - 4, 0, 0)),
  { n: 21, at: at(COURT.x + aloft.x, aloft.y, COURT.z + aloft.z), faces: Math.atan2(0.8, 0.6), high: true },
];

// Fir branches that lean in over a way from its rim: on which way, how far along it, how far to the left of its middle the tip is and how
// high, and what it carries: snow, or a bauble of this size. They stand on the side without lights, between the cookies, and leave the
// gate, the child, the doors and the third button free. Whoever only holds forward runs into the first of each kind, and into every
// second or third after that. The others are a step aside, and those at 3.75 a jump.
type Leaning = [way: string, far: number, left: number, high: number, carries: 'snow' | number | null];
const LEANING: Leaning[] = [
  [MAIN_WAY, 6.4, -0.55, 2.3, 0.42], [MAIN_WAY, 13.2, -0.35, 1.95, 'snow'],
  [MAIN_WAY, 32.5, -0.6, 1.7, null], [MAIN_WAY, 37, -0.85, 2.4, 0.5], [MAIN_WAY, 50.5, -1.1, 1.95, 'snow'], [MAIN_WAY, 55.5, -1.3, 2.2, 0.36],
  [MAIN_WAY, 66, -1.2, 1.95, 'snow'], [MAIN_WAY, 71, -1.1, 3.75, 0.46], [MAIN_WAY, 80.5, -0.6, 1.7, null], [MAIN_WAY, 86, -0.75, 2.3, 0.4],
  [MAIN_WAY, 109, -1.1, 1.95, 'snow'], [MAIN_WAY, 113.5, -1.2, 2.4, 0.48],
  [MAIN_WAY, 248, -0.65, 2.3, 0.4], [MAIN_WAY, 258.5, -1.1, 1.95, 'snow'], [MAIN_WAY, 263.5, -1.2, 2.2, 0.5], [MAIN_WAY, 274, -0.55, 1.95, 'snow'],
  [MAIN_WAY, 278.5, -1.2, 3.75, 0.44], [MAIN_WAY, 293, -1, 1.95, 'snow'], [MAIN_WAY, 307, -1.1, 2.3, 0.38], [MAIN_WAY, 332.5, -0.5, 1.95, 'snow'], [MAIN_WAY, 337, -1.1, 2.4, 0.5],
  ['snow-twig', 9, 0.4, 1.95, 'snow'], ['snow-twig', 17, -0.4, 2.3, 0.4],
  ['hollow', 9, -0.5, 1.95, 'snow'], ['hollow', 20, 0.5, 2.3, 0.44], ['hollow', 60, -0.5, 1.7, null],
  ['roof-twig', 12, 0.4, 2.3, 0.4], ['quiet-twig', 9, -0.4, 1.95, 'snow'], ['quiet-twig', 17, 0.4, 2.3, 0.46],
];
const CORD = 0.24, SLANTS = { snow: -1.3, other: 0.9 }; // how long the cord of a bauble is, and how much further along the root of a branch is than its tip: snow is seen on its upper side by whoever comes
const branches: Branch[] = LEANING.map(([way, far, left, high, carries]) => {
  const wide = land.ways.find(({ id }) => id === way)!.half[0]!, side = Math.sign(way === MAIN_WAY ? -1 : left);
  return {
    from: over(way, far + (carries === 'snow' ? SLANTS.snow : SLANTS.other), side * (wide + 0.15), -0.25),
    to: over(way, far, left, high),
    ...(carries === 'snow' && { snow: true as const }),
    ...(typeof carries === 'number' && { bauble: { r: carries, long: carries * 1.36 + CORD } }),
  };
});

export const cookieBough: Place = {
  id: 'cookie-bough',
  start: at(70, 1.4, 1.2),
  mainLength,
  gate: GATE,
  cookies,
  houses,
  sights: [round(148, 9.6, 3.6)], // the bakery
  posts,
  bulbs: posts.slice(1).flatMap((_, i) =>
    Array.from({ length: EACH }, (_, k) => FIRST_POST + (i + (k + 0.5) / EACH) * BETWEEN)),
  ground: { ...land, solids },
  high: [...strings, ...bow, ...baubles],
  things,
  ride,
  oven,
  branches,
  doors,
  residents: [{ id: 'ginger', at: ginger }, { id: 'mouse', at: GARLAND[0]! },
    { id: 'neighbours', at: { ...roofs[1]!.back, y: roofs[1]!.back.y + 1 } }],
  wishes: [{ id: 'buttons', from: 'ginger', needs: things.map((thing) => thing.id) }, { id: 'mouse', from: 'mouse', needs: [], small: true },
    { id: 'chimneys', from: 'neighbours', needs: roofs.map((roof) => roof.id), small: true }],
  roofs,
};
