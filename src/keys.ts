// The keyboard. Keys are known by where they are (`event.code`), never by the letter on them.
type Hand = { right: string; left: string; up: string; down: string };
export const LETTERS: Hand = { right: 'KeyD', left: 'KeyA', up: 'KeyW', down: 'KeyS' }, ARROWS: Hand = { right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown' };
const placed = ({ code }: KeyboardEvent) => (code === 'NumpadEnter' ? 'Enter' : code); // the one beside the numbers is just as good
const NO_SCROLLING = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export type Keys = {
  held: Set<string>;
  pressed(code: string): boolean; // true once for each press
  direction(hands?: Hand[]): { x: number; y: number }; // x right, y forward or up, length at most 1. With one player both hands' keys do the same
  letGo(): void; // as if every key had been let go
};

export function listen(target: Window): Keys {
  const held = new Set<string>(), fresh = new Set<string>();
  const letGo = () => {
    held.clear();
    fresh.clear();
  };
  target.addEventListener('keydown', (event) => {
    const code = placed(event);
    if (event.target instanceof HTMLButtonElement && (code === 'Enter' || code === 'Space')) {
      if (event.repeat) event.preventDefault(); // they press the button, but only once while they are held
      return;
    }
    if (NO_SCROLLING.has(code)) event.preventDefault();
    held.add(code);
    if (!event.repeat) fresh.add(code);
  });
  target.addEventListener('keyup', (event) => held.delete(placed(event)));
  target.addEventListener('blur', letGo);
  target.document.addEventListener('visibilitychange', () => {
    if (target.document.hidden) letGo();
  });

  const any = (hands: Hand[], side: keyof Hand) => Number(hands.some((hand) => held.has(hand[side])));
  return {
    held,
    letGo,
    pressed: (code) => fresh.delete(code),
    direction(hands = [LETTERS, ARROWS]) {
      const x = any(hands, 'right') - any(hands, 'left');
      const y = any(hands, 'up') - any(hands, 'down');
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length };
    },
  };
}
