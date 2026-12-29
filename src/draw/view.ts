// The view behind the star. It turns with the way, so that pressing only forward follows it.
import * as THREE from 'three';
import { ahead, spotsAt, type Ground, type Spot, type Vec } from '../rules/ground.ts';
import type { Box } from '../rules/robin.ts';
import type { Star } from '../rules/star.ts';
import { clamp, lerp, smoothstep, vec } from './shapes.ts';
import { trunkRadius } from './tree.ts';

// Somebody in a clearing, where there is no way to follow: forward leads to them, and back out again.
// `faces`: they stand in a row, and the view keeps looking this way, so that left and right lead along the row.
// `tells`: how fast the view comes round while they show the star something, 0 otherwise.
type Waits = { at: Vec; out: Vec; faces?: number; tells?: number };

/** What is to be seen through an open door: the middle of it, and which way the door faces. */
export type Peep = { at: Vec; faces: number; side: 1 | -1; high?: true }; // side: on which side of the way straight out of it the star stood. The eye goes to the other. high: it hangs above everything, so the star is in nobody's way

export type View = {
  camera: THREE.PerspectiveCamera;
  yaw: number; // the direction the view looks along the way
  look: { x: number; y: number }; // how far the player has turned it by hand
  on: Spot | null; // the piece the view follows
  back: boolean; // the star goes along the piece from its end to its start
  sights: Vec[]; // what it turns towards while the star passes
  waits: Waits[];
  meets: Vec | null; // somebody beside the way whom the star should see beside itself, and not hide with its own back
  told: Vec | null; // who shows the star something, or did last
  close: number; // 0 to 1: how far the view has come round and closer to see what they show
  peep: Peep | null; // the door it looks through, until it is all the way back from there
  looksIn: boolean; // whether it does now
  into: number; // 0 to 1: how far it has gone there
  against: number; // seconds the star has been walking towards the view
  wide: number; // degrees that it is wider than at rest, on a ride
  swung: boolean; // the view has come round while "back" was held, so "back" goes on the same way until it is let go
};

const DISTANCE = 7.4, PITCH = 0.33, TURN_ROUND = 0.9, STRAIGHT = 0.35; // STRAIGHT: a stick tilted up to about 19 degrees from forward
const CLEARING = 18, LEVEL = 6; // metres across, and how much higher or lower still belongs to it
const PAST = 0.32; // how far beside whoever waits there the view points, or the star would stand before their face. Forward still ends at them, in a curve
const SIDE = 0.9, CLOSER = 4.6; // while they show it: how far to the side of them the view points, so that they and the star are seen beside each other, and its distance then
const MOST = 0.38, AWAY = 1.1, MEETS = 6.5; // whom it meets beside a way: how far the view turns towards them, or it would look through the canes on the other side, how far away from them, and from how near a star that stands still looks closer
const ROOM = 1.12, STEPS_BACK = 4.5; // metres between the star and them, as seen from the eye, and how much further away it is for both to fit into a tall picture
const turnTo = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;
const eased = (speed: number, dt: number) => 1 - Math.exp(-speed * dt);

export function createView(sights: Vec[] = [], meets: Vec | null = null): View {
  return { camera: new THREE.PerspectiveCamera(55, 1, 0.25, 420), yaw: 0, look: { x: 0, y: 0 }, on: null, back: false, sights, waits: [], meets, told: null, close: 0, peep: null, looksIn: false, into: 0, against: 0, wide: 0, swung: false };
}

const heading = (view: View) => vec(Math.sin(view.yaw), 0, Math.cos(view.yaw));

// Which piece to follow. At a fork the view stays with the piece the star is on until it has left it.
function choose(view: View, g: Ground, star: Star): void {
  const spots = spotsAt(g, star.p).filter((spot) => star.p.y - spot.y < 4), before = view.on;
  const same = spots.find((spot) => spot.id === before?.id);
  const ways = spots.filter((spot) => spot.along.x || spot.along.z);
  const next = same && ways.includes(same) ? same : ways.sort((a, b) => Math.abs(a.d) / a.half - Math.abs(b.d) / b.half)[0] ?? same ?? spots[0];
  if (!next) return;
  if (next.id !== before?.id) {
    const f = heading(view), with1 = next.along.x * f.x + next.along.z * f.z;
    view.back = with1 < -0.25; // where a way is entered sideways, its own direction wins
  }
  view.on = next;
}

// The direction to walk in and to look in: towards a point a little further along the piece.
export function wayForward(view: View, g: Ground, star: Star, distance: number): number {
  const spot = view.on;
  if (!spot || (!spot.along.x && !spot.along.z)) return view.yaw;
  const to = ahead(g, spot, view.back ? -distance : distance), x = to.x - star.p.x, z = to.z - star.p.z;
  const turn = view.back ? -1 : 1, before = (x * spot.along.x + z * spot.along.z) * turn > 0;
  if (before && Math.hypot(x, z) > 1.2) return Math.atan2(x, z);
  // At the end and past it: keep looking the way it pointed, or the star would turn back for the end again and again.
  return Math.atan2(spot.along.x * turn, spot.along.z * turn);
}

// Turns "right and forward" on the keys or a stick into a direction in the world. A stick is never tilted exactly forward, so nearly will do:
// what it goes to the side is still walked, but the way is followed.
export function inTheWorld(view: View, g: Ground, star: Star, keys: { x: number; y: number }): { x: number; z: number } {
  if (keys.y >= 0) view.swung = false;
  if (!keys.x && !keys.y) return { x: 0, z: 0 };
  const y = view.swung ? -keys.y : keys.y, straight = Math.abs(keys.x) < STRAIGHT * y && Math.abs(view.look.x) < 0.3;
  const yaw = view.swung || straight ? wayForward(view, g, star, 3.2) : view.yaw + view.look.x;
  const f = { x: Math.sin(yaw), z: Math.cos(yaw) };
  return { x: f.x * y - f.z * keys.x, z: f.z * y + f.x * keys.x };
}

// In a clearing: how far to turn. Gently after a star that walks across it and towards whoever waits there, so that forward leads to them and
// back leads out. `ahead`: how fast the star goes forward, `aside`: which part of its walk goes to the side.
function across({ waits, yaw }: View, star: Star, ahead: number, aside: number): number {
  const here = waits.find(({ at }) => Math.abs(star.p.y - at.y) < LEVEL && Math.hypot(star.p.x - at.x, star.p.y - at.y, star.p.z - at.z) <= CLEARING);
  const after = here?.faces === undefined ? aside * 0.6 : 0;
  if (!here) return after;
  const to = here.faces === undefined ? glance([here.at], star, yaw - PAST) : turnTo(0, here.faces - yaw, 1);
  const out = turnTo(0, Math.atan2(star.p.x - here.out.x, star.p.z - here.out.z) - yaw, 1);
  return after + to + (out - to) * smoothstep(-ahead, 0.5, 3); // not from one to the other at once, or the view would tremble when the star walks across
}

// How far the view turns from the way towards something worth seeing: more the closer it is, and never so far that the way is lost.
function glance(sights: Vec[], star: Star, way: number): number {
  let turn = 0;
  for (const { x, y, z } of sights) {
    const near = Math.abs(star.p.y - y) < 4 ? smoothstep(-Math.hypot(x - star.p.x, z - star.p.z), -13, -4) : 0;
    turn += clamp(turnTo(0, Math.atan2(x - star.p.x, z - star.p.z) - way, 1), -0.95, 0.95) * near;
  }
  return turn;
}

// The same for somebody the star meets beside the way. They are to be seen beside the star, always on their own side of the way, so the view
// points past them: the further, the nearer they are.
function meeting({ meets, on }: View, star: Star, way: number): number {
  if (!meets || !on || Math.abs(star.p.y - meets.y) > 4) return 0;
  const x = meets.x - star.p.x, z = meets.z - star.p.z, far = Math.hypot(x, z), { along, d } = on;
  const side = Math.sign(along.x * z - along.z * x + d) * (along.x * Math.sin(way) + along.z * Math.cos(way) < 0 ? 1 : -1); // 1: to the left of whoever looks along the way
  const past = 0.25 + Math.asin(Math.min(ROOM / far, 1)), off = side * turnTo(0, Math.atan2(x, z) - way, 1); // off: how far round to them it is on their own side
  return side * clamp((off < -Math.PI / 2 ? off + 2 * Math.PI : off) - past, -AWAY, MOST) * smoothstep(-far, -13, -4);
}

/** `calm`: for whoever has told their computer that things should move less. The view does not go up and down with a star that bounces. */
export function follow(view: View, g: Ground, star: Star, dt: number, calm = false): void {
  widen(view, 0, dt);
  choose(view, g, star);
  const speed = Math.hypot(star.v.x, star.v.z), f = heading(view);

  // Whoever walks towards the view for a while is on the way back: the view swings round behind the star.
  // Not when the player has turned the view by hand: then the star only walks where they look.
  const ahead = star.v.x * f.x + star.v.z * f.z, towards = speed > 3 && Math.abs(view.look.x) < 1 && ahead / speed < -0.7;
  view.against = towards ? view.against + dt : 0;
  const onWay = view.on !== null && (view.on.along.x !== 0 || view.on.along.z !== 0);
  if (onWay && view.against > TURN_ROUND && !view.swung) {
    view.back = !view.back;
    view.swung = true;
    view.against = 0;
  }

  const stair = view.on?.stair ? 0.3 : 0; // on the stair a little outwards, past the trunk
  const aside = speed > 0.5 ? (star.v.x * f.z - star.v.z * f.x) / speed : 0;
  const teller = view.waits.find(({ tells }) => tells), quick = teller?.tells ?? 0, { meets } = view;
  // Not once they are behind it: then the picture would have to be of both sides at once.
  const stands = meets && speed < 0.5 && Math.hypot(star.p.x - meets.x, star.p.y - meets.y, star.p.z - meets.z) < MEETS && (meets.x - star.p.x) * f.x + (meets.z - star.p.z) * f.z > lerp(-0.5, -1.5, wide(view));
  const told = teller?.at ?? (stands ? meets : null);
  if (told) view.told = told;
  const way = wayForward(view, g, star, 5) - (view.back ? -stair : stair), want = teller ? Math.atan2(teller.at.x - star.p.x, teller.at.z - star.p.z) + SIDE
    : onWay ? way + glance(view.sights, star, way) + meeting(view, star, way) : view.yaw + across(view, star, ahead, aside);
  view.yaw = turnTo(view.yaw, want, eased(quick || (speed > 0.5 ? 2.3 : 1), dt));
  view.close = lerp(view.close, told ? 1 : 0, eased(quick || (calm ? 1.4 : 2.3), dt));
  view.into = lerp(view.into, view.looksIn ? 1 : 0, eased(calm ? 1.4 : 2.6, dt));
  if (speed > 0.5) {
    view.look.x *= Math.exp(-0.9 * dt);
    view.look.y *= Math.exp(-0.9 * dt);
  }
  place(view, star, eased(6.5, dt), calm && view.on?.bounce ? view.on.y + 1.4 : star.p.y);
}

const eye = vec(), aim = vec(), aimed = vec();

/** How much room the picture has at its sides: 0 on a phone held upright, 1 on a computer. */
const wide = (view: View): number => smoothstep(view.camera.aspect, 0.8, 1.4);

function place(view: View, star: Star, part: number, high = star.p.y): void {
  // A tall picture is too narrow to come closer. Whoever is met beside the way does not even fit into it beside the star, unless it steps back.
  const { camera, told, meets, close } = view, near = close * wide(view), yaw = view.yaw + view.look.x, pitch = PITCH + view.look.y - 0.07 * near;
  const distance = lerp(DISTANCE, CLOSER, near) + (told === meets ? STEPS_BACK * (close - near) : 0);
  const f = vec(Math.sin(yaw), 0, Math.cos(yaw)), p = vec(star.p.x, high, star.p.z);
  eye.copy(p).addScaledVector(f, -distance * Math.cos(pitch));
  eye.y += 1.15 + distance * Math.sin(pitch);
  aim.copy(p).addScaledVector(f, 3.4);
  aim.y += 1.65;
  if (told) aim.lerp(p.set((p.x + told.x) / 2, p.y + 1.45, (p.z + told.z) / 2), close);
  // Never inside the trunk.
  const far = Math.hypot(eye.x, eye.z), least = trunkRadius(eye.y) + 1.3;
  if (far < least) {
    eye.x *= least / far;
    eye.z *= least / far;
  }
  if (view.peep && view.into > 0.001) {
    const inside = lookIn(view.peep, star.p, camera.aspect);
    eye.lerp(inside.eye, view.into);
    aim.lerp(inside.aim, view.into);
    zoom(view, inside.fov);
  } else if (!view.looksIn) lookAway(view);
  camera.position.lerp(eye, part);
  aimed.lerp(aim, part);
  camera.lookAt(aimed);
}

const HOLDS = { wide: 1.95, high: 3 }; // metres that the picture takes in at the door: on a phone held upright its width decides
const BEHIND = 1.9, FRONTAL = 5, HALF_STAR = 1.05, HALF_DOOR = 0.65, HALF_HIGH = 0.8, ASKEW = 0.7; // how far behind the star the eye goes, and from the door where the star does not count, half as wide as the star and as the door, and how far it may go round to the side
/** Where the eye goes to look through a door over the star's shoulder, at what, and how narrowly. It goes straight in front if it can, and otherwise so far to the side that the star does not stand before what is to be seen. */
export function lookIn({ at, faces, side, high }: Peep, star: Vec, aspect: number): { eye: THREE.Vector3; aim: THREE.Vector3; fov: number } {
  const x = star.x - at.x, z = star.z - at.z, far = Math.hypot(x, z) || 1, off = turnTo(0, Math.atan2(x, z) - faces, 1), away = high ? FRONTAL : far + BEHIND;
  const past = high ? 0 : Math.asin(Math.min((HALF_STAR + HALF_DOOR * (1 - far / away)) / far, 1)), turn = faces - side * clamp(past - side * off, 0, ASKEW);
  return {
    eye: vec(at.x + Math.sin(turn) * away, at.y + 0.5, at.z + Math.cos(turn) * away),
    aim: vec(at.x, at.y, at.z),
    fov: (Math.atan(Math.max(HOLDS.high, HOLDS.wide / aspect) / 2 / away) * 360) / Math.PI,
  };
}

/** Where the opening of the door is on the picture while the view looks in, in half heights of it. */
export function opening({ camera, peep, looksIn }: View): Box | null {
  if (!peep || !looksIn) return null;
  const { at, faces } = peep, corners = [-HALF_DOOR, HALF_DOOR].flatMap((across) => [-HALF_HIGH, HALF_HIGH].map((up) => onPicture(camera, { x: at.x + Math.cos(faces) * across, y: at.y + up, z: at.z - Math.sin(faces) * across })));
  if (corners.some(({ deep }) => deep < 1)) return null; // the view has yet to turn to it
  const xs = corners.map(({ x }) => x * camera.aspect), ys = corners.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) };
}

function lookAway(view: View): void {
  if (!view.peep) return;
  Object.assign(view, { peep: null, looksIn: false, into: 0 });
  zoom(view);
}

/** For a row of houses, of which this is the one in the middle. */
export const row = ({ at, back }: { at: Vec; back: Vec }, out: Vec): Waits => ({ at: back, out, faces: Math.atan2(back.x - at.x, back.z - at.z) });

/** Where something is on the picture, from -1 to 1 to the right and up, and how many metres deep in it. Less than 0 is behind the eye. */
export function onPicture(camera: THREE.PerspectiveCamera, p: Vec): { x: number; y: number; deep: number } {
  camera.updateMatrixWorld(); // it may have moved since it was last drawn
  const seen = vec(p.x, p.y, p.z).applyMatrix4(camera.matrixWorldInverse), high = -seen.z * Math.tan((camera.fov * Math.PI) / 360);
  return { x: seen.x / (high * camera.aspect), y: seen.y / high, deep: -seen.z };
}

/** The same for something that may be anywhere: what is behind the eye is on the side to which the view would have to turn for it. */
export function whereabouts(camera: THREE.PerspectiveCamera, p: Vec): { x: number; y: number; deep: number } {
  const { x, y, deep } = onPicture(camera, p);
  return deep < 0 ? { x: -x, y: -y, deep } : { x, y, deep };
}

/** The other way round: the place in the world that is seen there. */
export function fromPicture(camera: THREE.PerspectiveCamera, x: number, y: number, deep: number): THREE.Vector3 {
  camera.updateMatrixWorld();
  const high = deep * Math.tan((camera.fov * Math.PI) / 360);
  return vec(x * high * camera.aspect, y * high, -deep).applyMatrix4(camera.matrixWorld);
}

export function lookAround(view: View, x: number, y: number): void {
  if (view.looksIn) return; // nothing of it would be seen, and then the star would walk off to where the view had been turned
  view.look.x = turnTo(0, view.look.x - x * 0.005, 1); // at most half a turn, so that it never unwinds in circles
  view.look.y = clamp(view.look.y + y * 0.004, -0.24, 0.95); // any lower and the eye would be under the snow
}

/** On a ride: close behind the shell and low, banking with it, and wider the faster it goes. It looks into the bend, towards `ahead`. `calm`: for whoever has told their computer that things should move less. */
export function ride(view: View, { p, along, speed }: { p: Vec; along: Vec; speed: number }, ahead: Vec, roll: number, calm: boolean, dt: number): void {
  const { camera } = view, x = ahead.x - p.x, z = ahead.z - p.z;
  view.close = 0; // it has a place of its own here
  lookAway(view);
  view.yaw = turnTo(view.yaw, Math.hypot(x, z) > 3 ? Math.atan2(x, z) : Math.atan2(along.x, along.z), eased(calm ? 2.6 : 4, dt));
  view.look.x *= Math.exp(-0.9 * dt);
  view.look.y *= Math.exp(-0.9 * dt);
  const yaw = view.yaw + view.look.x, f = vec(Math.sin(yaw), 0, Math.cos(yaw)), high = 2.75 + 5 * Math.max(view.look.y, -0.2);
  eye.set(p.x, p.y + high - along.y * 4.6, p.z).addScaledVector(f, -6.2);
  aim.set(p.x, p.y + 1.25 + along.y * 4.5, p.z).addScaledVector(f, 5);
  camera.position.lerp(eye, eased(9, dt));
  aimed.lerp(aim, eased(11, dt));
  camera.lookAt(aimed);
  if (!calm) camera.rotateZ(-roll * 0.42);
  widen(view, calm ? 0 : clamp((speed - 9) * 0.85, 0, 14), dt);
}

/** After a ride: it looks for the way again. */
export function arrive(view: View): void {
  Object.assign(view, { on: null, back: false, against: 0, swung: false });
}

function widen(view: View, to: number, dt: number): void {
  if (Math.abs(view.wide - to) < 0.01) return;
  view.wide += (to - view.wide) * eased(2.4, dt);
  zoom(view);
}

// inside: how narrowly it looks through a door.
function zoom({ camera, wide, into }: View, inside = camera.fov): void {
  camera.fov = lerp(55 * (1 + 0.25 * (1 - smoothstep(camera.aspect, 0.6, 1.2))) + wide, inside, into);
  camera.updateProjectionMatrix();
}

// Back behind the star at once, after the view has been somewhere else.
export function rejoin(view: View, star: Star): void {
  view.close = 0; // whom it had come closer to may be gone
  lookAway(view);
  place(view, star, 1);
}

// Puts the view where it belongs at once, as at the start.
export function settle(view: View, g: Ground, star: Star): void {
  view.on = null;
  choose(view, g, star);
  view.back = false; // onwards, whichever way it looked before
  view.yaw = wayForward(view, g, star, 5);
  place(view, star, 1);
}

export function resize(view: View, wide: number, high: number): void {
  view.camera.aspect = wide / high;
  zoom(view);
}
