// The keyboard. Keys are known by where they are (`event.code`), never by the letter on them.
const NO_SCROLLING = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function listen(target: Window): {
  held: Set<string>;
  pressed(code: string): boolean; // true once for each press
  direction(): { x: number; y: number }; // x right, y forward, length at most 1
  letGo(): void; // as if every key had been let go
} {
  const held = new Set<string>(), fresh = new Set<string>();
  const letGo = () => {
    held.clear();
    fresh.clear();
  };
  target.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLButtonElement && (event.code === 'Enter' || event.code === 'Space')) {
      if (event.repeat) event.preventDefault(); // they press the button, but only once while they are held
      return;
    }
    if (NO_SCROLLING.has(event.code)) event.preventDefault();
    held.add(event.code);
    if (!event.repeat) fresh.add(event.code);
  });
  target.addEventListener('keyup', (event) => held.delete(event.code));
  target.addEventListener('blur', letGo);
  target.document.addEventListener('visibilitychange', () => {
    if (target.document.hidden) letGo();
  });

  const axis = (more: string, moreToo: string, less: string, lessToo: string) =>
    Number(held.has(more) || held.has(moreToo)) - Number(held.has(less) || held.has(lessToo));
  return {
    held,
    letGo,
    pressed: (code) => fresh.delete(code),
    direction() {
      const x = axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft');
      const y = axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown');
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length };
    },
  };
}
