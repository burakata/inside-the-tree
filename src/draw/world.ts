// Puts the parts of the picture together, and tells them in each frame what has happened.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Spot } from '../rules/ground.ts';
import type { Errand } from '../rules/errand.ts';
import type { Star, StarEvent } from '../rules/star.ts';
import { canGive, type Progress } from '../rules/wishes.ts';
import { createBaubles } from './baubles.ts';
import { createGarland, drawBulbs, drawHalos } from './bulbs.ts';
import { createCookies } from './cookies.ts';
import { createFlight, type Flight } from './flight.ts';
import { createHigh } from './high.ts';
import { createLamps } from './lamps.ts';
import { createLife } from './life.ts';
import { createNeedles, detail } from './needles.ts';
import { createPost } from './post.ts';
import { createQuality } from './quality.ts';
import { createRoom } from './room.ts';
import { air } from './shade.ts';
import { clamp, lerp, vec } from './shapes.ts';
import { steam } from './spark.ts';
import { createStar } from './star.ts';
import { createThings, type Helper } from './things.ts';
import { createTown } from './town.ts';
import { createTracks } from './tracks.ts';
import { COLOURS, createTree } from './tree.ts';
import { createWays } from './ways.ts';

export type World = {
  resize(wide: number, high: number): void;
  robin: Flight; // to be moved before `show`
  hat: THREE.Vector3; // the top of the star's hat
  // `since`: seconds since the big wish came true. `away`: how far the view has left the star for the child, from 0 to 1.
  show(star: Star, spot: Spot | null, progress: Progress, since: number, away: number, events: StarEvent[], helper: Helper, dt: number): void;
  child: THREE.Vector3; // where the child is that the view may follow
  draw(camera: THREE.PerspectiveCamera): void;
  share(): number; // how much of the needles is drawn just now
};

const LATER = 1000; // the rest of the tree lights up long after the neighbourhood
const HERE = 24; // a bough this near to a way belongs to the neighbourhood. No less than a lamp reaches

export function createWorld(renderer: THREE.WebGLRenderer, place: Place, trip: Errand, players: 1 | 2): World {
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.ts does the colour
  const scene = new THREE.Scene(), lamps = createLamps(), centre = place.ground.pads.at(-1)!.at;

  // First every light is put in its place, then the shapes are made and lit by them.
  const garland = createGarland(place, COLOURS);
  // When the wish comes true the light runs outwards from the oven, over all boughs of the neighbourhood.
  const oven = vec(place.oven.at.x, place.oven.at.y, place.oven.at.z);
  const tree = createTree(place.ground, (p, near) => near < HERE ? Math.min(place.oven.from + p.distanceTo(oven), place.oven.to) : LATER + p.distanceTo(vec(centre.x, centre.y, centre.z)));
  const town = createTown(place, lamps), cookies = createCookies(place, lamps);
  for (const { p, colour, when } of garland.bulbs) lamps.add(p, colour, 1.7, when);
  for (const { p, colour, when, size } of tree.bulbs) lamps.add(p, colour, 3 * size, when);

  const life = createLife(place, trip, lamps), needles = createNeedles(lamps), ways = createWays(place.ground, [...town.mounds, ...life.mounds]), star = createStar(), tracks = createTracks(), baubles = createBaubles(place, tree);
  const things = createThings(place, lamps), smoke = steam(town.chimney), robin = createFlight(lamps), hat = vec();
  scene.add(ways.build(lamps), tree.build(lamps, needles), garland.build(lamps), town.build(), cookies.build(), baubles.build(lamps), star.root, things.root, life.root, robin.root, smoke.points);
  for (const twigs of ways.twigs()) {
    const group = needles.plant(twigs, 'close');
    if (group) scene.add(group);
  }
  const work = players === 2 ? createHigh(place, COLOURS, lamps, needles) : null; // the second player's
  if (work) scene.add(work.root);
  scene.add(needles.gather()); // before the room, whose own needles are only painted once
  scene.onBeforeRender = needles.choose;
  scene.add(createRoom(renderer, needles), drawBulbs(garland.bulbs, 14), drawBulbs(tree.bulbs, 7), drawHalos([
    ...garland.bulbs.map((bulb) => ({ ...bulb, size: 2.5, power: 0.40 })),
    ...tree.bulbs.map((bulb) => ({ ...bulb, size: 4.2 * bulb.size, power: 0.34 })),
    ...town.halos,
    ...cookies.halos,
  ]));
  scene.updateMatrixWorld();
  scene.traverse((thing) => { thing.matrixAutoUpdate = [star.root, things.root, life.root, robin.root].some((root) => isInside(thing, root)); });

  const post = createPost(renderer);
  let wide = 1, high = 1;
  const quality = createQuality(() => resize(wide, high));
  function resize(w: number, h: number) {
    [wide, high] = [w, h];
    const scale = Math.min(window.devicePixelRatio, 1.5) * quality.scale, across = Math.round(w * scale), up = Math.round(h * scale);
    if (post.target.width === across && post.target.height === up) return; // only the needles have changed. Making the pictures anew costs a frame or two
    renderer.setPixelRatio(1);
    renderer.setSize(across, up, false);
    post.size(across, up);
    air.uPixels.value = h * scale;
  }

  return {
    resize,
    share: () => detail.share,
    child: life.child,
    robin,
    hat,
    show(who, spot, progress, since, away, events, helper, dt) {
      const { front, granted } = progress;
      quality.watch(dt);
      air.uTime.value += dt;
      air.uFront.value = front;
      life.show(progress, since, who, air.uEye.value, robin.asks && canGive(progress, place, who.p) !== null, dt);
      things.show(progress, who, helper, life.child, since, dt);
      smoke.power.value = clamp(front - place.oven.from, 0, 1);
      // Each of its points that glows makes the star's light reach further. While the view is with the child, the light is too.
      air.uStar.value.set(who.p.x, who.p.y + 0.95, who.p.z).lerp(life.child, away);
      air.uPower.value = lerp(1 + granted.length * 0.35 + Math.min(who.shine, 1) * 2.4, 0.45, away) + Math.sin(air.uTime.value * 3) * 0.03;
      if (work) {
        work.show(progress.rung, helper.wakes, dt);
        baubles.glow(work.glows);
      }
      air.uGround.value = lerp(spot?.y ?? who.p.y, life.child.y - 0.7, away);
      const near = [...garland.posts].sort((a, b) => a.distanceToSquared(air.uStar.value) - b.distanceToSquared(air.uStar.value));
      air.uPosts.value.forEach((post1, i) => post1.copy(near[i]!));
      if (events.includes('step')) tracks.step(who);
      if (events.includes('land')) tracks.land(who);
      star.show(who, events, granted.length, dt);
      star.hat.getWorldPosition(hat);
    },
    draw(camera) {
      air.uEye.value.copy(camera.position);
      town.hide(camera.position, air.uStar.value);
      cookies.hide(camera.position, air.uStar.value);
      baubles.reflect(renderer, scene, camera, [star.root, robin.root]);
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      post.finish(camera);
    },
  };
}

function isInside(thing: THREE.Object3D, whole: THREE.Object3D): boolean {
  for (let up: THREE.Object3D | null = thing; up; up = up.parent) if (up === whole) return true;
  return false;
}
