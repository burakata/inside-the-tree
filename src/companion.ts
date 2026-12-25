// What the robin does. With two players the second one flies it. With one it goes along with the star and shows what comes next.
import type * as THREE from 'three';
import { lifted } from './draw/flight.ts';
import { landing, type Helper } from './draw/things.ts';
import { onPicture, type View } from './draw/view.ts';
import type { World } from './draw/world.ts';
import { ARROWS, type Keys } from './keys.ts';
import type { Place } from './places/place.ts';
import { goalOf, keyHelps } from './rules/goal.ts';
import { beside } from './rules/ground.ts';
import { paths } from './rules/path.ts';
import { newHint, newRobin, reach, stepErrand, stepHint, stepRobin, type Hint, type Robin } from './rules/robin.ts';
import type { Star } from './rules/star.ts';
import { within, type Progress } from './rules/wishes.ts';
import type { Sound } from './sound/notes.ts';

type Now = {
  enter: boolean; // the key has just been pressed
  lit: boolean; // a bulb has just come on
  watching: boolean; // the wish is coming true, and the star waits
  child: THREE.Vector3 | null; // where the child is while the view is with it
};
export type Companion = { robin: Robin | null; hint: Hint; step(now: Now, dt: number): Helper };
type Game = { place: Place; star: Star; progress: Progress; keys: Keys; view: View; world: World; sound: Sound };

const THERE = 8; // metres from the end of the way at which the star has arrived

export function createCompanion({ place, star, progress, keys, view, world, sound }: Game, players: 1 | 2): Companion {
  const { things, ground, mainLength } = place, { robin: bird } = world, robin = players === 2 ? newRobin() : null, hint = newHint();
  const wayTo = paths(ground), top = beside(ground, mainLength, 0).p; // top: where the way leads after the last wish
  let open = 0, won = 0, been = false; // been: the star has been to the top since the wish

  return {
    robin,
    hint,
    step(now, dt) {
      const helper = robin ? steer(robin, now, dt) : { reaches: null, carries: null };
      been ||= progress.granted.length > 0 && within(star.p, top, THERE);
      const before = { open, won };
      [open, won] = [progress.open.length, progress.found.length + progress.granted.length];
      const finished = won > before.won, forward = finished || open > before.open;
      if (forward) bird.enough();
      if (!robin) {
        if (stepHint(hint, { forward: forward || now.lit, finished, busy: now.watching }, dt) && !been) call(true);
        if (bird.beside(view.camera, star, world.hat, now.child, dt)) sound.chirp();
      }
      return { ...helper, beak: bird.beak, near: bird.near };
    },
  };

  // Enter sends it to the small thing near it. Where there is none, it chirps and shows the way.
  function steer(it: Robin, { enter, watching }: Now, dt: number): Pick<Helper, 'reaches' | 'carries'> {
    const { camera } = view, seen = things.filter(({ id }) => !progress.found.includes(id) && id !== it.carries).map((thing) => {
      const at = landing(thing, progress);
      return { id: thing.id, ...onPicture(camera, at), far: Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z) };
    }).filter(({ x, y, deep }) => deep > 1 && Math.abs(x) < 1 && Math.abs(y) < 1);
    const { x, y } = keys.direction([ARROWS]), busy = it.errand !== null || it.carries !== null;
    stepRobin(it, { x: x / camera.aspect, y }, dt); // as fast across as up
    if (enter && !busy) {
      it.errand = reach(it, seen);
      if (!it.errand) call(!watching);
    }
    const event = stepErrand(it, progress, things, seen, onPicture(camera, { ...star.p, y: star.p.y + 1.3 }), dt);
    if (event?.did === 'snow') sound.opens('snow');
    if (event?.did === 'dark') call(!watching);
    if (event?.did === 'took') sound.chirp();
    if (event?.did === 'brought') sound.found(progress.found.length);
    bird.steered(camera, it, seen.find(({ id }) => id === it.errand)?.deep ?? null, star, dt);
    return { reaches: busy ? null : reach(it, seen), carries: it.carries };
  }

  // It chirps, and shows the way if there is one. Once the star has been to the top there is nothing left to go to, until there are more wishes.
  function call(leads: boolean): void {
    sound.chirp();
    bird.sing();
    if (!leads || been) return;
    const { id, at } = goalOf(progress, place, star.p), thing = things.find((it) => it.id === id), way = wayTo(star.p, at), { x, z } = way.at(-2)!;
    const helps = () => keyHelps(progress, place, star.p);
    // On top of a thing. With somebody who waits it is beside their bubble, or behind their shoulder if the key takes the place of the bubble.
    const part = helps() ? -0.35 : 0.45, end = thing ? landing(thing, progress) : { x: at.x + (x - at.x) * part, y: at.y + (part < 0 ? 1.8 : 1.2), z: at.z + (z - at.z) * part };
    bird.lead(lifted(way, end), helps);
  }
}
