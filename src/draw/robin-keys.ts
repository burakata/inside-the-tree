// The second player's keys on a piece of paper beside the robin, whose tail points at it: the arrows until it has been flown, Enter where it can do something.
// Like the robin it lives on the picture.
import * as THREE from 'three';
import type { Vec } from '../rules/ground.ts';
import { createNote, HIGH, paper, TAIL, WIDE } from './note.ts';
import { choose, places, type Box } from './notes.ts';
import { always, pressed, ROBINS } from './press.ts';
import { air } from './shade.ts';
import { fromPicture, onPicture } from './view.ts';

type Which = keyof typeof ROBINS;
type Spot = { x: number; y: number }; // on the picture, from -1 to 1
export type RobinKeys = { root: THREE.Group; show(camera: THREE.PerspectiveCamera, robin: Spot, star: Vec, thing: Spot | null, which: Which | null, dt: number): void };

const DEEP = 7, LARGE = 1.85; // metres: how deep in the picture it hangs, where it is sharp, and how wide it is there
const BIRD = 0.12, THING = 0.13, STAR = 2.4; // half heights of the picture round the robin and a thing, and metres from the star's feet to the top of its hat
const EDGE = 0.96;

const round = (x: number, y: number, half: number): Box => ({ left: x - half, right: x + half, low: y - half, high: y + half });

export function createRobinKeys(): RobinKeys {
  const root = new THREE.Group(), notes = { arrows: drawn('arrows'), enter: drawn('enter') };
  let now: Which = 'arrows', where = '', size = 0;
  root.add(notes.arrows.mesh, notes.enter.mesh);

  return {
    root,
    show(camera, robin, star, thing, which, dt) {
      notes.arrows.mesh.visible = notes.enter.mesh.visible = false;
      if (!which && size < 0.02) return;
      const { aspect } = camera, high = DEEP * Math.tan((camera.fov * Math.PI) / 360), wide = LARGE / high, tall = (wide * HIGH) / WIDE;
      const at = { x: robin.x * aspect, y: robin.y }, feet = onPicture(camera, star), hat = onPicture(camera, { ...star, y: star.y + STAR }), arm = (hat.y - feet.y) * 0.27;
      const body = { left: feet.x * aspect - arm, right: feet.x * aspect + arm, low: feet.y, high: hat.y };
      const all = places(at, { wide, tall }, { x: EDGE * aspect, y: EDGE }, [round(at.x, at.y, BIRD), body, ...(thing ? [round(thing.x * aspect, thing.y, THING)] : [])]);
      const best = choose(all, where);
      if (size < 0.05) [now, where] = [which ?? now, best.name];
      // To change its picture or its side it goes away for a moment.
      const old = all.find(({ name }) => name === where) ?? best, shown = which === now && best.name === where;
      size += ((shown ? 1 : 0) - size) * (1 - Math.exp(-(shown ? 8 : 14) * dt));

      const { mesh, picture } = notes[now], { keys } = ROBINS[now];
      mesh.visible = size > 0.02;
      picture.value = (old.below ? keys + 1 : 0) + pressed(air.uTime.value, keys);
      mesh.position.copy(fromPicture(camera, old.x / aspect, old.below ? old.low + tall * (1 - size) : old.low, DEEP)); // it grows from its tail
      mesh.scale.setScalar(LARGE * Math.max(size, 0.001));
    },
  };
}

// First the pictures with the tail below, then those with the tail on top.
function drawn(which: Which) {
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
