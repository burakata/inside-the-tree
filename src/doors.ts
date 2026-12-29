// The little doors: the star's key opens the one it stands at, a bounce or the robin the one that hangs high, and then the view looks in.
import { CHOIR } from './draw/door-scenes.ts';
import type { View } from './draw/view.ts';
import type { Door, Place } from './places/place.ts';
import { bumps, doorAt, openDoor } from './rules/doors.ts';
import type { Star } from './rules/star.ts';
import type { Progress } from './rules/wishes.ts';
import type { Sound } from './sound/notes.ts';

type Game = { place: Place; star: Star; progress: Progress; view: View; sound: Sound };
export type Keeper = {
  /** The star takes the one button. True if that has opened a door. */
  unlock(): boolean;
  helps(): boolean; // whether it would
  open(n: number): void; // somebody opens this one from wherever they are
  backs(): { x: number; z: number } | null; // where the star steps back to while it looks in from too near: a door swings outwards
  /** `walks`: a direction is held. `busy`: the view is needed elsewhere. */
  step(now: { walks: boolean; busy: boolean }, dt: number): void;
};

const STANDS = 0.6, LATELY = 3; // seconds the star stands still at an open door before the view looks in, and after a door has opened in which it does so at once
const TOWARDS = 0.4; // how much the star has to be turned to an open door: whoever stops beside it to look elsewhere is left alone
const LEAVES = 18; // metres from a door at which nobody looks into it any more
const ROOM = 2.4, SLOW = 0.4; // metres from the door that the star steps back to, and how fast of how fast it can walk
const MIDDLE = 1.08, FRONT = 0.9; // where what is behind a door is seen: above its foot, and in front of its middle
const BEAT = 0.5; // seconds from one note of the carol to the next

export function createKeeper({ place: { doors }, star, progress, view, sound }: Game): Keeper {
  let looks: Door | null = null, side: 1 | -1 = 1, last: Door | null = null, since = LATELY, still = 0, sung = 0; // last: the one that was opened last, `since` seconds ago
  const closed = () => {
    const door = doorAt(doors, star.p);
    return door && !progress.doors.includes(door.n) ? door : null;
  };
  const open = (n: number) => {
    if (!openDoor(progress, n)) return;
    [last, since] = [doors.find((door) => door.n === n)!, 0];
    sound.door(n);
  };
  const turnFor = ({ at }: Door) => Math.atan2(at.x - star.p.x, at.z - star.p.z) - star.face;
  const away = ({ at }: Door) => Math.hypot(star.p.x - at.x, star.p.y - at.y, star.p.z - at.z);

  // What the star would like to see now: the door that has just been opened, or an open one it stands at.
  function wanted(): Door | null {
    if (last && since < LATELY && away(last) < LEAVES) return last;
    const door = still > STANDS ? doorAt(doors, star.p) ?? bumps(doors, star) : null;
    return door && progress.doors.includes(door.n) && Math.cos(turnFor(door)) > TOWARDS ? door : null;
  }

  return {
    unlock() {
      const door = closed();
      if (door) open(door.n);
      return !!door;
    },
    helps: () => closed() !== null,
    open,
    backs() {
      if (!looks || looks.high) return null;
      const { at, faces } = looks, out = { x: Math.sin(faces), z: Math.cos(faces) };
      return Math.hypot(star.p.x - at.x - out.x * FRONT, star.p.z - at.z - out.z * FRONT) < ROOM ? { x: out.x * SLOW, z: out.z * SLOW } : null;
    },
    step({ walks, busy }, dt) {
      since += dt;
      still = walks ? 0 : still + dt;
      const touched = busy ? null : bumps(doors, star);
      if (touched) open(touched.n);
      if (walks || busy || (looks && away(looks) > LEAVES)) looks = null;
      else if (!looks) {
        looks = wanted();
        sung = 0;
        if (looks) side = Math.sin(Math.atan2(star.p.x - looks.at.x, star.p.z - looks.at.z) - looks.faces) < 0 ? -1 : 1;
      }
      if (!looks) {
        view.looksIn = false;
        return;
      }
      const { at, faces, n, high } = looks, off = turnFor(looks);
      view.looksIn = true;
      view.peep = { at: { x: at.x + Math.sin(faces) * FRONT, y: at.y + MIDDLE, z: at.z + Math.cos(faces) * FRONT }, faces, side, ...(high && { high }) };
      if (!high) star.face += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-6 * dt)); // the star looks in as well
      const before = Math.floor(sung / BEAT);
      sung += dt;
      if (n === CHOIR && Math.floor(sung / BEAT) > before) sound.sings(before);
    },
  };
}
