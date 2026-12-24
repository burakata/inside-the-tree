// Puts the parts of the picture together, and tells them in each frame what has happened.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Spot } from '../rules/ground.ts';
import type { Star, StarEvent } from '../rules/star.ts';
import { createBaubles } from './baubles.ts';
import { createGarland, drawBulbs, drawHalos } from './bulbs.ts';
import { createCookies } from './cookies.ts';
import { createLamps } from './lamps.ts';
import { createNeedles, detail } from './needles.ts';
import { createPost } from './post.ts';
import { createQuality } from './quality.ts';
import { createRoom } from './room.ts';
import { air } from './shade.ts';
import { vec } from './shapes.ts';
import { createStar } from './star.ts';
import { createTown } from './town.ts';
import { createTracks } from './tracks.ts';
import { COLOURS, createTree } from './tree.ts';
import { createWays } from './ways.ts';

export type World = {
  resize(wide: number, high: number): void;
  show(star: Star, spot: Spot | null, front: number, events: StarEvent[], dt: number): void;
  draw(camera: THREE.PerspectiveCamera): void;
  share(): number; // how much of the needles is drawn just now
};

const LATER = 400; // the other boughs light up after everything on the way

export function createWorld(renderer: THREE.WebGLRenderer, place: Place): World {
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.ts does the colour
  const scene = new THREE.Scene(), lamps = createLamps(), centre = place.ground.pads.at(-1)!.at;

  // First every light is put in its place, then the shapes are made and lit by them.
  const garland = createGarland(place, COLOURS);
  const tree = createTree(place.ground, (p) => LATER + p.distanceTo(vec(centre.x, centre.y, centre.z)));
  const town = createTown(place, lamps), cookies = createCookies(place, lamps);
  for (const { p, colour, when } of garland.bulbs) lamps.add(p, colour, 1.7, when);
  for (const { p, colour, when, size } of tree.bulbs) lamps.add(p, colour, 3 * size, when);

  const needles = createNeedles(lamps), ways = createWays(place.ground, town.mounds), star = createStar(), tracks = createTracks(), baubles = createBaubles(place.ground, tree);
  scene.add(ways.build(lamps), tree.build(lamps, needles), garland.build(lamps), town.build(), cookies.build(), baubles.build(lamps), star.root);
  for (const twigs of ways.twigs()) {
    const group = needles.plant(twigs, 'close');
    if (group) scene.add(group);
  }
  scene.add(createRoom(renderer, needles), drawBulbs(garland.bulbs, 14), drawBulbs(tree.bulbs, 7), drawHalos([
    ...garland.bulbs.map((bulb) => ({ ...bulb, size: 2.5, power: 0.40 })),
    ...tree.bulbs.map((bulb) => ({ ...bulb, size: 4.2 * bulb.size, power: 0.34 })),
    ...town.halos,
    ...cookies.halos,
  ]));
  scene.updateMatrixWorld();
  scene.traverse((thing) => { thing.matrixAutoUpdate = thing === star.root || isInside(thing, star.root); });

  const post = createPost(renderer);
  let wide = 1, high = 1;
  const quality = createQuality(() => resize(wide, high));
  function resize(w: number, h: number) {
    [wide, high] = [w, h];
    const scale = Math.min(window.devicePixelRatio, 1.5) * quality.scale;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    post.size(Math.round(w * scale), Math.round(h * scale));
    air.uPixels.value = h * scale;
  }

  return {
    resize,
    share: () => detail.share,
    show(who, spot, front, events, dt) {
      quality.watch(dt);
      air.uTime.value += dt;
      air.uFront.value = front;
      air.uStar.value.set(who.p.x, who.p.y + 0.95, who.p.z);
      air.uPower.value = 1 + Math.min(who.shine, 1) * 2.4 + Math.sin(air.uTime.value * 3) * 0.03;
      air.uGround.value = spot?.y ?? who.p.y;
      const near = [...garland.posts].sort((a, b) => a.distanceToSquared(air.uStar.value) - b.distanceToSquared(air.uStar.value));
      air.uPosts.value.forEach((post1, i) => post1.copy(near[i]!));
      if (events.includes('step')) tracks.step(who);
      if (events.includes('land')) tracks.land(who);
      star.show(who, events, dt);
    },
    draw(camera) {
      air.uEye.value.copy(camera.position);
      town.hide(camera.position, air.uStar.value);
      cookies.hide(camera.position, air.uStar.value);
      baubles.reflect(renderer, scene, camera, star.root);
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
