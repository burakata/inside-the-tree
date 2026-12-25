// Keeps the screen on while a controller is in use. Windows may not count one as somebody being there, and would switch the screen off.
const PATIENCE = 300, AGAIN = 30; // seconds without a touch after which it may go dark, and from one question to the browser to the next

/** To be called in every frame. used: a controller is used just now. */
export function createAwake(): (used: boolean, dt: number) => void {
  let quiet = PATIENCE, wait = 0, lock: WakeLockSentinel | null = null;
  return (used, dt) => {
    quiet = used ? 0 : quiet + dt;
    wait -= dt;
    if (quiet >= PATIENCE) {
      void lock?.release();
      lock = null;
    } else if ((!lock || lock.released) && wait <= 0) { // the browser takes it back whenever the page is hidden
      wait = AGAIN;
      navigator.wakeLock?.request('screen').then((given) => { lock = given; }, () => {}); // refused: the screen does what it always does
    }
  };
}
