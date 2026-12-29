// Where the robin flies, and how it shows the way. With two players it lives on the picture and the keys fly it there.
// With one it goes along with the star, and sits on its hat when the star stands still.
import * as THREE from 'three';
import type { Vec } from '../rules/ground.ts';
import type { Box, Robin, Room } from '../rules/robin.ts';
import type { Star } from '../rules/star.ts';
import type { Lamps } from './lamps.ts';
import { createPress } from './press.ts';
import { createRobin, type Pose } from './robin.ts';
import { air } from './shade.ts';
import { clamp, dice, lerp, smoothstep, vec } from './shapes.ts';
import { haze, trail } from './spark.ts';
import { fromPicture, onPicture, whereabouts } from './view.ts';

export type Flight = {
  root: THREE.Group;
  beak: THREE.Vector3; // where it holds what it carries
  near: number; // how much smaller it is drawn than it is, see `Pose`
  asks: boolean; leads: boolean; // whether it shows the key just now, or the way
  pad: boolean; // the star's player holds a controller, so the key shown is one of its buttons
  /** With two players. `deep`: how deep in the picture the thing is that it has been sent to, or null. */
  steered(camera: THREE.PerspectiveCamera, robin: Robin, deep: number | null, star: Star, dt: number): void;
  /** With one player. `child`: whom, or which door, it stays beside instead while the view does. True when it has come to where it shows the way. */
  beside(camera: THREE.PerspectiveCamera, star: Star, hat: THREE.Vector3, child: Vec | null, dt: number): boolean;
  sing(): void;
  /** Shows the way along `path`. `helps` says whether the one key helps where the star is just then: while it does, the robin stays and shows it. */
  lead(path: THREE.Vector3[], helps: () => boolean): void;
  /** Shows the key alone, on the side of the star where `at` is not, and leads nowhere. */
  ask(helps: () => boolean, at: Vec | null): void;
  enough(): void; // that has been done
};

const HERE = 7, IN_FRONT = 3.1, CLEAR = 5.5; // metres from the eye: where it flies with two players, where it is drawn, so that nothing hides it, and how near it comes, or it would hide the star
const REACHES = 0.92, SLANTING = 1.52; // metres from its middle to the tip of a wing, as it is seen near the edge of the picture, and to the side and up taken together
const SHOWS = 5, SONG = 0.42; // seconds it shows the way, and in which its beak opens and shuts
const AHEAD = 6, BACK = 2.8, SEEN = 14, CLOSE = 9; // metres: how far along the way it flies, or towards the eye, how far its sparks run, and from how near it flies to the thing itself
const BESIDE = 0.45; // half heights of the picture between it and the star while it shows something
const PATIENCE = 0.9, LOST = 14; // seconds the star stands still before it sits down, and metres after which it no longer flies back but is there
const turned = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;
const eased = (speed: number, dt: number) => 1 - Math.exp(-speed * dt);

/** How much larger than usual it is on the picture: at a door the view narrows. */
export const largeAt = ({ fov }: THREE.PerspectiveCamera): number => Math.max(1, Math.tan((55 * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360));

/** How far out on the picture it may be flown, so that all of it is seen, and not behind the button in the `corner`. */
export function roomFor({ aspect, fov }: THREE.PerspectiveCamera, corner: Box): Room {
  const metre = 1 / (HERE * Math.tan((fov * Math.PI) / 360));
  return { aspect, across: Math.min(0.85, 1 - (REACHES * metre) / aspect), low: -0.6, high: Math.min(0.8, 1 - REACHES * metre), corner: corner.left + corner.low - SLANTING * metre };
}

export function createFlight(lamps: Lamps): Flight {
  const root = new THREE.Group(), bird = createRobin(), sparks = trail(), press = createPress(), glow = haze('#ff9a5c'), { roll, pick } = dice(24);
  const p = vec(), v = vec(), wish = vec(), lamp = vec(), over = vec(), way = vec();
  const pose: Pose = { p, eye: air.uEye.value, near: 1, turn: 0, dive: 0, look: 0, wing: 0, fold: 0, sing: 0, lamp };
  let before: { x: number; y: number } | null = null; // where it was on the picture
  let beat = 0, song = 9, side = -1, depth = HERE, far = HERE; // side: 1 when it flies to the right on the picture. far: how deep in the picture it is, on its way to `depth`
  let path: THREE.Vector3[] = [], shown = SHOWS, arrived = true, helps = () => false, about: Vec | null = null; // about: what the key is for, when it is shown alone
  let still = 0, sits = false, rest = 0, wants = 0, hop = 9, beside = 1; // beside: on which side of the star it shows something, 1 for the right
  root.add(bird.root, sparks.points, press.mesh, glow.mesh);

  const flight: Flight = {
    root,
    beak: bird.beak,
    near: 1,
    asks: false,
    leads: false,
    pad: false,

    steered(camera, robin, deep, star, dt) {
      if (deep !== null) depth = deep;
      far = lerp(far, lerp(HERE, depth, smoothstep(robin.out, 0, 1)), eased(12, dt)); // eased, because a second errand can begin where the first one ended
      const goes = (robin.x - (before?.x ?? robin.x)) / dt, climbs = (robin.y - (before?.y ?? robin.y)) / dt;
      before = { x: robin.x, y: robin.y };
      const f = camera.getWorldDirection(way), ahead = Math.atan2(f.x, f.z);
      if (Math.abs(goes) > 0.12) side = Math.sign(goes);
      // Seen from the side and a little from the front, so that its red breast shows. On its way to something it turns away.
      const out = robin.errand ? 0.95 : 2;
      pose.turn = turned(pose.turn, ahead - side * out, eased(9, dt));
      pose.dive = lerp(pose.dive, clamp(-climbs * 0.4, -0.6, 0.5), eased(8, dt));
      pose.look = lerp(pose.look, 0, eased(5, dt));
      flap(Math.hypot(goes, climbs), climbs, dt);
      p.copy(fromPicture(camera, robin.x, robin.y, far));
      p.y += 0.03 * Math.sin(beat - 0.8);
      show(camera, star, far, dt);
    },

    beside(camera, star, hat, child, dt) {
      const speed = Math.hypot(star.v.x, star.v.z), leads = shown < SHOWS && path.length > 0;
      still = speed > 0.4 || star.air ? 0 : still + dt;
      const f = camera.getWorldDirection(way).setY(0).normalize(), ahead = Math.atan2(f.x, f.z);
      const right = flight.asks && about && (about.z - star.p.z) * f.x > (about.x - star.p.x) * f.z ? -1.25 : 1.25; // metres to the right of the star, or it would hide what the key is for
      const goal = over.set(star.p.x - f.z * right + f.x * 0.4, star.p.y + 1.95, star.p.z + f.x * right + f.z * 0.4), sit = still > PATIENCE && !leads && !child && !flight.asks;
      if (child) goal.set(child.x - f.z * 1.6, child.y + 1.5, child.z + f.x * 1.6);
      else if (leads) goal.copy(spot(star, f));
      else if (sit) goal.copy(hat).setY(hat.y + bird.feet);
      if (!sit) keepInView(camera, goal);
      if (leads) keepBeside(camera, star, goal);
      goal.y += sit ? 0 : 0.12 * Math.sin(air.uTime.value * 1.9);

      const off = goal.distanceTo(p);
      if (off > LOST) p.copy(goal);
      if (sits || (sit && off < 0.1)) {
        sits = sit;
        if (sits) sitting(goal, ahead, dt);
        else v.set(0, 2.4, 0); // up and away
      }
      if (!sits) {
        const own = Math.min(off * 4.2, 11, off / dt) / (off || 1); // as fast as the star, and faster the further it is behind, but never past it when a picture takes long
        v.lerp(wish.copy(goal).sub(p).multiplyScalar(own).add(child || leads || sit ? vec() : vec(star.v.x, 0, star.v.z)), eased(7, dt));
        p.addScaledVector(v, dt);
        if (!sit) keepInView(camera, p); // the star walks on while it shows the way, and may leave it behind
        const pace = Math.hypot(v.x, v.z), towards = leads && pace < 1.5 ? lookOut(star) : pace > 0.8 ? Math.atan2(v.x, v.z) : ahead - 0.9;
        pose.turn = turned(pose.turn, towards, eased(7, dt));
        pose.dive = lerp(pose.dive, clamp(-v.y * 0.09, -0.5, 0.45) + 0.12 * smoothstep(pace, 1, 7), eased(8, dt));
        pose.look = lerp(pose.look, 0, eased(5, dt));
        flap(v.length() * 0.2, v.y * 0.3, dt);
      }
      const comes = leads && !arrived && off < 0.8;
      if (comes) {
        arrived = true;
        flight.sing();
      }
      show(camera, star, onPicture(camera, p).deep, dt);
      return comes;
    },

    sing: () => { song = 0; },
    lead(along, key) {
      [path, helps, about, shown, arrived] = [along, key, null, 0, false];
      sparks.along([p.clone(), ...cut(along, 1.5, SEEN)], lengthOf(along) <= SEEN);
    },
    ask(key, at) { [path, helps, about, shown, arrived] = [[], key, at, 0, true]; },
    enough: () => { shown = SHOWS; },
  };
  return flight;

  // Wings beat fast to climb and to hurry. Coming down it glides.
  function flap(hurry: number, climbs: number, dt: number): void {
    const glides = smoothstep(-climbs, 0.35, 1);
    beat += dt * lerp(17 + 9 * Math.min(hurry, 1), 7, glides);
    pose.wing = lerp(pose.wing, lerp(Math.sin(beat) * 0.85 + 0.12, 0.3, glides), eased(30, dt));
    pose.fold = lerp(pose.fold, 0, eased(14, dt));
    hop = 9;
  }

  // On the hat it looks about, and now and then it hops round to look the other way.
  function sitting(at: THREE.Vector3, ahead: number, dt: number): void {
    rest -= dt;
    if (rest < 0) {
      rest = roll(1, 3);
      const turn = ahead + pick([-1.2, -1.8, 1.2, 1.8, 2.6]);
      if (roll() < 0.4) [wants, hop] = [turn, 0];
      else wants += roll(-0.3, 0.3);
    }
    hop += dt;
    p.copy(at).setY(at.y + 0.14 * Math.sin(Math.min(hop / 0.22, 1) * Math.PI));
    pose.turn = turned(pose.turn, wants, eased(hop < 0.3 ? 16 : 4, dt));
    pose.look = lerp(pose.look, 0.75 * Math.sin(air.uTime.value * 0.9 + Math.sin(air.uTime.value * 0.7) * 2), eased(9, dt));
    pose.dive = lerp(pose.dive, 0, eased(9, dt));
    pose.wing = lerp(pose.wing, 0, eased(12, dt));
    pose.fold = lerp(pose.fold, 1, eased(12, dt));
  }

  // Where it waits to be followed: a little way along the path from where the star is now, or at the end if that is near.
  function spot(star: Star, f: THREE.Vector3): THREE.Vector3 {
    const off = path.map((q) => Math.hypot(q.x - star.p.x, q.y - star.p.y, q.z - star.p.z)), rest = path.slice(off.indexOf(Math.min(...off)));
    if (lengthOf(rest) <= CLOSE) return path.at(-1)!;
    const there = cut(rest, AHEAD, AHEAD + 1)[0]!, back = (there.x - star.p.x) * f.x + (there.z - star.p.z) * f.z < -1; // towards the eye only a little, or it would be past it
    const at = back ? cut(rest, BACK, BACK + 1)[0]! : there;
    return vec(at.x - f.z * 0.9, back ? star.p.y + 0.5 : Math.max(at.y, star.p.y) + 1.3, at.z + f.x * 0.9); // not right behind the star, as it is seen, and low where the way comes towards the eye, or it would hide what is beside the star
  }

  // It calls the star, then looks where they should go, and round again. Once it is there it only calls.
  function lookOut(star: Star): number {
    const to = path.at(-1)!;
    return shown % 2.6 < 1.5 || to.distanceTo(p) < 1 ? Math.atan2(star.p.x - p.x, star.p.z - p.z) : Math.atan2(to.x - p.x, to.z - p.z);
  }

  function keepInView(camera: THREE.PerspectiveCamera, at: THREE.Vector3): void {
    const { x, y, deep } = whereabouts(camera, at), far = Math.max(deep, CLEAR);
    if (deep < CLEAR || Math.abs(x) > 0.8 || y > 0.75 || y < -0.6) at.copy(fromPicture(camera, clamp(x, -0.8, 0.8), clamp(y, -0.6, 0.75), far));
  }

  // What it shows may lie between the eye and the star. It must not hide the star, so there it goes to the side of it.
  function keepBeside(camera: THREE.PerspectiveCamera, star: Star, at: THREE.Vector3): void {
    const bird = onPicture(camera, at), body = onPicture(camera, vec(star.p.x, star.p.y + 1, star.p.z)), off = bird.x - body.x, room = BESIDE / camera.aspect;
    if (Math.abs(off) > 0.05) beside = Math.sign(off);
    if (Math.abs(off) < room && Math.abs(bird.y - body.y) < 0.4) at.copy(fromPicture(camera, clamp(body.x + beside * room, -0.7, 0.7), bird.y, bird.deep));
  }

  function show(camera: THREE.PerspectiveCamera, star: Star, deep: number, dt: number): void {
    const near = deep > IN_FRONT ? IN_FRONT / deep : 1;
    song += dt;
    flight.asks = shown < SHOWS && helps();
    flight.leads = shown < SHOWS && path.length > 0;
    shown = flight.asks ? Math.min(shown + dt, SHOWS / 2) : shown + dt;
    pose.sing = song < SONG ? Math.abs(Math.sin((song / SONG) * Math.PI * 3)) : 0;
    pose.near = flight.near = near;
    pose.eye.copy(camera.position);
    lamps.now(p, lamp);
    bird.show(pose);
    glow.mesh.position.copy(bird.root.position);
    glow.mesh.scale.setScalar(2.3 * near);
    glow.power.value = 0.16 + 0.3 * pose.sing;
    sparks.show(dt);
    press.show(over.set(star.p.x, star.p.y + 2.15, star.p.z), camera.position, flight.asks, flight.pad, air.uTime.value, dt);
  }
}

const lengthOf = (points: THREE.Vector3[]) => points.reduce((sum, p, i) => sum + (i ? p.distanceTo(points[i - 1]!) : 0), 0);

// The part of a line between two distances from its beginning.
function cut(points: THREE.Vector3[], from: number, to: number): THREE.Vector3[] {
  let run = 0;
  const kept = points.filter((p, i) => {
    if (i) run += p.distanceTo(points[i - 1]!);
    return run >= from && run <= to;
  });
  return kept.length ? kept : points.slice(-1);
}

/** The path a little above the snow, up to where the robin would land. */
export const lifted = (path: Vec[], end: Vec): THREE.Vector3[] => [...path.slice(0, -1).map((q) => vec(q.x, q.y + 0.75, q.z)), vec(end.x, end.y, end.z)];
