// What the robin does. With two players the second one flies it. With one it goes along with the star and shows what comes next.
import type * as THREE from 'three';
import type { Keeper } from './doors.ts';
import { largeAt, lifted, roomFor } from './draw/flight.ts';
import { createRobinKeys, starOn } from './draw/robin-keys.ts';
import { landing, type Helper } from './draw/things.ts';
import { onPicture, opening, whereabouts, type View } from './draw/view.ts';
import type { World } from './draw/world.ts';
import type { Hand } from './hands.ts';
import type { Place } from './places/place.ts';
import { keyHelps, type Goal } from './rules/goal.ts';
import { beside, hidden, type Vec } from './rules/ground.ts';
import { giveWay, LIGHTS, newHint, newLinger, newRobin, reach, ring, shows, stepErrand, stepHint, stepLinger, stepRobin, touches, type Box, type Hint, type Robin } from './rules/robin.ts';
import type { Star } from './rules/star.ts';
import { points, within, type Progress } from './rules/wishes.ts';
import type { Sound } from './sound/notes.ts';

type Now = {
  star: Hand; robin: Hand; // what the two players do
  lit: boolean; // a bulb has just come on
  watching: boolean; // the wish is coming true, and the star waits
  rides: boolean; // down the garland
  child: THREE.Vector3 | null; // where the child is while the view is with it
};
export type Companion = {
  robin: Robin | null; hint: Hint;
  corner: Box; // where the button lies on the picture. Neither the bird nor its keys go there
  step(now: Now, dt: number): Helper;
};
type Game = {
  place: Place; star: Star; progress: Progress; view: View; world: World; sound: Sound;
  doors: Pick<Keeper, 'open' | 'closed'>; // the little doors: the robin opens the high one, and the star's key those below
  wayTo(from: Vec, to: Vec): Vec[]; goal(progress: Progress, from: Vec): Goal; // ways to walk, and the one place to go to now
};

const BIRD = { x: 0.2, y: 0.4 }; // where the second player's bird starts on the picture: beside something that is still dark, touching nothing
const WINGS = 1.5; // how much more room it leaves at a door for its wings, which reach further while they beat
const THERE = 8; // metres from the end of the way at which the star has arrived
const KNOCKS = 18, DOOR = 1.2; // metres from the star beyond which the robin opens no door, or nobody would see what is behind it, and half as high as one is

export function createCompanion({ place, star, progress, view, world, sound, doors, wayTo, goal }: Game, players: 1 | 2): Companion {
  const { things, ground, mainLength } = place, { robin: bird } = world, robin = players === 2 ? { ...newRobin(), ...BIRD } : null, hint = newHint(), linger = newLinger();
  const top = beside(ground, mainLength, 0).p; // top: where the way leads after the last wish
  const told = robin && createRobinKeys(); // its keys, for whoever flies it
  let open = 0, won = 0, asks: ReturnType<typeof shows> = null, been = false, bounces = { low: Infinity, high: -Infinity }; // been: the star has been to the top since the wish. bounces: from where to where, while the view looks in
  if (told) bird.root.add(told.root);

  const companion: Companion = {
    robin,
    hint,
    corner: { left: Infinity, right: Infinity, low: Infinity, high: Infinity },
    step(now, dt) {
      bird.pad = now.star.pad;
      const helper = robin ? steer(robin, now, dt) : { reaches: null, carries: null, wakes: null };
      been ||= points(progress, place.wishes) > 0 && within(star.p, top, THERE);
      const before = { open, won };
      [open, won] = [progress.open.length, progress.found.length + progress.granted.length];
      const finished = won > before.won, forward = finished || open > before.open;
      if (forward || now.rides) bird.enough(); // on a ride it does not go on showing the way from before
      // Whoever stands where the key helps and does not press it is shown it. With two players the robin stays where it is flown.
      // A little door is nobody's goal: there the key is shown and nothing else.
      const wished = helps(), door = doors.closed(), opens = () => asks !== 'enter' && doors.closed() !== null;
      const lingers = stepLinger(linger, (wished || (opens() && !bird.leads)) && !now.watching && !now.rides, dt) && !bird.asks;
      if (lingers && (robin || !wished)) bird.ask(wished ? helps : opens, wished ? null : door!.at);
      if (!robin) {
        if (lingers && wished) call(true);
        if (stepHint(hint, { forward: forward || now.lit, finished, busy: now.watching || now.rides || view.looksIn }, dt) && !been) call(true);
        const { peep, looksIn } = view;
        if (bird.beside(view.camera, star, world.hat, now.child ?? (looksIn && peep?.high ? peep.at : null), dt)) sound.chirp(); // beside the high door it would hover in front of who lives there
      }
      return { ...helper, beak: bird.beak, near: bird.near };
    },
  };
  return companion;

  // Whether the star's key does something here. One key at a time: not while the robin's is shown.
  function helps(): boolean {
    return asks !== 'enter' && keyHelps(progress, place, star.p);
  }

  // Its key sends it to the small thing near it, and there it goes, however the view turns. Where there is none, it chirps and shows the way.
  function steer(it: Robin, { robin: hand, watching, rides }: Now, dt: number): Pick<Helper, 'reaches' | 'carries' | 'wakes'> {
    const { camera } = view, seen = things.filter(({ id }) => !progress.found.includes(id) && id !== it.carries).map((thing) => {
      const at = landing(thing, progress), { x, y, deep } = whereabouts(camera, at);
      return { id: thing.id, x: deep > 0 || Math.abs(x) > 1 ? x : x < 0 ? -1 : 1, y, deep, far: Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z) };
    }), inSight = seen.filter(({ x, y, deep }) => deep > 1 && Math.abs(x) < 1 && Math.abs(y) < 1);
    const { x, y } = hand.walk, asking = world.asks(camera), busy = it.errand !== null || it.carries !== null;
    it.room = roomFor(camera, companion.corner);
    stepRobin(it, { x: x / camera.aspect, y }, dt); // as fast across as up
    const room = opening(view);
    // A star that goes on bouncing needs its whole way up and down, or the robin would change its mind with every bounce.
    bounces = room ? { low: Math.min(bounces.low, star.p.y), high: Math.max(bounces.high, star.p.y) } : { low: Infinity, high: -Infinity };
    // Whoever has flown it to a door and lets go wants to look in as well.
    if (room && !x && !y) giveWay(it, [room, { ...starOn(camera, { ...star.p, y: bounces.low }), high: starOn(camera, { ...star.p, y: bounces.high }).high }], dt, { flown: true, large: largeAt(camera) * WINGS });
    else if (asking && !x && !y) giveWay(it, [asking], dt);
    if (hand.act && !busy) {
      it.errand = rides ? null : reach(it, inSight); // what is near is past before it could be fetched
      if (!it.errand) call(!watching && !rides);
    }
    const event = stepErrand(it, progress, things, seen, onPicture(camera, { ...star.p, y: star.p.y + 1.3 }), dt);
    if (event?.did === 'snow') sound.opens('snow');
    if (event?.did === 'dark') {
      goal(progress, things.find(({ id }) => id === event.id)!.at); // the star has to come and shine here, wherever the way led before
      call(!watching && !rides);
    }
    if (event?.did === 'took') sound.chirp();
    if (event?.did === 'brought') sound.found(progress.found.length);
    bird.steered(camera, it, inSight.find(({ id }) => id === it.errand)?.deep ?? null, star, dt);
    const near = busy || rides ? null : reach(it, inSight);
    asks = shows(it, near, progress, things);
    if (!watching && !rides && (x || y)) knock(it); // only when it is flown there, and not when the way takes a door past it
    told!.show(camera, it, star.p, inSight.find(({ id }) => id === near) ?? null, view.looksIn ? null : asks, asking ? [companion.corner, asking] : [companion.corner], hand.pad, dt);
    return { reaches: near, carries: it.carries, wakes: wake(it) };
  }

  // Whatever hangs high rings and lights up when the robin flies into it. Gives the one it is close to.
  function wake(it: Robin): number | null {
    const { camera } = view, eye = camera.position, high = Math.tan((camera.fov * Math.PI) / 360);
    const seen = place.high.flatMap(({ at, r }, i) => {
      const far = Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z);
      if (far > LIGHTS || progress.rung.includes(i)) return [];
      const { x, y, deep } = onPicture(camera, at);
      return deep > 1 && Math.abs(x) < 1.2 && Math.abs(y) < 1.2 && !hidden(ground.solids ?? [], eye, at) ? [{ i, x, y, r: r / (deep * high), far }] : [];
    });
    const { on, near } = touches(it, seen, camera.aspect);
    ring(progress, on).forEach((i, n, came) => {
      const { string } = place.high[i]!, last = !came.slice(n + 1).some((k) => place.high[k]!.string === string); // two can come on at once
      sound.rings(i, string, last && string !== undefined && place.high.every((one, k) => one.string !== string || progress.rung.includes(k)));
    });
    return near;
  }

  // A door that hangs high opens when the robin flies into it.
  function knock(it: Robin): void {
    const { camera } = view, high = Math.tan((camera.fov * Math.PI) / 360);
    for (const { n, at } of place.doors.filter((door) => door.high && !progress.doors.includes(door.n))) {
      const middle = { ...at, y: at.y + DOOR }, { x, y, deep } = onPicture(camera, middle), far = Math.hypot(at.x - star.p.x, at.y - star.p.y, at.z - star.p.z);
      if (far > KNOCKS || deep < 1 || hidden(ground.solids ?? [], camera.position, middle)) continue;
      if (touches(it, [{ i: n, x, y, r: DOOR / (deep * high), far }], camera.aspect).on.length) doors.open(n);
    }
  }

  // It chirps, and shows the way if there is one. Once the star has been to the top there is nothing left to go to, until there are more wishes.
  function call(leads: boolean): void {
    sound.chirp();
    bird.sing();
    if (!leads || been) return;
    const { id, at } = goal(progress, star.p), thing = things.find((it) => it.id === id), way = wayTo(star.p, at), { x, z } = way.at(-2)!;
    // On top of a thing. With somebody who waits it is beside their bubble, or behind their shoulder if the key takes the place of the bubble.
    const part = helps() ? -0.35 : 0.45, end = thing ? landing(thing, progress) : { x: at.x + (x - at.x) * part, y: at.y + (part < 0 ? 1.8 : 1.2), z: at.z + (z - at.z) * part };
    bird.lead(lifted(way, end), helps);
  }
}
