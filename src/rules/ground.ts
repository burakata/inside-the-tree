// Where the star may stand: the union of ribbons (ways) and round flat pads, so forks need no
// special case. y is up.
export type Vec = { x: number; y: number; z: number };
export type Way = { id: string; kind: 'bough' | 'stair' | 'ledge'; points: Vec[]; half: number[]; main?: number };
export type Pad = { id: string; at: Vec; r: number; main?: number; bounce?: number };
export type Solid = { x: number; z: number; r: number; y: number; high: number }; // a round thing nobody walks through
export type Ground = { ways: Way[]; pads: Pad[]; solids?: Solid[] };
export type Spot = {
  id: string; s: number; d: number; half: number; y: number;
  along: { x: number; z: number }; stair: boolean; bounce: number;
};

export const STEP_UP = 0.6, DROP = 12, STEP_DOWN = 1;
export const BODY = 0.5; // half as wide as the star
const EDGE = 0.001; // how far inside an edge a held star is left
const LAYER = 2; // two places of one way further apart in height than this are two turns of it
const CHUNK = 16; // points in one box
export const RELIEF = 0.4; // no surface is further than this from its centre line in height

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const distance = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const mix = (a: Vec, b: Vec, t: number): Vec =>
  ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

/** A centripetal Catmull-Rom line through the points, sampled about `step` apart along it. */
export function trace(points: Vec[], step = 0.5): Vec[] {
  const first = points[0]!, last = points[points.length - 1]!;
  if (points.length < 2) return [{ ...first }];
  const all = [mix(points[1]!, first, 2), ...points, mix(points[points.length - 2]!, last, 2)];
  const knot = (a: Vec, b: Vec) => Math.max(Math.sqrt(distance(a, b)), 1e-4);
  const line: Vec[] = [first], along = [0];
  for (let i = 1; i + 2 < all.length; i++) {
    const p0 = all[i - 1]!, p1 = all[i]!, p2 = all[i + 1]!, p3 = all[i + 2]!;
    const a = knot(p0, p1), b = knot(p1, p2), c = knot(p2, p3);
    const curve = (k: keyof Vec, u: number) => {
      const rise = p2[k] - p1[k];
      const m1 = rise + b * ((p1[k] - p0[k]) / a - (p2[k] - p0[k]) / (a + b));
      const m2 = rise + b * ((p3[k] - p2[k]) / c - (p3[k] - p1[k]) / (b + c));
      return p1[k] + u * (m1 + u * (3 * rise - 2 * m1 - m2 + u * (m1 + m2 - 2 * rise)));
    };
    const parts = Math.ceil((distance(p1, p2) / step) * 10) + 1;
    for (let j = 1; j <= parts; j++) {
      const p = { x: curve('x', j / parts), y: curve('y', j / parts), z: curve('z', j / parts) };
      along.push(along[along.length - 1]! + distance(line[line.length - 1]!, p));
      line.push(p);
    }
  }
  const length = along[along.length - 1]!, count = Math.max(1, Math.round(length / step));
  const out: Vec[] = [{ ...first }];
  for (let n = 1, i = 1; n < count; n++) {
    const s = (length * n) / count;
    while (along[i]! < s) i++;
    out.push(mix(line[i - 1]!, line[i]!, (s - along[i - 1]!) / (along[i]! - along[i - 1]! || 1)));
  }
  out.push({ ...last });
  return out;
}

// How far along each point is, and a box round every CHUNK segments, so that far stretches are
// skipped cheaply. A way is not changed after it has first been used.
type Measured = { along: Float64Array; boxes: Float64Array }; // 6 numbers a box: x, z and y, low and high
const measures = new WeakMap<Way, Measured>();

function measure(way: Way): Measured {
  let m = measures.get(way);
  if (m) return m;
  const { points, half } = way;
  const along = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) along[i] = along[i - 1]! + distance(points[i - 1]!, points[i]!);
  const boxes = new Float64Array(Math.ceil((points.length - 1) / CHUNK) * 6);
  for (let b = 0; b * 6 < boxes.length; b++) {
    const part = points.slice(b * CHUNK, b * CHUNK + CHUNK + 1);
    const wide = Math.max(...half.slice(b * CHUNK, b * CHUNK + CHUNK + 1));
    const xs = part.map((p) => p.x), ys = part.map((p) => p.y), zs = part.map((p) => p.z);
    boxes.set([
      Math.min(...xs) - wide, Math.max(...xs) + wide,
      Math.min(...zs) - wide, Math.max(...zs) + wide,
      Math.min(...ys) - RELIEF, Math.max(...ys) + RELIEF,
    ], b * 6);
  }
  measures.set(way, (m = { along, boxes }));
  return m;
}

export function lengthOf(way: Way): number {
  return measure(way).along[way.points.length - 1]!;
}

function lattice(x: number, z: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth bumps between -0.15 and 0.15, with hills about 2 units apart. */
export function snow(x: number, z: number): number {
  const u = x / 2, w = z / 2, i = Math.floor(u), k = Math.floor(w);
  const a = (u - i) * (u - i) * (3 - 2 * (u - i)), b = (w - k) * (w - k) * (3 - 2 * (w - k));
  const near = lattice(i, k) + (lattice(i + 1, k) - lattice(i, k)) * a;
  const far = lattice(i, k + 1) + (lattice(i + 1, k + 1) - lattice(i, k + 1)) * a;
  return (near + (far - near) * b) * 0.3 - 0.15;
}

/** How high the ground is above its centre line, before the bumps. `part` is 0 in the middle and 1 at the edge. */
export function rise(kind: Way['kind'] | 'pad', part: number): number {
  return kind === 'bough' ? 0.2 - 0.4 * part ** 4 : 0.1;
}

// The bumps of the snow lie fully on boughs, less on what is trodden flat, and not on stairs.
const bumpy = { bough: 1, ledge: 0.4, pad: 0.4, stair: 0 };

// The one place on a way the star would stand on: the nearest that covers p and is within reach. A
// way may pass over itself, and then the higher turn wins over a nearer one below.
function onWay(way: Way, p: Vec, bumps: number): Spot | null {
  const { points, half, kind } = way, { along, boxes } = measure(way);
  const low = p.y - DROP, high = p.y + STEP_UP;
  let found = -1, foundT = 0, foundY = 0, foundD = Infinity;
  for (let b = 0; b < boxes.length; b += 6) {
    if (p.x < boxes[b]! || p.x > boxes[b + 1]! || p.z < boxes[b + 2]! || p.z > boxes[b + 3]!) continue;
    if (boxes[b + 4]! > high || boxes[b + 5]! < low) continue;
    const end = Math.min((b / 6) * CHUNK + CHUNK, points.length - 1);
    for (let i = (b / 6) * CHUNK; i < end; i++) {
      const a = points[i]!, c = points[i + 1]!;
      const dx = c.x - a.x, dz = c.z - a.z, len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? clamp01(((p.x - a.x) * dx + (p.z - a.z) * dz) / len2) : 0;
      const ex = p.x - a.x - dx * t, ez = p.z - a.z - dz * t, far2 = ex * ex + ez * ez;
      const width = half[i]! + (half[i + 1]! - half[i]!) * t;
      if (far2 > width * width) continue;
      const far = Math.sqrt(far2);
      const y = a.y + (c.y - a.y) * t + rise(kind, far / width) + bumpy[kind] * bumps;
      if (y < low || y > high) continue;
      if (y > foundY + LAYER || found < 0 || (y > foundY - LAYER && far < foundD)) {
        found = i; foundT = t; foundY = y; foundD = far;
      }
    }
  }
  if (found < 0) return null;
  const a = points[found]!, c = points[found + 1]!;
  const dx = c.x - a.x, dz = c.z - a.z, length = Math.hypot(dx, dz) || 1;
  const side = dx * (p.z - a.z) - dz * (p.x - a.x);
  return {
    id: way.id,
    s: along[found]! + (along[found + 1]! - along[found]!) * foundT,
    d: side < 0 ? -foundD : foundD,
    half: half[found]! + (half[found + 1]! - half[found]!) * foundT,
    y: foundY,
    along: { x: dx / length, z: dz / length },
    stair: kind === 'stair',
    bounce: 0,
  };
}

/** Every surface under or just above p, highest first; ways before pads at about the same height. */
export function spotsAt(g: Ground, p: Vec): Spot[] {
  const bumps = snow(p.x, p.z), spots: Spot[] = [], pads = new Set<Spot>();
  for (const way of g.ways) {
    const spot = onWay(way, p, bumps);
    if (spot) spots.push(spot);
  }
  for (const pad of g.pads) {
    const d = Math.hypot(p.x - pad.at.x, p.z - pad.at.z);
    if (d > pad.r) continue;
    const y = pad.at.y + rise('pad', d / pad.r) + bumpy.pad * bumps;
    if (y < p.y - DROP || y > p.y + STEP_UP) continue;
    const spot = { id: pad.id, s: 0, d, half: pad.r, y, along: { x: 0, z: 0 }, stair: false, bounce: pad.bounce ?? 0 };
    spots.push(spot);
    pads.add(spot);
  }
  return spots.sort((a, b) => (Math.abs(a.y - b.y) <= 0.05 ? Number(pads.has(a)) - Number(pads.has(b)) : b.y - a.y));
}

export function spotAt(g: Ground, p: Vec): Spot | null {
  return spotsAt(g, p)[0] ?? null;
}

/** Whether something solid stands in the straight line from the eye to `at`. What is on the eye's side of its middle is seen, and a solid whose middle is behind the eye hides nothing. */
export function hidden(solids: Solid[], eye: Vec, at: Vec): boolean {
  const dx = at.x - eye.x, dz = at.z - eye.z, len2 = dx * dx + dz * dz;
  return solids.some(({ x, z, r, y, high }) => {
    // How far along the line it comes nearest to the middle, as seen from above, and how far either side of that it is inside.
    const nearest = ((x - eye.x) * dx + (z - eye.z) * dz) / len2;
    if (!(nearest > 0 && nearest < 1)) return false; // the middle is behind the eye or beyond `at`, or the line goes straight down
    const off2 = (eye.x + dx * nearest - x) ** 2 + (eye.z + dz * nearest - z) ** 2;
    if (off2 >= r * r) return false;
    const half = Math.sqrt((r * r - off2) / len2), from = Math.max(nearest - half, 0), to = Math.min(nearest + half, 1);
    if (from >= to) return false;
    const a = eye.y + (at.y - eye.y) * from, b = eye.y + (at.y - eye.y) * to;
    return Math.min(a, b) < y + high && Math.max(a, b) > y;
  });
}

/**
 * Where the star ends up when it wants to go from `from` to `to`: `to` if it may, otherwise the
 * nearest place that it may, so that it slides along an edge. On foot it never steps down further
 * than STEP_DOWN; in the air it may drop to a way below, but not over the rail of a stair. It goes
 * round what is solid, and out of it if it came down inside.
 */
export function hold(g: Ground, from: Vec, to: Vec, air: boolean): Vec {
  const under = spotAt(g, from);
  const floor = under ? under.y - (air && !under.stair ? DROP : STEP_DOWN) : -Infinity;
  // Only what is near, and not what the star is inside of already: it came down there, and must get out.
  const solids = (g.solids ?? []).filter((it) => to.y > it.y - 1 && to.y < it.y + it.high && Math.hypot(to.x - it.x, to.z - it.z) < it.r + BODY + 1
    && Math.hypot(from.x - it.x, from.z - it.z) > it.r + BODY - 2 * EDGE);
  const allowed = (p: Vec) => {
    if (solids.some(({ x, z, r }) => Math.hypot(p.x - x, p.z - z) < r + BODY - EDGE)) return false;
    const spot = spotAt(g, p);
    return spot !== null && spot.y >= floor;
  };
  if (allowed(to)) return to;

  const step = Math.hypot(to.x - from.x, to.z - from.z);
  let best: Vec = { x: from.x, y: to.y, z: from.z }, bestFar = step;
  const take = (x: number, z: number) => {
    const off = Math.hypot(x - to.x, z - to.z);
    if (off >= bestFar || Math.hypot(x - from.x, z - from.z) > 2 * step) return;
    const p = { x, y: to.y, z };
    if (!allowed(p)) return;
    best = p;
    bestFar = off;
  };
  // The place on the disc round (cx, cz) nearest to `to`, taken if it is the best so far.
  const consider = (cx: number, cz: number, r: number) => {
    const ex = to.x - cx, ez = to.z - cz, far = Math.hypot(ex, ez);
    const k = far > r - EDGE ? Math.max(r - EDGE, 0) / far : 1;
    take(cx + ex * k, cz + ez * k);
  };
  for (const { x, z, r } of solids) {
    const ex = to.x - x, ez = to.z - z, k = (r + BODY) / (Math.hypot(ex, ez) || 1);
    take(x + ex * k, z + ez * k);
  }
  for (const pad of g.pads) consider(pad.at.x, pad.at.z, pad.r);
  for (const way of g.ways) {
    const { points, half } = way, { boxes } = measure(way);
    for (let b = 0; b < boxes.length; b += 6) {
      if (to.x < boxes[b]! - step || to.x > boxes[b + 1]! + step) continue;
      if (to.z < boxes[b + 2]! - step || to.z > boxes[b + 3]! + step) continue;
      const end = Math.min((b / 6) * CHUNK + CHUNK, points.length - 1);
      for (let i = (b / 6) * CHUNK; i < end; i++) {
        const a = points[i]!, c = points[i + 1]!;
        const dx = c.x - a.x, dz = c.z - a.z, len2 = dx * dx + dz * dz;
        const t = len2 > 0 ? clamp01(((to.x - a.x) * dx + (to.z - a.z) * dz) / len2) : 0;
        consider(a.x + dx * t, a.z + dz * t, half[i]! + (half[i + 1]! - half[i]!) * t);
      }
    }
  }
  return best;
}

// The point on the centre line s along it, or null past either end.
function pointAt(way: Way, s: number): Vec | null {
  const { along } = measure(way), { points } = way;
  if (s < 0 || s > along[points.length - 1]!) return null;
  let i = 1;
  while (along[i]! < s) i++;
  return mix(points[i - 1]!, points[i]!, (s - along[i - 1]!) / (along[i]! - along[i - 1]! || 1));
}

// Pieces of the main way join where their `main` numbers meet, give or take rounding.
const meets = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1;

/** The point on the centre line `distance` further along, going on along the main way. */
export function ahead(g: Ground, spot: Spot, distance: number): Vec {
  let way = g.ways.find((w) => w.id === spot.id);
  if (!way) return { ...g.pads.find((p) => p.id === spot.id)!.at };
  let s = spot.s + distance;
  for (;;) {
    const found = pointAt(way, s);
    if (found) return found;
    const back = s < 0, main: number | undefined = way.main;
    if (main !== undefined) {
      const join: number = back ? main : main + lengthOf(way);
      const next: Way | undefined = g.ways.find((w) => w !== way && meets(w.main, back ? join - lengthOf(w) : join));
      if (next) {
        s = back ? s + lengthOf(next) : s - lengthOf(way);
        way = next;
        continue;
      }
      const pad = g.pads.find((p) => meets(p.main, join));
      if (pad) return { ...pad.at };
    }
    return { ...way.points[back ? 0 : way.points.length - 1]! };
  }
}

/** A point beside the main way, `left` metres to its left; without a number its outer edge, away from the trunk. */
export function beside(g: Ground, main: number, left?: number): { p: Vec; out: { x: number; z: number } } {
  const pieces = g.ways.filter((way) => way.main !== undefined).sort((a, b) => a.main! - b.main!);
  const way = pieces.findLast((piece) => piece.main! <= main) ?? pieces[0]!, spot = { id: way.id, s: main - way.main! } as Spot;
  const p = ahead(g, spot, 0), a = ahead(g, spot, -0.7), b = ahead(g, spot, 0.7), long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const out = { x: (b.z - a.z) / long, z: (a.x - b.x) / long }, off = left ?? way.half[0]! + 0.05;
  return { p: { x: p.x + out.x * off, y: p.y, z: p.z + out.z * off }, out };
}

/** How far along the main way this is, or null off it. */
export function mainAt(g: Ground, spot: Spot): number | null {
  const way = g.ways.find((w) => w.id === spot.id);
  if (way) return way.main === undefined ? null : way.main + spot.s;
  return g.pads.find((p) => p.id === spot.id)?.main ?? null;
}
