// What residents wish for, the small things that are found for them, the chimneys that are cleared, and what has happened so far.
import type { Place } from '../places/place.ts';
import type { Vec } from './ground.ts';

export type Thing = { id: string; at: Vec; cover?: 'snow' | 'dark'; high?: Vec }; // something small to be found. high: where it lies instead with two players, for the robin alone to fetch
export type Wish = { id: string; from: string; needs: string[]; small?: true }; // from: id of the resident, needs: ids of things, or of roofs whose chimneys are to be cleared. small: it comes true by itself, and nobody needs it to finish
export type Resident = { id: string; at: Vec };
export type Progress = { front: number; open: string[]; found: string[]; granted: string[]; rung: number[]; garland: number[]; doors: number[] }; // open: ids of things whose cover is off, and of roofs whose chimney is clear. rung: which of the place's `high` the robin has lit, by number. garland: which of the ride's bulbs have ever been lit, by number: they stay lit for good. doors: the numbers of the little doors that are open

export const NEAR = 3.2, TOUCH = 1.4, GLOW = 5; // distances from the star's feet
export const HAND = 5.5; // from how far it gives: from anywhere on the way beside a resident

export function fresh(): Progress {
  return { front: 0, open: [], found: [], granted: [], rung: [], garland: [], doors: [] };
}

/** The things where they lie for so many players: with two, one that has a high place lies there. */
export function lying(things: Thing[], players: 1 | 2): Thing[] {
  return players === 1 ? things : things.map((t) => (t.high ? { ...t, at: t.high } : t));
}

export const within = (a: Vec, b: Vec, far: number) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= far;

/** Takes the cover off what is near: snow by a jump that lands within NEAR of it or by the robin, snow and dark by a star that shines within GLOW. Gives the ids that came open just now. */
export function uncover(p: Progress, things: Thing[], at: Vec, by: 'jump' | 'robin' | 'shine'): string[] {
  const far = by === 'shine' ? GLOW : NEAR;
  const came = things.filter((t) => (t.cover === 'snow' || (t.cover && by === 'shine')) && !p.open.includes(t.id) && !p.found.includes(t.id) && within(at, t.at, far))
    .map((t) => t.id);
  p.open.push(...came);
  return came;
}

/** Picks up whatever lies open within TOUCH. Gives the ids found just now. */
export function take(p: Progress, things: Thing[], at: Vec): string[] {
  const got = things.filter((t) => (!t.cover || p.open.includes(t.id)) && !p.found.includes(t.id) && within(at, t.at, TOUCH))
    .map((t) => t.id);
  p.found.push(...got);
  return got;
}

/** The wish that could come true here and now: its resident is within HAND and all it needs has been found. A small one comes true by itself, and is never given. */
export function canGive(p: Progress, place: Pick<Place, 'wishes' | 'residents'>, at: Vec): Wish | null {
  return place.wishes.find((wish) => !wish.small && !p.granted.includes(wish.id)
    && wish.needs.every((id) => p.found.includes(id))
    && place.residents.some((r) => r.id === wish.from && within(at, r.at, HAND))) ?? null;
}

/** Makes it come true, once. */
export function grant(p: Progress, wish: Wish): void {
  if (!p.granted.includes(wish.id)) p.granted.push(wish.id);
}

/** The star has bounced on something. If it is a roof whose chimney is still blocked, the snow comes off, and with the last one their wish comes true. Gives whether snow came off. */
export function clearChimney(p: Progress, place: Pick<Place, 'roofs' | 'wishes'>, id: string | undefined): boolean {
  const roof = place.roofs.find((r) => r.id === id);
  if (!roof || p.open.includes(roof.id)) return false;
  p.open.push(roof.id);
  const wish = place.wishes.find((w) => w.needs.includes(roof.id));
  if (wish?.needs.every((need) => p.open.includes(need))) grant(p, wish);
  return true;
}

/** How many of the star's points glow: one for each wish come true that is not small. */
export function points(p: Progress, wishes: Wish[]): number {
  return wishes.filter((wish) => !wish.small && p.granted.includes(wish.id)).length;
}
