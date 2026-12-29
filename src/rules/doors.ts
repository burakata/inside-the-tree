// Little numbered doors, like those of an Advent calendar. They are a treat for looking into corners: nothing needs them.
import type { Door } from '../places/place.ts';
import type { Vec } from './ground.ts';
import type { Star } from './star.ts';
import { within, type Progress } from './wishes.ts';

export const REACH = 5.4; // metres from the middle of a door from which the star's key opens it: also from the middle of the widest way
const STOREY = 2; // further above or below a door than this is another floor
const FRONT = 0.2; // how far in front of its middle one must stand, so that nobody opens a door from behind
const BUMP = 2.9, STAR_MIDDLE = 0.9, DOOR_MIDDLE = 1; // how near the two middles are when they touch, and how high each is above its foot

/** Opens it, for good. Gives whether it was closed until now. */
export function openDoor(p: Progress, n: number): boolean {
  if (p.doors.includes(n)) return false;
  p.doors.push(n);
  return true;
}

/** The nearest door, open or closed, that a star at `at` stands in front of. A high one is never among them. */
export function doorAt(doors: Door[], at: Vec): Door | null {
  const far = (door: Door) => Math.hypot(at.x - door.at.x, at.z - door.at.z);
  return doors.filter((door) => !door.high && far(door) <= REACH && Math.abs(at.y - door.at.y) <= STOREY
    && (at.x - door.at.x) * Math.sin(door.faces) + (at.z - door.at.z) * Math.cos(door.faces) > FRONT)
    .sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** The high door that a star in the air touches, or null. */
export function bumps(doors: Door[], star: Pick<Star, 'p' | 'air'>): Door | null {
  if (!star.air) return null;
  const middle = { ...star.p, y: star.p.y + STAR_MIDDLE };
  return doors.find((door) => door.high && within(middle, { ...door.at, y: door.at.y + DOOR_MIDDLE }, BUMP)) ?? null;
}
