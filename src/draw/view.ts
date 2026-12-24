// The view behind the star. It turns with the way, so that pressing only forward follows it.
import * as THREE from 'three';
import { ahead, spotsAt, type Ground, type Spot } from '../rules/ground.ts';
import type { Star } from '../rules/star.ts';
import { clamp, smoothstep, vec } from './shapes.ts';
import { trunkRadius } from './tree.ts';

export type View = {
  camera: THREE.PerspectiveCamera;
  yaw: number; // the direction the view looks along the way
  look: { x: number; y: number }; // how far the player has turned it by hand
  on: Spot | null; // the piece the view follows
  back: boolean; // the star goes along the piece from its end to its start
  against: number; // seconds the star has been walking towards the view
  keys: number; // what "forward" on the keys is turned by, while a key stays down and the view swings round
};

const DISTANCE = 7.4, PITCH = 0.33, TURN_ROUND = 0.9;
const turnTo = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;
const eased = (speed: number, dt: number) => 1 - Math.exp(-speed * dt);

export function createView(): View {
  return { camera: new THREE.PerspectiveCamera(55, 1, 0.25, 420), yaw: 0, look: { x: 0, y: 0 }, on: null, back: false, against: 0, keys: 0 };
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
  if (Math.hypot(x, z) > 1.2) return Math.atan2(x, z);
  const turn = view.back ? -1 : 1; // at the very end: keep looking the way it pointed
  return Math.atan2(spot.along.x * turn, spot.along.z * turn);
}

// Turns "right and forward" on the keys into a direction in the world.
export function inTheWorld(view: View, g: Ground, star: Star, keys: { x: number; y: number }): { x: number; z: number } {
  if (!keys.x && !keys.y) {
    view.keys = 0;
    return { x: 0, z: 0 };
  }
  const swinging = view.keys !== 0, forward = keys.y > 0 !== swinging;
  const straight = !keys.x && forward && Math.abs(view.look.x) < 0.3;
  const yaw = swinging || straight ? wayForward(view, g, star, 3.2) + view.keys : view.yaw + view.look.x;
  const f = { x: Math.sin(yaw), z: Math.cos(yaw) };
  return { x: f.x * keys.y - f.z * keys.x, z: f.z * keys.y + f.x * keys.x };
}

export function follow(view: View, g: Ground, star: Star, dt: number): void {
  choose(view, g, star);
  const speed = Math.hypot(star.v.x, star.v.z), f = heading(view);

  // Whoever walks towards the view for a while is on the way back: the view swings round behind the star.
  const towards = speed > 3 && (star.v.x * f.x + star.v.z * f.z) / speed < -0.7;
  view.against = towards ? view.against + dt : 0;
  const onWay = view.on !== null && (view.on.along.x !== 0 || view.on.along.z !== 0);
  if (onWay && view.against > TURN_ROUND && !view.keys) {
    view.back = !view.back;
    view.keys = Math.PI;
    view.against = 0;
  }

  const stair = view.on?.stair ? 0.3 : 0; // on the stair a little outwards, past the trunk
  // In a clearing there is no way to follow: the view turns gently with the star, but never right round.
  const aside = Math.atan2(star.v.x * f.z - star.v.z * f.x, Math.max(star.v.x * f.x + star.v.z * f.z, 0));
  const want = onWay ? wayForward(view, g, star, 5) - (view.back ? -stair : stair) : view.yaw + (speed > 0.5 ? aside * 0.4 : 0);
  view.yaw = turnTo(view.yaw, want, eased(speed > 0.5 ? 2.3 : 1, dt));
  if (speed > 0.5) {
    view.look.x *= Math.exp(-0.9 * dt);
    view.look.y *= Math.exp(-0.9 * dt);
  }
  place(view, star, eased(6.5, dt));
}

const eye = vec(), aim = vec(), aimed = vec();

function place(view: View, star: Star, part: number): void {
  const { camera } = view, yaw = view.yaw + view.look.x, pitch = PITCH + view.look.y;
  const f = vec(Math.sin(yaw), 0, Math.cos(yaw)), p = vec(star.p.x, star.p.y, star.p.z);
  eye.copy(p).addScaledVector(f, -DISTANCE * Math.cos(pitch));
  eye.y += 1.15 + DISTANCE * Math.sin(pitch);
  aim.copy(p).addScaledVector(f, 3.4);
  aim.y += 1.65;
  // Never inside the trunk.
  const far = Math.hypot(eye.x, eye.z), least = trunkRadius(eye.y) + 1.3;
  if (far < least) {
    eye.x *= least / far;
    eye.z *= least / far;
  }
  camera.position.lerp(eye, part);
  aimed.lerp(aim, part);
  camera.lookAt(aimed);
}

export function lookAround(view: View, x: number, y: number): void {
  view.look.x -= x * 0.005;
  view.look.y = clamp(view.look.y + y * 0.004, -0.55, 0.95);
}

// Puts the view where it belongs at once, as at the start.
export function settle(view: View, g: Ground, star: Star): void {
  view.on = null;
  view.back = false;
  choose(view, g, star);
  view.yaw = wayForward(view, g, star, 5);
  place(view, star, 1);
}

export function resize(view: View, wide: number, high: number): void {
  const { camera } = view;
  camera.aspect = wide / high;
  camera.fov = 55 * (1 + 0.25 * (1 - smoothstep(camera.aspect, 0.6, 1.2)));
  camera.updateProjectionMatrix();
}
