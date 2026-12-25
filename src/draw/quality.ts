// Keeps the picture smooth: when the computer cannot keep up, it draws a little less, and more again when it can.
// It begins less than sharp, because a picture that jerks is noticed more. Sharpness is also what goes first: from 0.7 to 0.5
// it saves a sixth of the time or more, while half of the needles saves a twentieth.
import { detail } from './needles.ts';

// Most screens show a frame every 16.7 milliseconds or sooner, and some every 20. The rest are how many times as long frames take
// on average: on most screens 55, 57 and 55.5 a second. Slow has to come well before the 45 that must hold. Coming back from
// less than it began with is easier, or a few late frames would keep the picture poor for ever.
const FAST_SCREEN = 16.7, SLOW_SCREEN = 20, SLOW = 1.1, EASY = 1.045, EASY_BACK = 1.08;
const VERY_SLOW = 24; // milliseconds
const BEGIN = 0.7;
const LEAST = { scale: 0.5, share: 0.5 };
const SETTLING = 1.5, EVERY = 0.5; // seconds: before the first measurement, and between two
const PATIENCE = 3, LONGEST = 60; // seconds of ease before drawing more

/** `most`: no sharper than this, however easy it is just now. */
export type Quality = { scale: number; watch(seconds: number, most?: number): void };

export function createQuality(changed: () => void): Quality {
  let frames: number[] = [], sum = 0, settled = 0, calm = 0, patience = PATIENCE, trying = false;
  const quality: Quality = {
    scale: BEGIN, // of the full size of the window, in each direction
    watch(seconds, most = 1) {
      seconds = Math.min(seconds, 0.05); // one late frame is something else holding the page up; many of them still count
      if (settled < SETTLING) {
        settled += seconds;
        return;
      }
      sum += seconds;
      frames.push(seconds * 1000);
      if (sum < EVERY) return;
      // Most frames of a computer that nearly keeps up are on time, so the one in the middle tells what the screen can show.
      // Longer than on a slow screen, it only says that the computer is slow.
      const middle = frames.sort((a, b) => a - b)[frames.length >> 1]!, screen = middle > SLOW_SCREEN + 0.4 ? FAST_SCREEN : Math.max(middle, FAST_SCREEN);
      const time = (sum / frames.length) * 1000;
      calm = time < screen * (quality.scale < BEGIN || detail.share < 1 ? EASY_BACK : EASY) ? calm + sum : 0;
      frames = [];
      sum = 0;
      if (time > screen * SLOW) less(time > VERY_SLOW);
      else if (calm >= patience) more(most);
    },
  };
  const less = (much: boolean) => {
    // When it was drawing more that was too much, the next try waits longer. The picture must not keep changing.
    if (trying) patience = Math.min(patience * 2, LONGEST);
    trying = false;
    if (quality.scale > LEAST.scale) quality.scale = Math.max(LEAST.scale, quality.scale * (much ? 0.86 : 0.93));
    else if (detail.share > LEAST.share) detail.share = Math.max(LEAST.share, detail.share - 0.1);
    else return;
    changed();
  };
  const more = (most: number) => {
    calm = 0;
    if (detail.share < 1) detail.share = Math.min(1, detail.share + 0.1);
    else if (quality.scale < most) quality.scale = Math.min(most, quality.scale * 1.06);
    else return;
    trying = true;
    changed();
  };
  return quality;
}
