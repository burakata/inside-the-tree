// The view while the big wish comes true: it looks after the child as it runs off, is with it when it comes to the bakery, then goes back and
// up to show the lights.
import * as THREE from 'three';
import type { Errand } from '../rules/errand.ts';
import { calm } from './calm.ts';
import { smoothstep, vec } from './shapes.ts';

export type Moment = {
  lasts: number; // seconds from the wish until the view is back with the star
  /** Moves the camera on from where it was. Gives how far it has left the star, from 0 to 1. */
  show(camera: THREE.PerspectiveCamera, child: THREE.Vector3, since: number): number;
};
export const BLINK = 0.4; // seconds in which the picture gets dark before it is somewhere else, and light again after

/** Whether the view is with the child at the bakery. It comes and goes while the picture is dark. `away`: what `show` gives, or 0 when it is over. */
export const atBakery = ({ cut, arrives }: Errand, since: number, away: number): boolean => away > 0 && since >= (cut ?? arrives);

const LEAVES = 1.5, SHOWS = 6;
const LOOKS = 0.4, LETS_GO = 1; // how far the view turns after the child at most, and how far round the child is when it lets it go: a child that runs past below the eye leaves the picture, or the view would whip round

/** `starts`: when the child begins to run. `cut`: when it is suddenly further on, if it is. `arrives`: when it is at the bakery. */
export function createMoment(starts: number, cut: number | null, arrives: number): Moment {
  const from = vec(), before = new THREE.Quaternion(), after = new THREE.Quaternion(), eye = vec(), aim = vec(), lasts = arrives + SHOWS;
  let begun = -1;
  return {
    lasts,
    show(camera, child, since) {
      if (since < begun || begun < 0) {
        from.copy(camera.position);
        after.copy(before.copy(camera.quaternion));
      }
      begun = since;
      const part = smoothstep(since, starts, starts + LEAVES);
      if (cut !== null && since < cut) {
        if (calm.matches) return part; // it runs out of the picture, or the view would have to turn round quickly
        // From where it was, a little higher, so that the star does not stand before it.
        camera.position.copy(from).y += 0.9 * part;
        camera.lookAt(aim.copy(child).setY(child.y + 0.6));
        if (before.angleTo(camera.quaternion) < LETS_GO) after.copy(camera.quaternion);
        const round = before.angleTo(after);
        camera.quaternion.slerpQuaternions(before, after, part * (LOOKS * Math.tanh(round / LOOKS)) / (round || 1));
        return part;
      }
      // Outside the ledge, level with the child. Then away from the trunk and up, but below the boughs over the square.
      const back = smoothstep(since, arrives + 0.7, lasts), up = 1 - (1 - back) ** 2, turn = Math.atan2(child.z, child.x) + 0.12 - 0.16 * back;
      const far = 20 + 5.5 * back;
      eye.set(Math.cos(turn) * far, child.y + 3.2 + 2.6 * up, Math.sin(turn) * far);
      aim.copy(child).add(vec(0, 1 + 2.5 * back, 0));
      camera.position.lerpVectors(from, eye, part);
      camera.lookAt(aim);
      camera.quaternion.slerpQuaternions(before, camera.quaternion.clone(), part);
      return part;
    },
  };
}
