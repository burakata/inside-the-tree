// Puts the parts of the picture together, and tells them in each frame what has happened.
import * as THREE from 'three';
import type { Place } from '../places/place.ts';
import type { Spot } from '../rules/ground.ts';
import type { Errand } from '../rules/errand.ts';
import type { Box } from '../rules/robin.ts';
import type { Star, StarEvent } from '../rules/star.ts';
import { onGarland } from '../rules/ride.ts';
import { canGive, points, type Progress } from '../rules/wishes.ts';
import { createBaubles, type Baubles } from './baubles.ts';
import { createGarland, drawBulbs, drawHalos } from './bulbs.ts';
import { calm } from './calm.ts';
import { createCookies } from './cookies.ts';
import { createDoors } from './doors.ts';
import { createFlight, type Flight } from './flight.ts';
import { createTinsel } from './garland.ts';
import { createHigh } from './high.ts';
import { createLamps } from './lamps.ts';
import { createLife } from './life.ts';
import { atBakery } from './moment.ts';
import { createNeedles, detail } from './needles.ts';
import { createPost } from './post.ts';
import { createQuality } from './quality.ts';
import { createRoofs } from './roofs.ts';
import { createRoom } from './room.ts';
import { air, BY_RIDE, LATER, shineRound } from './shade.ts';
import { clamp, lerp, vec } from './shapes.ts';
import { createSledge, type Ridden } from './sledge.ts';
import { steam } from './spark.ts';
import { createStar } from './star.ts';
import { createThings, type Helper } from './things.ts';
import { createSway } from './sway.ts';
import { createTouch, type Now } from './touch.ts';
import { createTown } from './town.ts';
import { createTracks } from './tracks.ts';
import { COLOURS, createTree } from './tree.ts';
import { createWays } from './ways.ts';

export type World = {
  resize(wide: number, high: number): void;
  robin: Flight; // to be moved before `show`
  hat: THREE.Vector3; // the top of the star's hat
  // `since`: seconds since the big wish came true. `away`: how far the view has left the star for the child, from 0 to 1.
  show(star: Star, spot: Spot | null, progress: Progress, since: number, away: number, events: StarEvent[], helper: Helper, ridden: Ridden, dt: number): void;
  baubles: Baubles['small']; // those that can be touched
  touched(now: Now, dt: number): void; // what the star and the robin have touched, and how all of it swings
  roll(): number; // how far the shell is tilted to its right
  rush: { value: number }; // how much the picture streams past, from 0 to 1
  child: THREE.Vector3; // where the child is that the view may follow
  asks(camera: THREE.PerspectiveCamera): Box | null; // where the child or the mouse is on the picture with its bubble, while it asks for something
  draw(camera: THREE.PerspectiveCamera): void;
  share(): number; // how much of the needles is drawn just now
};

const BESIDE = 32, SOONER = 16; // a bough this near to the garland lights up when a ride passes it, and so many metres before the shell is there
const HERE = 24; // a bough this near to a way belongs to the neighbourhood. No less than a lamp reaches

export function createWorld(renderer: THREE.WebGLRenderer, place: Place, trip: Errand, players: 1 | 2): World {
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.ts does the colour
  // The graphics card prepares a shader beside our own work, but whoever draws with it has to wait until it is ready. So each is
  // asked for as soon as something is made with it. Asked for one by one in the first picture they took half of the opening.
  const scene = new THREE.Scene(), eye = new THREE.Camera(), put = (...things: THREE.Object3D[]) => {
    scene.add(...things);
    for (const thing of things) renderer.compile(thing, eye);
    renderer.getContext().flush();
  };
  const post = createPost(renderer), lamps = createLamps(), centre = place.ground.pads.find(({ id }) => id === 'clearing')!.at;

  // First every light is put in its place, then the shapes are made and lit by them.
  const garland = createGarland(place, COLOURS);
  // When the wish comes true the light runs outwards from the oven, over all boughs of the neighbourhood.
  const oven = vec(place.oven.at.x, place.oven.at.y, place.oven.at.z);
  const { ride } = place, passes = Array.from({ length: 160 }, (_, i) => onGarland(ride, (i / 159) * ride.seconds));
  const byRide = (p: THREE.Vector3) => {
    const near = passes.map(({ p: q }) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)), least = Math.min(...near);
    return least < BESIDE ? BY_RIDE + passes[near.indexOf(least)]!.far : null;
  };
  const tree = createTree(place.ground, ride.points, (p, near) => near < HERE ? Math.min(place.oven.from + p.distanceTo(oven), place.oven.to) : byRide(p) ?? LATER + p.distanceTo(vec(centre.x, centre.y, centre.z)));
  const town = createTown(place, lamps), roofs = createRoofs(place, lamps), cookies = createCookies(place, lamps);
  for (const { p, colour, when } of garland.bulbs) lamps.add(p, colour, 1.7, when);
  for (const { p, colour, when, size } of tree.bulbs) lamps.add(p, colour, 3 * size, when);

  const life = createLife(place, trip, lamps), sway = createSway(calm), needles = createNeedles(lamps, sway), sledge = createSledge(ride, lamps), doors = createDoors(place, lamps), ways = createWays(place.ground, [...town.mounds, ...roofs.mounds, ...life.mounds, ...sledge.mounds, ...doors.mounds]), star = createStar(), tracks = createTracks(), baubles = createBaubles(place, tree), touch = createTouch(place, baubles, needles, sway, lamps);
  const things = createThings(place, lamps), smoke = steam(town.chimney), robin = createFlight(lamps), tinsel = createTinsel(ride, COLOURS, lamps, needles), hat = vec();
  roofs.build();
  life.build();
  doors.build();
  put(roofs.root, star.root, things.root, life.root, robin.root, smoke.points, tinsel.root, sledge.root, doors.root);
  put(ways.build(lamps));
  put(tree.build(lamps, needles));
  put(garland.build(lamps));
  put(town.build(), cookies.build(), baubles.build(lamps));
  for (const twigs of ways.twigs()) {
    const group = needles.plant(twigs, 'close', 'beside');
    if (group) put(group);
  }
  touch.build();
  put(touch.root);
  const work = players === 2 ? createHigh(place, COLOURS, lamps, needles) : null; // the second player's
  if (work) put(work.root);
  scene.add(needles.gather()); // before the room, whose own needles are only painted once
  scene.onBeforeRender = needles.choose;
  put(createRoom(renderer, needles), drawBulbs(garland.bulbs, 14), drawBulbs(tree.bulbs, 7), drawHalos([
    ...garland.bulbs.map((bulb) => ({ ...bulb, size: 2.5, power: 0.40 })),
    ...tree.bulbs.map((bulb) => ({ ...bulb, size: 4.2 * bulb.size, power: 0.34 })),
    ...town.halos,
    ...roofs.halos,
    ...cookies.halos,
    ...life.halos,
  ]));
  scene.updateMatrixWorld();
  scene.traverse((thing) => { thing.matrixAutoUpdate = [star.root, things.root, life.root, robin.root, sledge.root, roofs.root].some((root) => isInside(thing, root)); });

  air.uAside.value.set(...place.oven.aside);
  let wide = 1, high = 1, most = 1, first = true;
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
    asks: (camera) => life.asks(camera) ?? sledge.asks(camera), // never both: the mouse is far from the child
    robin,
    hat,
    baubles: baubles.small,
    touched: touch.show,
    roll: () => sledge.roll,
    rush: post.rush,
    show(who, spot, progress, since, away, events, helper, ridden, dt) {
      const { front } = progress, glows = points(progress, place.wishes), { riding } = ridden, done = !ridden.dare;
      // A ride goes past empty stretches and comes to full ones. Whatever got sharper on the first would jerk on the second.
      if (!riding) most = 1;
      else if (most === 1) most = quality.scale;
      quality.watch(dt, most);
      air.uTime.value += dt;
      air.uFront.value = front;
      air.uRide.value = done ? BY_RIDE + 900 : riding ? BY_RIDE + onGarland(ride, riding.t).far + SOONER : 0;
      life.show(progress, since, who, air.uEye.value, robin.asks && canGive(progress, place, who.p) !== null, dt);
      things.show(progress, who, helper, life.child, since, dt);
      smoke.power.value = clamp(front - place.oven.from, 0, 1);
      // Each of its points that glows makes the star's light reach further. While the view is with the child, the light is too.
      air.uStar.value.set(who.p.x, who.p.y + 0.95, who.p.z).lerp(life.child, away);
      air.uStrung.value = atBakery(trip, since, away) ? 0 : 1;
      air.uPower.value = lerp(1 + glows * 0.35 + (riding ? 0.5 : 0) + Math.min(who.shine, 1) * 2.4, 0.45, away) + Math.sin(air.uTime.value * 3) * 0.03;
      if (work) {
        work.show(progress.rung, helper.wakes, dt);
        baubles.glow(work.glows);
      }
      doors.show(progress, who, dt);
      shineRound([...doors.lights, ...(work?.lights ?? [])]);
      air.uGround.value = lerp(spot?.y ?? who.p.y, life.child.y - 0.7, away);
      const near = [...garland.posts].sort((a, b) => a.distanceToSquared(air.uStar.value) - b.distanceToSquared(air.uStar.value));
      air.uPosts.value.forEach((post1, i) => post1.copy(near[i]!));
      if (events.includes('step')) tracks.step(who);
      if (events.includes('land')) tracks.land(who);
      roofs.show(progress, who, spot, events, dt);
      sledge.show(ridden, who, air.uEye.value, dt);
      tinsel.show(riding, progress.garland, done, dt);
      star.show(who, events, glows, sledge.seat, dt);
      star.hat.getWorldPosition(hat);
    },
    draw(camera) {
      air.uEye.value.copy(camera.position);
      town.hide(camera.position, air.uStar.value);
      roofs.hide(camera.position, air.uStar.value);
      cookies.hide(camera.position, air.uStar.value);
      baubles.reflect(renderer, scene, camera, [star.root, robin.root, touch.root]);
      renderer.setRenderTarget(post.target);
      if (first) paintHidden(renderer, scene, camera);
      first = false;
      renderer.render(scene, camera);
      post.finish(camera);
    },
  };
}

// What is seen for the first time makes the picture wait for its shader, and that would be at the moments of joy.
function paintHidden(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  const were: [THREE.Object3D, boolean, boolean][] = [];
  scene.traverse((thing) => {
    let hidden = false;
    for (let up: THREE.Object3D | null = thing; up; up = up.parent) hidden ||= !up.visible;
    if (hidden) were.push([thing, thing.visible, thing.frustumCulled]);
  });
  for (const [thing] of were) thing.visible = !(thing.frustumCulled = false);
  renderer.render(scene, camera);
  for (const [thing, visible, culled] of were) Object.assign(thing, { visible, frustumCulled: culled });
}

function isInside(thing: THREE.Object3D, whole: THREE.Object3D): boolean {
  for (let up: THREE.Object3D | null = thing; up; up = up.parent) if (up === whole) return true;
  return false;
}
