// The one place to go to now, so that the map only has to draw it.
import type { Place } from '../places/place.ts';
import { beside, type Vec } from './ground.ts';
import { canGive, GLOW, NEAR, within, type Progress } from './wishes.ts';

export type Goal = { id: string | null; at: Vec }; // id: of the thing or the resident to go to, null for the end of the main way

/** The one place to go to now, for a star that stands at `from`. */
export function goalOf(p: Progress, place: Pick<Place, 'wishes' | 'things' | 'residents' | 'ground' | 'mainLength'>, from: Vec): Goal {
  const wish = place.wishes.find((w) => !p.granted.includes(w.id));
  if (!wish) return { id: null, at: beside(place.ground, place.mainLength, 0).p };
  const far = ({ at }: { at: Vec }) => Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z);
  // Covered things count too: the map has to lead to the snow or the dark that hides them.
  const [nearest] = place.things.filter((t) => wish.needs.includes(t.id) && !p.found.includes(t.id)).sort((a, b) => far(a) - far(b));
  const { id, at } = nearest ?? place.residents.find((r) => r.id === wish.from)!;
  return { id, at };
}

/** The key that helps here and now, or null when the star first has to go somewhere. */
export function keyAt(
  p: Progress, place: Pick<Place, 'wishes' | 'things' | 'residents' | 'ground' | 'mainLength'>, from: Vec,
): 'KeyE' | 'Space' | null {
  if (canGive(p, place, from)) return 'KeyE';
  const { id } = goalOf(p, place, from);
  const thing = place.things.find((t) => t.id === id);
  if (!thing?.cover || p.open.includes(thing.id)) return null;
  if (thing.cover === 'dark') return within(from, thing.at, GLOW) ? 'KeyE' : null; // shining
  return within(from, thing.at, NEAR) ? 'Space' : null;
}
