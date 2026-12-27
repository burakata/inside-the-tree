// The picture on the map. It is drawn from the place's own ways, so that it is always true. No words, and nothing is counted.
import { SUGAR } from '../draw/folk.ts';
import { dice, noise3 } from '../draw/shapes.ts';
import { COLOURS, trunkRadius } from '../draw/tree.ts';
import type { Place } from '../places/place.ts';
import type { Goal } from '../rules/goal.ts';
import { beside, type Pad, type Vec, type Way } from '../rules/ground.ts';
import { ASLEEP, bakery, button, CHILD, GATE, HOUSE, n, STAR, TWINKLE, windowIn } from './small-pictures.ts';

export type Shown = { star: Vec; front: number; goal: Goal; rides: boolean }; // front: how far the light has come along the main way. rides: down the garland, which is only drawn then: nobody can walk on it
type Point = { x: number; y: number };
type Piece = { way: Way; points: Vec[]; main: number[]; behind: boolean; high: number }; // of a way, all of it before or all of it behind the trunk

const TRUNK = trunkRadius(5);
// From which side the tree is looked at, how much of the depth is seen, and how much more than that of the height.
const WIDE = { turn: 84, deep: 0.5, high: 1.25 }, TALL = { turn: 49, deep: 1, high: 2.4 };
// Snow, and biscuit where the way winds round the trunk: in the dark and in the light.
const GROUND = { snow: { under: '#2b1d1a', dark: ['#6f83b0', '#91a4cc'], light: ['#ffe3b4', '#fffaf0'] }, biscuit: { under: '#4a2a14', dark: ['#7d5330', '#8a5e38'], light: ['#d08a48', '#dd9c58'] } };

/** Two pictures of the same size, one over the other: the tree, and above it what moves. */
export function mapPicture(place: Place, wide: number, high: number, { star, front, goal, rides }: Shown): string {
  const { ground, oven } = place, { roll, chance } = dice(5), allLit = front >= oven.to;
  const look = wide > high ? WIDE : TALL, turn = (look.turn * Math.PI) / 180, near = { x: Math.cos(turn), z: Math.sin(turn) };
  const depth = (p: Vec) => p.x * near.x + p.z * near.z;
  const flat = (p: Vec): Point => ({ x: p.x * near.z - p.z * near.x, y: depth(p) * look.deep - p.y * look.high });

  // As large as it goes, with room for what stands on the ways. `u` is the size of the small pictures.
  const u = wide > high ? Math.min(wide / 1000, high / 580) : Math.min(wide / 420, high / 760);
  const rim = ground.pads.flatMap(({ at, r }) => [-r, r].map((far) => ({ x: at.x + far * near.z, y: at.y, z: at.z - far * near.x })));
  const all = [...ground.ways.flatMap((way) => way.points), ...rim, ...(rides ? place.ride.points : [])].map(flat), xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], room = { side: 26 * u, top: 80 * u, bottom: 40 * u };
  const scale = Math.min((wide - 2 * room.side) / (right - left), (high - room.top - room.bottom) / (bottom - top));
  const aside = (wide - (left + right) * scale) / 2, below = (high + room.top - room.bottom - (top + bottom) * scale) / 2;
  const on = (p: Vec, lift = 0): Point => {
    const { x, y } = flat(p);
    return { x: x * scale + aside, y: (y - lift * look.high) * scale + below };
  };
  const line = (points: Vec[], lift = 0) => through(points.map((p) => on(p, lift)));
  const put = (p: Vec, size: number, picture: string, thin = 1) => set(on(p), size, picture, thin);
  const set = (p: Point, size: number, picture: string, thin = 1) => `<g transform="translate(${at(p)}) scale(${n(size * u * thin)} ${n(size * u)})">${picture}</g>`;
  const middle = on({ x: 0, y: 0, z: 0 }).x, half = TRUNK * scale;

  // Side ways come first, so that the main way lies over the place where they leave it.
  const pieces = ground.ways.flatMap(cut).sort((a, b) => Number(b.way.main === undefined) - Number(a.way.main === undefined) || a.high - b.high);
  const roads = (behind: boolean) => {
    const these = pieces.filter((piece) => piece.behind === behind);
    return these.map(glow).join('') + these.map(road).join('');
  };
  const size = `xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="0 0 ${wide} ${high}"`;
  return `<svg ${size}>${DEFS}<rect width="${wide}" height="${high}" fill="url(#air)"/>${sleeping()}${flakes()}
    ${roads(true)}${garland(true)}${trunk()}${clearings(false)}${roads(false)}${clearings(true)}${bulbs()}${highBoughs()}${garland(false)}${stands()}</svg><svg class="moving" ${size}>${marks()}</svg>`;

  // Cuts the ledge and the stair where they go behind the trunk and where they come out again.
  function cut(way: Way): Piece[] {
    const found: Piece[] = [];
    let run = way.main ?? NaN;
    way.points.forEach((p, i) => {
      const before = way.points[i - 1], from = run, behind = way.kind !== 'bough' && depth(p) < 0;
      if (before) run += Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z);
      if (found.at(-1)?.behind !== behind) found.push({ way, points: before ? [before] : [], main: before ? [from] : [], behind, high: p.y });
      found.at(-1)!.points.push(p);
      found.at(-1)!.main.push(run);
    });
    return found;
  }

  function litPart({ way, points, main }: Piece): Vec[] {
    const lit = way.main === undefined ? (allLit ? points : []) : points.filter((_, i) => main[i]! <= front);
    return lit.length > 1 ? lit : [];
  }

  function glow(piece: Piece): string {
    const path = line(litPart(piece)), width = piece.way.half[0]! * 2 * scale;
    return Array.from({ length: 11 }, (_, i) => stroke(path, 'var(--lamp)', width + (46 - i * 4) * u, 'opacity=".05"')).join('');
  }

  function road(piece: Piece): string {
    const { way, points } = piece, lit = { way, points: litPart(piece) }, { under, dark, light } = GROUND[way.kind === 'bough' ? 'snow' : 'biscuit'];
    const layers = lying(piece, -0.9, 1, under) + lying(piece, 0, 1, dark[0]!) + lying(lit, 0, 1, light[0]!);
    if (way.kind === 'bough') return needles(piece) + layers + lying(piece, 0.3, 0.55, dark[1]!) + lying(lit, 0.3, 0.55, light[1]!);
    const planks = points.flatMap((_, i) => (i % (way.kind === 'stair' ? 2 : 3) ? [] : [plank(points, i, way.half[0]! * 0.96)])).join('');
    return layers + stroke(planks, under, 1.4 * u, 'opacity=".6"');
  }

  // What the star rides on: gold, as in the mouse's bubble, with bulbs. It goes round the trunk, so a part of it is behind.
  function garland(behind: boolean): string {
    if (!rides) return '';
    const { points } = place.ride, pieces: Vec[][] = [];
    points.forEach((p, i) => {
      if (depth(p) < 0 !== behind) return;
      if (!i || depth(points[i - 1]!) < 0 !== behind) pieces.push(i ? [points[i - 1]!] : []);
      pieces.at(-1)!.push(p);
    });
    const path = pieces.map((piece) => line(piece)).join(''), hangs = points.filter((p, i) => i % 26 === 13 && depth(p) < 0 === behind);
    return stroke(path, 'var(--lamp)', 13 * u, 'opacity=".16"') + stroke(path, '#7a4a14', 6.4 * u) + stroke(path, '#c98a2b', 4.6 * u) + stroke(path, 'var(--lamp)', 2.4 * u, `stroke-dasharray="${n(5 * u)} ${n(4 * u)}"`).replace('<path', '<path class="ride"')
      + hangs.map((p, i) => circle({ ...on(p), y: on(p).y + 5 * u }, 2.8 * u, COLOURS[i % COLOURS.length]!)).join('');
  }

  // The end of a bough under each thing that lies out of the star's reach.
  function highBoughs(): string {
    return place.things.filter((thing) => thing.at === thing.high).map(({ at: p }) => {
      const long = 15 / Math.hypot(p.x, p.z), points = Array.from({ length: 13 }, (_, i) => {
        const k = 1 - i / 11; // a little beyond the thing
        return { x: p.x * (1 - k * long), y: p.y - 0.4 + 4 * k * Math.abs(k), z: p.z * (1 - k * long) };
      });
      return road({ way: { id: 'high bough', kind: 'bough', points, half: [0.75] }, points, main: points.map(() => NaN), behind: false, high: p.y });
    }).join('');
  }

  // Snow and biscuit never have a quite straight edge. The same place always has the same one.
  function wobble(x: number, z: number): number {
    return ((noise3(x * 0.55, 3, z * 0.55) - 0.5) * 1.3 + (noise3(x * 1.7, 9, z * 1.7) - 0.5) * 0.3) * scale;
  }

  // What lies along a piece of a way, `part` as wide as the way and with round ends.
  function lying({ way, points }: Pick<Piece, 'way' | 'points'>, lift: number, part: number, colour: string): string {
    if (!points.length) return '';
    const half1 = way.half[0]! * scale * part, flat1 = points.map((p) => on(p, lift)), last = flat1.length - 1, edges: Point[] = [];
    const turnAt = (i: number) => { const a = flat1[Math.max(0, i - 2)]!, b = flat1[Math.min(last, i + 2)]!; return Math.atan2(b.y - a.y, b.x - a.x); };
    const corner = (i: number, angle: number) => {
      const p = flat1[i]!, x = Math.cos(angle), y = Math.sin(angle), far = half1 + wobble((p.x + x * half1) / scale, (p.y + y * half1) / scale);
      edges.push({ x: p.x + x * far, y: p.y + y * far });
    };
    for (let i = 0; i <= last; i++) corner(i, turnAt(i) - Math.PI / 2);
    for (let k = 1; k < 8; k++) corner(last, turnAt(last) - Math.PI / 2 + (k / 8) * Math.PI);
    for (let i = last; i >= 0; i--) corner(i, turnAt(i) + Math.PI / 2);
    for (let k = 1; k < 8; k++) corner(0, turnAt(0) + Math.PI / 2 + (k / 8) * Math.PI);
    return filled(edges, colour);
  }

  function plank(points: Vec[], i: number, wide1: number): string {
    const p = points[i]!, out = sideways(points, i);
    return through([-wide1, wide1].map((far) => on({ x: p.x + out.x * far, y: p.y, z: p.z + out.z * far })));
  }

  // Fir needles on both sides, leaning along the bough. In the light they are a warmer green.
  function needles({ way, points, main }: Piece): string {
    const dark: string[] = [], light: string[] = [], frost: string[] = [];
    points.slice(1).forEach((p, i) => {
      const out = sideways(points, i), lit = allLit || main[i]! <= front;
      for (const side of [-1, 1, -1, 1]) {
        const far = side * (way.half[0]! + roll(1.6, 3.6)), on1 = roll(0.6, 2.6);
        const hair = through([on(p, -0.3), on({ x: p.x + out.x * far - out.z * on1, y: p.y - roll(0.2, 1.2), z: p.z + out.z * far + out.x * on1 })]);
        (chance(0.12) ? frost : lit && chance(0.65) ? light : dark).push(hair);
      }
    });
    return stroke(dark.join(''), '#1f4c3d', 1.6 * u) + stroke(frost.join(''), '#7f9fc0', 1.2 * u) + stroke(light.join(''), '#3f8a64', 1.6 * u);
  }

  // Those on the main way lie over its two ends, the square before the bakery lies under the ledge.
  function clearings(onMain: boolean): string {
    return ground.pads.filter((pad) => !pad.bounce && (pad.main !== undefined) === onMain).map(clearing).join('');
  }

  function clearing({ id, at: p, r, main }: Pad): string {
    const { under, dark, light } = GROUND[id === 'bakery' ? 'biscuit' : 'snow'], [edge, inside] = front >= (main ?? oven.from) ? light : dark, c = on(p);
    const oval = (part: number, colour: string, down = 0) => filled(Array.from({ length: 60 }, (_, i) => {
      const turned = (i / 60) * Math.PI * 2, x = Math.cos(turned), y = Math.sin(turned), far = r * scale * part + wobble(x * r * 0.6, y * r * 0.6);
      return { x: c.x + x * far, y: c.y + down + y * far * look.deep };
    }), colour);
    return oval(1, under, 0.9 * look.high * scale) + oval(1, edge!) + oval(0.76, inside!);
  }

  // The trunk goes on above and below, where the rest of the tree is asleep.
  function trunk(): string {
    const bark = Array.from({ length: 17 }, (_, i) => {
      const x = middle + Math.sin((((i + 0.5) / 17) * 2 - 1) * Math.PI / 2) * half * 0.97;
      return through(Array.from({ length: 25 }, (_, k) => ({ x: x + roll(-1.7, 1.7) * u, y: (high * k) / 24 })));
    }).join('');
    return `<g mask="url(#fades)"><rect x="${n(middle - half)}" width="${n(2 * half)}" height="${high}" fill="url(#wood)"/>${stroke(bark, '#1d0f08', 1.6 * u, 'opacity=".55"')}</g>${windows()}`;
  }

  // The town: windows in the bark over the ledge and the stair, on the side that is seen.
  function windows(): string {
    return pieces.filter(({ way, behind }) => way.kind !== 'bough' && !behind).flatMap(({ points }) => points.filter((_, i) => i % 11 === 5)).map((p, i) => {
      const part = TRUNK / Math.hypot(p.x, p.z), wall = { x: p.x * part, y: p.y + 2.6, z: p.z * part }, thin = depth(wall) / TRUNK;
      return thin < 0.35 || Math.hypot(p.x - oven.at.x, p.y - oven.at.y, p.z - oven.at.z) < 6 ? '' : put(wall, 0.62, windowIn(i % 4 !== 2), thin);
    }).join('');
  }

  function bulbs(): string {
    const hidden = (at: number) => pieces.some(({ behind, main }) => behind && at > main[0]! && at < main.at(-1)!);
    return place.bulbs.filter((main, i) => i % 2 === 0 && !hidden(main)).map((main, i) => { // every other one, or they would touch
      const c = on(beside(ground, main).p, 0.6), lit = main <= front, colour = COLOURS[i % COLOURS.length]!;
      return (lit ? circle(c, 6 * u, colour, '.35') : '') + circle(c, 2.6 * u, lit ? colour : ASLEEP);
    }).join('');
  }

  function stands(): string {
    return [
      { p: beside(ground, place.gate.main, 0).p, size: 1, picture: GATE },
      ...place.houses.map((house) => ({ p: house.at, size: 0.6 * house.size, picture: HOUSE })),
      ...place.roofs.map((roof) => ({ p: roof.back, size: 0.5, picture: HOUSE })),
      { p: oven.at, size: 0.86, picture: bakery(front >= oven.from) },
    ].sort((a, b) => depth(a.p) - depth(b.p)).map(({ p, size: s, picture }) => put(p, s, picture)).join('');
  }

  // The boughs above and below, dark and far away.
  function sleeping(): string {
    return Array.from({ length: 11 }, (_, i) => {
      const side = i % 2 ? 1 : -1, y = high * (i * 0.105 - 0.03), long = wide * roll(0.35, 0.6), sag = high * roll(0.06, 0.13);
      const steps = Array.from({ length: 70 }, (_, k) => ({ x: middle + side * (half * 0.9 + (k / 69) * long), y: y + sag * (k / 69) ** 2 }));
      const hair = steps.flatMap((p, k) => [-1, 1, 1].map((m) => {
        const far = (9 + 24 * Math.sin((k / 69) * Math.PI * 0.86)) * u * roll(0.45, 1.2);
        return through([p, { x: p.x + side * far * roll(0.5, 1), y: p.y + (m * roll(0.45, 0.9) + 0.25) * far }]);
      })).join('');
      return stroke(hair, '#1b3344', 1.7 * u) + stroke(through(steps), '#17233f', 4 * u);
    }).join('');
  }

  function flakes(): string {
    return Array.from({ length: 70 }, () => circle({ x: roll(0, wide), y: roll(0, high) }, roll(0.6, 2) * u, '#cfdcf5', n(roll(0.1, 0.45)))).join('');
  }

  // Where to go, and the star itself on top of everything. Where the two are close, the bubble leans away from the star.
  function marks(): string {
    const inside = (x: number, least: number, most: number) => Math.min(Math.max(x, least * u), most); // all of the star, also while it jumps
    const to = on(goal.at), it = on(star), me = { x: inside(it.x, 26, wide - 26 * u), y: inside(it.y, 68, high - 8 * u) }, close = Math.abs(to.x - me.x) < 70 * u && me.y - to.y < 60 * u && to.y - me.y < 90 * u;
    const lean = close ? (to.x < me.x ? -44 : 44) : 0, i = place.things.findIndex((thing) => thing.id === goal.id);
    const wanted = goal.id === null ? TWINKLE : i < 0 ? CHILD : button(SUGAR[i % SUGAR.length]!);
    const bubble = `<g class="bob"><path d="M0 -4Q${lean * 0.5 - 9} -18 ${lean - 15} -32L${lean + 15} -32Q${lean * 0.5 + 9} -18 0 -4Z" fill="var(--cotton)"/>
      <circle cx="${lean}" cy="-46" r="22" fill="var(--cotton)"/><g transform="translate(${lean} -46)">${wanted}</g></g>`;
    return put(goal.at, 1.1, `<circle class="halo" r="58" fill="url(#glow)"/><ellipse class="ring" rx="26" ry="${n(26 * look.deep)}" fill="none" stroke="#fff3cf" stroke-width="3.4"/>${bubble}`) + set(me, 1.15, `<g class="bob">${STAR}</g>`);
  }
}

// The way across at one point of a line.
function sideways(points: Vec[], i: number): { x: number; z: number } {
  const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.z - a.z) / long, z: (a.x - b.x) / long };
}

const at = ({ x, y }: Point) => `${n(x)} ${n(y)}`;
const through = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${at(p)}`).join('');
const circle = ({ x, y }: Point, r: number, colour: string, opacity = '1') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${colour}" opacity="${opacity}"/>`;
const filled = (points: Point[], colour: string) => `<path d="${through(points)}Z" fill="${colour}"/>`;
const stroke = (d: string, colour: string, width: number, more = '') => (d ? `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round" ${more}/>` : '');

const stops = (...list: [number, string, number?][]) => list.map(([part, colour, opacity = 1]) => `<stop offset="${part}" stop-color="${colour}" stop-opacity="${opacity}"/>`).join('');
const DEFS = `<defs>
  <radialGradient id="air" cx=".62" cy=".3" r=".95">${stops([0, '#30457a'], [0.55, '#1c294c'], [1, 'var(--night)'])}</radialGradient>
  <linearGradient id="wood">${stops([0, '#2a160c'], [0.35, '#6b3d20'], [0.6, '#5a3219'], [1, '#23120a'])}</linearGradient>
  <linearGradient id="fade" x2="0" y2="1">${stops([0, '#3a3a3a'], [0.3, '#fff'], [0.8, '#fff'], [1, '#4a4a4a'])}</linearGradient>
  <mask id="fades" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fade)"/></mask>
  <radialGradient id="glow">${stops([0, 'var(--lamp)', 0.9], [0.45, 'var(--lamp)', 0.36], [1, 'var(--lamp)', 0])}</radialGradient>
  <radialGradient id="gold" cx=".4" cy=".35">${stops([0, '#fff0a8'], [0.55, '#ffd04a'], [1, '#f6a42c'])}</radialGradient>
</defs>`;
