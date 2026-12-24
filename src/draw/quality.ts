// Keeps the picture smooth: when the computer cannot keep up, it draws a little less, and more again when it can.
import { detail } from './needles.ts';

const SLOW = 20.5, VERY_SLOW = 28, EASY = 18.3; // milliseconds a frame takes; most screens show one every 16.7
const LEAST = { scale: 0.5, share: 0.5 };
const SETTLING = 1.5, PATIENCE = 4; // seconds: before the first measurement, and of ease before drawing more

export type Quality = { scale: number; watch(seconds: number): void };

export function createQuality(changed: () => void): Quality {
  let sum = 0, count = 0, settled = 0, calm = 0, patience = PATIENCE;
  const quality: Quality = {
    scale: 0.75, // of the full size of the window, in each direction
    watch(seconds) {
      if (seconds > 0.25) return; // the page was hidden or something else held it up
      if (settled < SETTLING) {
        settled += seconds;
        return;
      }
      sum += seconds;
      count++;
      if (sum < 1) return;
      const time = (sum / count) * 1000;
      sum = count = 0;
      if (time > SLOW) less(time > VERY_SLOW);
      else if (time < EASY && ++calm >= patience) more();
    },
  };
  const less = (much: boolean) => {
    // Drawing more was too much, so the next try waits longer. The picture must not keep changing.
    patience = Math.min(patience * 2, 60);
    calm = 0;
    if (quality.scale > 0.62) quality.scale = Math.max(0.62, quality.scale * (much ? 0.86 : 0.93));
    else if (detail.share > LEAST.share) detail.share = Math.max(LEAST.share, detail.share - (much ? 0.2 : 0.1));
    else if (quality.scale > LEAST.scale) quality.scale = Math.max(LEAST.scale, quality.scale * 0.93);
    else return;
    changed();
  };
  const more = () => {
    calm = 0;
    if (detail.share < 1) detail.share = Math.min(1, detail.share + 0.1);
    else if (quality.scale < 1) quality.scale = Math.min(1, quality.scale * 1.06);
    else return;
    changed();
  };
  return quality;
}
