// The ride down the garland: the star steps into the shell, both slide down, and the star jumps out at the bottom.
import { calm } from './draw/calm.ts';
import type { Ridden } from './draw/sledge.ts';
import { arrive, inTheWorld, onPicture, ride as rideAlong, type View } from './draw/view.ts';
import type { World } from './draw/world.ts';
import type { Hand } from './hands.ts';
import type { Place } from './places/place.ts';
import { NEAR, newDare, stepDare } from './rules/dare.ts';
import { beside } from './rules/ground.ts';
import { newRiding, onGarland, shellAt, starAt, stepRide, stepsIn } from './rules/ride.ts';
import { shine, stepStar, type Star, type StarEvent } from './rules/star.ts';
import { grant, HAND, within, type Progress } from './rules/wishes.ts';
import type { Sound } from './sound/notes.ts';

type Game = { place: Place; star: Star; progress: Progress; view: View; world: World; sound: Sound };
export type Sledge = {
  now: Ridden;
  /** The star takes the one button within reach of the shell to climb in as well. Before the mouse has asked, it is kept until then. */
  climbs(): boolean;
  /** One step of the ride, if there is one, with what has happened to the star. `robin`: where the second player's bird is on the picture. */
  step(hand: Hand, robin: { x: number } | null, dt: number): StarEvent[] | null;
  look(dt: number): void; // moves the view along
};

const GONE = 15; // metres the star has to be from the bottom before the mouse is back at the top: it is not seen to go
const LEANT = 0.55, ASKS = [1.2, 16] as const; // how far to lean before the keys are not shown any more, and from when to when they are
const AHEAD = 1.15; // seconds: how far down the garland the view looks

export function createSledge({ place, star, progress, view, world, sound }: Game): Sledge {
  const { ride } = place, wish = place.wishes.find(({ id }) => id === 'mouse')!, top = ride.points[0]!, bottom = ride.points.at(-1)!;
  const now: Ridden = { riding: null, foot: false, dare: progress.granted.includes(wish.id) ? null : newDare(), asks: false, pad: false };
  const looks = { x: top.x + 1.9, z: top.z + 2.2 }; // where the star stands while the mouse shows its fear: behind the shell, and to the side where little lies in the view
  let wants = false; // the button has been pressed before the mouse has asked. It counts as soon as it has, or nobody would see why it does
  let leant = false, led: (Hand['walk'] & { look: number }) | null = null; // led: the keys that have led the star there, and how far the view was turned by hand
  const waits = { at: top, out: beside(place.ground, place.mainLength - 5, 0).p, tells: 0 };
  view.waits.push(waits);

  const climbs = (far?: number) => {
    if (now.riding || now.foot || !stepsIn(ride, star.p, far)) return false;
    now.riding = newRiding(ride, star.p);
    waits.tells = 0;
    wants = false;
    sound.squeak(now.dare ? 'afraid' : 'glad');
    return true;
  };

  // Before its first ride: whoever walks towards the mouse stops where they see it from the side, and goes on to the shell once it
  // has asked. Whoever has pressed the button goes there without a key. Every other way is free. The view comes round meanwhile, so
  // keys that led here lead here until they change or the player turns the view.
  const nears = ({ walk, jump, floats }: Hand, dt: number): StarEvent[] | null => {
    const x = top.x - star.p.x, z = top.z - star.p.z, far = Math.hypot(x, z);
    const alone = wants && !walk.x && !walk.y, pace = alone ? 1 : Math.hypot(walk.x, walk.y);
    const way = inTheWorld(view, place.ground, star, walk), same = led !== null && Math.abs(view.look.x - led.look) < 0.5 && walk.x * led.x + walk.y * led.y > 0.9 * pace * Math.hypot(led.x, led.y);
    if (!same && way.x * x + way.z * z < -0.5 * Math.hypot(way.x, way.z) * far) wants = false; // away again, so not to the mouse after all
    const towards = alone || pace > 0 && (same || way.x * x + way.z * z > 0.2 * Math.hypot(way.x, way.z) * far);
    if (far > NEAR || Math.abs(top.y - star.p.y) > NEAR || (pace > 0 && !towards)) waits.tells = 0;
    else if (towards) waits.tells = calm.matches ? 1.4 : 2.3;
    if (!waits.tells || !towards) {
      led = null;
      return null;
    }
    if (!same) led = { ...walk, look: view.look.x };
    const to = now.dare!.heard ? top : looks, dx = to.x - star.p.x, dz = to.z - star.p.z, left = Math.hypot(dx, dz), part = Math.min(pace, left / 0.6) / (left || 1);
    const events = stepStar(star, { x: dx * part, z: dz * part, jump: jump || floats }, place.ground, dt), off = Math.atan2(x, z) - star.face;
    if (left < 1) star.face += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-8 * dt)); // and looks at it
    return events;
  };

  return {
    now,
    climbs() {
      if (!now.dare || now.dare.heard) return climbs(HAND);
      wants ||= within(star.p, top, NEAR);
      return false;
    },
    step(hand, robin, dt) {
      if (now.foot && !within(star.p, bottom, GONE)) now.foot = false;
      const { riding } = now;
      if (!riding) {
        if (!within(star.p, top, NEAR)) wants = false; // it has gone somewhere else
        if (now.dare && stepDare(now.dare, Math.hypot(star.p.x - top.x, star.p.y - top.y, star.p.z - top.z), dt)) sound.squeak('afraid');
        return (!now.dare || now.dare.heard) && climbs(wants ? NEAR : undefined) ? [] : now.dare && nears(hand, dt);
      }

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
      if (now.dare) sound.joy();
      grant(progress, wish);
      now.dare = null;
      return ['land'];
    },
    look(dt) {
      if (now.riding) rideAlong(view, onGarland(ride, now.riding.t), onGarland(ride, now.riding.t + AHEAD).p, world.roll(), calm.matches, dt);
      world.rush.value = now.riding && !calm.matches ? Math.min(1, Math.max(0, (Math.hypot(star.v.x, star.v.y, star.v.z) - 12) / 11)) : 0;
    },
  };
}
