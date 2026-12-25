// Keeps the picture smooth: when the computer cannot keep up, it draws a little less, and more again when it can.
// It begins less than sharp, because a picture that jerks is noticed more. Sharpness is also what goes first: from 0.7 to 0.5
// it saves a sixth of the time or more, while half of the needles saves a twentieth.
import { detail } from './needles.ts';

// Milliseconds a frame takes; most screens show one every 16.7. SLOW is 54 frames a second, well before the 45 that must hold.
const SLOW = 18.5, VERY_SLOW = 24, EASY = 17.4;
const BEGIN = 0.7;
const LEAST = { scale: 0.5, share: 0.5 };
const SETTLING = 1.5, EVERY = 0.5; // seconds: before the first measurement, and between two
const PATIENCE = 3, LONGEST = 60; // seconds of ease before drawing more

export type Quality = { scale: number; watch(seconds: number): void };

export function createQuality(changed: () => void): Quality {
  let sum = 0, count = 0, settled = 0, calm = 0, patience = PATIENCE, trying = false;
  const quality: Quality = {
    scale: BEGIN, // of the full size of the window, in each direction
    watch(seconds) {
      seconds = Math.min(seconds, 0.05); // one late frame is something else holding the page up; many of them still count
      if (settled < SETTLING) {
        settled += seconds;
        return;
      }
      sum += seconds;
      count++;
      if (sum < EVERY) return;
      const time = (sum / count) * 1000;
      calm = time < EASY ? calm + sum : 0;
      sum = count = 0;
      if (time > SLOW) less(time > VERY_SLOW);
      else if (calm >= patience) more();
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
  const more = () => {
    calm = 0;
    if (quality.scale < BEGIN) quality.scale = Math.min(BEGIN, quality.scale * 1.06);
    else if (detail.share < 1) detail.share = Math.min(1, detail.share + 0.1);
    else if (quality.scale < 1) quality.scale = Math.min(1, quality.scale * 1.06);
    else return;
    trying = true;
    changed();
  };
  return quality;
}
