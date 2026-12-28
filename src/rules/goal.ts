// The one place to go to now, so that the map only has to draw it.
import type { Place } from '../places/place.ts';
import { beside, type Vec } from './ground.ts';
import { canGive, GLOW, within, type Progress, type Thing } from './wishes.ts';

export type Goal = { id: string | null; at: Vec }; // id: of the thing or the resident to go to, null for the end of the main way

type Of = Pick<Place, 'wishes' | 'things' | 'residents' | 'ground' | 'mainLength'>;

// The first wish not granted that is not small, and the things it needs that are still missing. Covered things count too: the map has to
// lead to the snow or the dark that hides them.
function missing(p: Progress, place: Of) {
  const wish = place.wishes.find((w) => !w.small && !p.granted.includes(w.id));
  return { wish, things: place.things.filter((t) => wish?.needs.includes(t.id) && !p.found.includes(t.id)) };
}

const KEPT = 0.5; // the thing that is the goal already counts as so much nearer than it is

// What the one key would uncover for a star that stands at `from`.
const uncovers = (p: Progress, things: Thing[], from: Vec) => things.filter((t) => t.cover && !p.open.includes(t.id) && within(from, t.at, GLOW));

/**
 * What gives the one place to go to now, for a star that stands at `from`. Small wishes are passed over: nobody needs them to finish.
 * `wayTo`: ways to walk, see path.ts. The thing given is kept until another is less than half as far, so that the goal does not jump
 * about while somebody walks to and fro, and nobody is sent a long way back. Where the key would uncover another it goes over to that
 * one, or the map would lead away from what the key's picture is about. Not for every frame: it searches the ways each time.
 */
export function createGoal(place: Of, wayTo: (from: Vec, to: Vec) => Vec[]): (p: Progress, from: Vec) => Goal {
  let given: string | null = null;
  // How far it is on foot, and straight there within the star's light.
  const walk = (from: Vec, to: Vec) => (within(from, to, GLOW) ? [from, to] : wayTo(from, to)).reduce((sum, p, i, way) =>
    (i ? sum + Math.hypot(p.x - way[i - 1]!.x, p.y - way[i - 1]!.y, p.z - way[i - 1]!.z) : 0), 0);
  const nearest = (things: Thing[], from: Vec): Thing => {
    if (things.length === 1) return things[0]!;
    const [first] = things.map((thing) => ({ thing, far: walk(from, thing.at) * (thing.id === given ? KEPT : 1) })).sort((a, b) => a.far - b.far);
    return first!.thing;
  };
  return (p, from) => {
    const { wish, things } = missing(p, place);
    if (!wish) return { id: null, at: beside(place.ground, place.mainLength, 0).p };
    if (!things.length) {
      const { id, at } = place.residents.find((r) => r.id === wish.from)!;
      return { id, at };
    }
    const here = uncovers(p, things, from), { id, at } = nearest(here.length ? here : things, from);
    given = id;
    return { id, at };
  };
}

/** Whether the one key does something for the goal here and now, or the star first has to go somewhere. Asked in every frame. */
export function keyHelps(p: Progress, place: Of, from: Vec): boolean {
  return Boolean(canGive(p, place, from)) || uncovers(p, missing(p, place).things, from).length > 0;
}
