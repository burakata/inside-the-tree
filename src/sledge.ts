// The ride down the garland: the star steps into the shell, both slide down, and the star jumps out at the bottom.
import type { Ridden } from './draw/sledge.ts';
import { arrive, onPicture, ride as rideAlong, type View } from './draw/view.ts';
import type { World } from './draw/world.ts';
import type { Hand } from './hands.ts';
import type { Place } from './places/place.ts';
import { beside } from './rules/ground.ts';
import { newRiding, onGarland, shellAt, starAt, stepRide, stepsIn } from './rules/ride.ts';
import { shine, type Star, type StarEvent } from './rules/star.ts';
import { grant, HAND, within, type Progress } from './rules/wishes.ts';
import type { Sound } from './sound/notes.ts';

type Game = { place: Place; star: Star; progress: Progress; view: View; world: World; sound: Sound };
export type Sledge = {
  now: Ridden;
  /** The star takes the one button within reach of the shell to climb in as well. */
  climbs(): boolean;
  /** One step of the ride, if there is one, with what has happened to the star. `robin`: where the second player's bird is on the picture. */
  step(hand: Hand, robin: { x: number } | null, dt: number): StarEvent[] | null;
  look(dt: number): void; // moves the view along
};

const GONE = 15; // metres the star has to be from the bottom before the mouse is back at the top: it is not seen to go
const LEANT = 0.55, ASKS = [1.2, 16] as const; // how far to lean before the keys are not shown any more, and from when to when they are
const AHEAD = 1.15; // seconds: how far down the garland the view looks
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export function createSledge({ place, star, progress, view, world, sound }: Game): Sledge {
  const { ride } = place, wish = place.wishes.find(({ id }) => id === 'mouse')!, top = ride.points[0]!, bottom = ride.points.at(-1)!;
  const now: Ridden = { riding: null, foot: false, done: progress.granted.includes(wish.id), asks: false, pad: false };
  let leant = false;
  view.waits = { at: top, out: beside(place.ground, place.mainLength - 5, 0).p };

  const climbs = (far?: number) => {
    if (now.riding || now.foot || !stepsIn(ride, star.p, far)) return false;
    now.riding = newRiding(ride, star.p);
    sound.squeak(now.done ? 'glad' : 'afraid');
    return true;
  };

  return {
    now,
    climbs: () => climbs(HAND),
    step(hand, robin, dt) {
      if (now.foot && !within(star.p, bottom, GONE)) now.foot = false;
      const { riding } = now;
      if (!riding) return climbs() ? [] : null;

      const aside = robin ? (robin.x - onPicture(view.camera, shellAt(ride, riding)).x) * view.camera.aspect : undefined, before = riding.lit.length, was = riding.t;
      const over = stepRide(riding, ride, hand.walk.x, dt, aside), { along, speed } = onGarland(ride, riding.t), slides = riding.t > 0 && riding.t < ride.seconds;
      Object.assign(star.p, starAt(ride, riding));
      Object.assign(star.v, slides ? { x: along.x * speed, y: along.y * speed, z: along.z * speed } : { x: 0, y: 0, z: 0 });
      star.face = Math.atan2(along.x, along.z);
      star.air = !slides;
      star.shine = Math.max(0, star.shine - dt);
      if (hand.act && riding.t > 0) {
        shine(star);
        sound.shine();
      }

      for (const i of riding.lit.slice(before)) {
        const { note, side } = ride.bulbs[i]!;
        sound.bulb(note, riding.lean * side <= 0); // on the other side it was the robin
        if (!progress.garland.includes(i)) progress.garland.push(i);
      }
      if (was < 0 && riding.t >= 0) sound.opens('snow');
      if (Math.abs(riding.lean) > LEANT) leant = true;
      now.asks = !leant && riding.t > ASKS[0] && riding.t < ASKS[1];
      now.pad = hand.pad;
      sound.rides(slides ? speed : 0);
      if (!over) return [];

      Object.assign(now, { riding: null, foot: true, asks: false });
      Object.assign(star, { air: false, highest: star.p.y, jumped: true });
      arrive(view);
      sound.squeak('glad');
      if (!now.done) sound.joy();
      grant(progress, wish);
      now.done = true;
      return ['land'];
    },
    look(dt) {
      if (now.riding) rideAlong(view, onGarland(ride, now.riding.t), onGarland(ride, now.riding.t + AHEAD).p, world.roll(), calm.matches, dt);
      world.rush.value = now.riding && !calm.matches ? Math.min(1, Math.max(0, (Math.hypot(star.v.x, star.v.y, star.v.z) - 12) / 11)) : 0;
    },
  };
}
