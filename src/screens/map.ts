// The map (R35): a small button in the corner, and a card with the picture that opens large.
import type { Place } from '../places/place.ts';
import type { Box } from '../rules/robin.ts';
import { mapPicture, type Shown } from './map-picture.ts';
import { biscuit } from './small-pictures.ts';

export type MapCard = { open(): boolean; turn(shown: Shown): void; corner(): Box }; // turn: opens it, or closes it again. corner: where its button is on the picture

const RIM = 34; // how wide the biscuit is round the picture, as in page.html
const icon = (lines: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${lines}"/></svg>`;
const FOLDED = icon('M9 5 3.5 7.5V19L9 16.5 15 19 20.5 16.5V5L15 7.5ZM9 5V16.5M15 7.5V19'), CROSS = icon('M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5');

/** `name`: what a screen reader calls it. `pressed`: the button has been pressed. */
export function createMap(place: Place, name: string, pressed: () => void): MapCard {
  const button = document.createElement('button'), veil = document.createElement('div'), card = document.createElement('div'), picture = document.createElement('div');
  button.type = 'button';
  button.className = 'round';
  button.setAttribute('aria-label', name); // no title: it would put a word on the screen
  veil.className = 'veil';
  card.className = 'card';
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', name);
  picture.className = 'picture';
  veil.append(card);
  document.body.append(veil, button);
  let shown: Shown | null = null;

  const draw = () => {
    if (!shown) return;
    card.innerHTML = biscuit(card.clientWidth, card.clientHeight, RIM);
    card.append(picture);
    picture.innerHTML = mapPicture(place, picture.clientWidth, picture.clientHeight, shown);
  };
  const show = (what: Shown | null) => {
    shown = what;
    veil.hidden = !what;
    button.innerHTML = what ? CROSS : FOLDED;
    button.setAttribute('aria-expanded', String(!!what));
    if (what) draw();
    else {
      card.replaceChildren();
      document.querySelector('canvas')!.focus(); // or Space would open it again instead of making the star jump
    }
  };
  button.addEventListener('click', pressed);
  window.addEventListener('resize', draw);
  show(null);

  return {
    open: () => shown !== null,
    turn: (what) => show(shown ? null : what),
    corner() {
      const { left, bottom } = button.getBoundingClientRect(), { innerWidth: wide, innerHeight: high } = window;
      return { left: (2 * left - wide) / high, right: wide / high, low: 1 - (2 * bottom) / high, high: 1 };
    },
  };
}
