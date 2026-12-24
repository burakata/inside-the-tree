// Ways to walk from one place to another, so that a hint does not lead through the trunk.
import { spotsAt, STEP_UP, type Ground, type Pad, type Vec, type Way } from './ground.ts';

type Node = { p: Vec; piece: string; links: { to: number; far: number }[] };

const JOIN = 3; // nodes of two pieces no further apart than this may be linked
const APART = 1.5; // between two nodes on a pad
const CENTRE = 0.4; // no surface is further than this from its centre line in height

const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Ways to walk through the network of a place. Worked out once; asking for one is quick. */
export function paths(g: Ground): (from: Vec, to: Vec) => Vec[] {
  const nodes = network(g);
  return (from, to) => {
    const points = shortest(nodes, nearest(nodes, from), nearest(nodes, to));
    if (points.length > 1 && far(from, points[1]!) < far(points[0]!, points[1]!)) points.shift();
    return [{ ...from }, ...points.map((p) => ({ ...p })), { ...to }];
  };
}

function network(g: Ground): Node[] {
  const nodes: Node[] = [];
  const add = (p: Vec, piece: string) => nodes.push({ p, piece, links: [] }) - 1;
  const link = (a: number, b: number) => {
    const length = far(nodes[a]!.p, nodes[b]!.p);
    nodes[a]!.links.push({ to: b, far: length });
    nodes[b]!.links.push({ to: a, far: length });
  };
  for (const way of g.ways) along(way).reduce((last, p, i) => {
    const node = add(p, way.id);
    if (i) link(last, node);
    return node;
  }, 0);
  for (const pad of g.pads) for (const p of across(pad)) add(p, pad.id);
  const onPad = new Set(g.pads.map((pad) => pad.id));
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i]!, b = nodes[j]!, same = a.piece === b.piece;
      if (same && !onPad.has(a.piece)) continue; // a way is linked along itself only
      if (far(a.p, b.p) <= JOIN && (same || walkable(g, a.p, b.p))) link(i, j);
    }
  }
  return nodes;
}

// Every second point of a way, and always its last.
function along({ points }: Way): Vec[] {
  return points.filter((_, i) => i % 2 === 0 || i === points.length - 1);
}

// A pad is wide, so it has nodes all over it.
function across({ at, r }: Pad): Vec[] {
  const out: Vec[] = [], count = Math.floor(r / APART);
  for (let i = -count; i <= count; i++) {
    for (let k = -count; k <= count; k++) {
      if (Math.hypot(i, k) * APART <= r) out.push({ x: at.x + i * APART, y: at.y, z: at.z + k * APART });
    }
  }
  return out;
}

// Whether there is ground all the way, with no step higher than the star takes.
function walkable(g: Ground, a: Vec, b: Vec): boolean {
  const parts = Math.ceil(far(a, b) / 0.5);
  let y = a.y;
  for (let i = 1; i <= parts; i++) {
    const t = i / parts;
    const next = spotsAt(g, { x: a.x + (b.x - a.x) * t, y, z: a.z + (b.z - a.z) * t }).find((s) => s.y >= y - STEP_UP);
    if (!next) return false;
    y = next.y;
  }
  return Math.abs(y - b.y) <= STEP_UP + CENTRE;
}

function nearest(nodes: Node[], p: Vec): number {
  let best = 0, least = Infinity;
  nodes.forEach((node, i) => {
    const away = far(node.p, p);
    if (away < least) [best, least] = [i, away];
  });
  return best;
}

// Dijkstra. The network is mostly long lines, so few nodes wait at once and a plain list will do.
function shortest(nodes: Node[], from: number, to: number): Vec[] {
  const length = new Array<number>(nodes.length).fill(Infinity), before = new Array<number>(nodes.length).fill(-1);
  length[from] = 0;
  const waiting = new Set([from]);
  while (waiting.size) {
    let at = -1;
    for (const i of waiting) if (at < 0 || length[i]! < length[at]!) at = i;
    if (at === to) break;
    waiting.delete(at);
    for (const next of nodes[at]!.links) {
      const through = length[at]! + next.far;
      if (through >= length[next.to]!) continue;
      length[next.to] = through;
      before[next.to] = at;
      waiting.add(next.to);
    }
  }
  if (length[to] === Infinity) return [];
  const points: Vec[] = [];
  for (let i = to; i >= 0; i = before[i]!) points.unshift(nodes[i]!.p);
  return points;
}
