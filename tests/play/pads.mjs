// Made-up controllers in place of those the browser would show. Buttons are numbers, as in the browser's standard layout.
export const LOW = 0, RIGHT = 1, LEFT = 2, TOP = 3, MENU = 9;

/** Runs in the page before the game does. Also counts the keys that are pressed. */
export function plugIn() {
  const pads = window.PADS = [null, null, null, null];
  const shown = ({ axes, buttons, ...pad }) => ({ ...pad, axes: [...axes], buttons: buttons.map((pressed) => ({ pressed, touched: pressed, value: Number(pressed) })) });
  navigator.getGamepads = () => pads.map((pad) => pad && shown(pad));
  window.KEYS = 0;
  window.addEventListener('keydown', () => { window.KEYS++; }, true);
  window.FRAMES = (n) => new Promise((then) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : then()); next(); });
}

/** One of them. It is there from the first time something is done with it. */
export function controller(page, index, id = 'made up') {
  const act = (what, ...all) => page.evaluate(async ([index, id, what, all]) => {
    const { PADS, FRAMES, GAME } = window, pad = what === 'away' ? null : PADS[index] ??= { index, id, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array(17).fill(false) };
    const tilt = (x, y, first = 0) => { [pad.axes[first], pad.axes[first + 1]] = [x, -y]; };
    // Tilts the stick anew with every picture, until `off` says that it is near enough.
    const steer = async (off, close, most) => {
      for (let i = 0; i < most; i++) {
        const { x, y, far } = off();
        if (far < close) { tilt(0, 0); return true; }
        const long = Math.max(1, Math.hypot(x, y));
        tilt(x / long, y / long);
        await FRAMES(1);
      }
      tilt(0, 0);
      return false;
    };
    const does = {
      away: () => { PADS[index] = null; },
      stick: (x, y) => tilt(x, y),
      look: (x, y) => tilt(x, y, 2),
      down: (button) => { pad.buttons[button] = true; },
      up: (button) => { pad.buttons[button] = false; },
      async press(...which) { // all of them at once
        for (const button of which) pad.buttons[button] = true;
        await FRAMES(2); // the first may come before the game has looked
        for (const button of which) pad.buttons[button] = false;
        await FRAMES(1);
      },
      // As somebody who sees where they are going.
      walk: (to, close = 1, most = 2000) => steer(() => {
        const { star: { p }, view } = GAME, off = Math.atan2(to.x - p.x, to.z - p.z) - view.yaw - view.look.x;
        return { x: -Math.sin(off), y: Math.cos(off), far: Math.hypot(to.x - p.x, to.z - p.z) };
      }, close, most),
      fly: (to, close = 0.15, most = 2000) => steer(() => {
        const { robin, view } = GAME, p = view.camera.position.clone().set(to.x, to.y, to.z).project(view.camera), x = p.x - robin.x, y = p.y - robin.y;
        return { x: x * 6, y: y * 6, far: view.on ? Math.hypot(x, y) : 9 };
      }, close, most),
    };
    return does[what](...all);
  }, [index, id, what, all]);
  return Object.fromEntries(['away', 'stick', 'look', 'down', 'up', 'press', 'walk', 'fly'].map((what) => [what, (...all) => act(what, ...all)]));
}
