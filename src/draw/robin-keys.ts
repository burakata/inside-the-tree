// The second player's keys on a piece of paper beside the robin, whose tail points at it: the arrows until it has been flown, Enter where it can do something.
// With a controller they are the stick and the round buttons.
// Like the robin it lives on the picture.
import * as THREE from 'three';
import type { Vec } from '../rules/ground.ts';
import { createNote, HIGH, paper, TAIL, WIDE } from './note.ts';
import { choose, places, type Box, type Place } from './notes.ts';
import { always, pressed, ROBINS } from './press.ts';
import { air } from './shade.ts';
import { fromPicture, onPicture } from './view.ts';

type Which = 'arrows' | 'enter'; // what they are for: to fly, and to fetch
type Spot = { x: number; y: number }; // on the picture, from -1 to 1
type Seen = Spot & { deep: number }; // where the robin would land at a thing, and how many metres deep in the picture that is
export type RobinKeys = { root: THREE.Group; show(camera: THREE.PerspectiveCamera, robin: Spot, star: Vec, thing: Seen | null, which: Which | null, keep: Box[], pad: boolean, dt: number): void }; // keep: what else it must not hide. pad: for a controller

const DEEP = 7, LARGE = 1.85; // metres: how deep in the picture it hangs, where it is sharp, and how wide it is there
const BIRD = 0.12, STAR = 2.4; // half heights of the picture round the robin, and metres from the star's feet to the top of its hat
const THING = 0.7, UNDER = 0.25; // metres round a small thing, open or in the snow, and how far its middle is below where the robin lands
const EDGE = 0.96;
const ON_PAD = { arrows: 'stick', enter: 'round' } as const;

const round = (x: number, y: number, half: number): Box => ({ left: x - half, right: x + half, low: y - half, high: y + half });

/** Where the star is on the picture, in half heights of it. */
export function starOn(camera: THREE.PerspectiveCamera, star: Vec): Box {
  const feet = onPicture(camera, star), hat = onPicture(camera, { ...star, y: star.y + STAR }), arm = (hat.y - feet.y) * 0.27;
  return { left: feet.x * camera.aspect - arm, right: feet.x * camera.aspect + arm, low: feet.y, high: hat.y };
}

/** Every place for the paper, and how large it is, in half heights of the picture. */
export function placesFor(camera: THREE.PerspectiveCamera, robin: Spot, star: Vec, thing: Seen | null, more: Box[] = []): { all: Place[]; wide: number; tall: number } {
  const { aspect } = camera, slope = Math.tan((camera.fov * Math.PI) / 360), wide = LARGE / (DEEP * slope), tall = (wide * HIGH) / WIDE;
  const at = { x: robin.x * aspect, y: robin.y }, keep = [round(at.x, at.y, BIRD), starOn(camera, star), ...more];
  if (thing) keep.push(round(thing.x * aspect, thing.y - UNDER / (thing.deep * slope), THING / (thing.deep * slope)));
  return { all: places(at, { wide, tall }, { x: EDGE * aspect, y: EDGE }, keep), wide, tall };
}

export function createRobinKeys(): RobinKeys {
  const root = new THREE.Group(), notes = { arrows: drawn('arrows'), enter: drawn('enter'), stick: drawn('stick'), round: drawn('round') }, papers = Object.values(notes);
  let now: keyof typeof ROBINS = 'arrows', where: Place | null = null, size = 0;
  root.add(...papers.map(({ mesh }) => mesh));

  return {
    root,
    show(camera, robin, star, thing, what, more, pad, dt) {
      const which = what && pad ? ON_PAD[what] : what;
      for (const { mesh } of papers) mesh.visible = false;
      if (!which && size < 0.02) return;
      const { all, tall } = placesFor(camera, robin, star, thing, more), best = choose(all, where?.name ?? '');
      if (!where || size < 0.05) [now, where] = [which ?? now, best];
      // To change its picture or its side it goes away for a moment. There may be no such place any more: then it goes from where it was.
      const shown = which === now && best.name === where.name;
      where = all.find(({ name }) => name === where!.name) ?? where;
      size += ((shown ? 1 : 0) - size) * (1 - Math.exp(-(shown ? 8 : 14) * dt));

      const { mesh, picture } = notes[now], { keys } = ROBINS[now];
      mesh.visible = size > 0.02;
      picture.value = (where.below ? keys + 1 : 0) + pressed(air.uTime.value, keys);
      mesh.position.copy(fromPicture(camera, where.x / camera.aspect, where.below ? where.low + tall * (1 - size) : where.low, DEEP)); // it grows from its tail
      mesh.scale.setScalar(LARGE * Math.max(size, 0.001));
    },
  };
}

// First the pictures with the tail below, then those with the tail on top.
function drawn(which: keyof typeof ROBINS) {
  const { keys, draw } = ROBINS[which], note = createNote(2 * (keys + 1));
  for (let i = 0; i < 2 * (keys + 1); i++) {
    note.pen.setTransform(1, 0, 0, 1, 0, i * HIGH);
    paper(note.pen, i > keys);
    if (i > keys) note.pen.translate(0, TAIL);
    draw(note.pen, i % (keys + 1));
  }
  note.drawn();
  note.mesh.name = which;
  always(note);
  return note;
}
