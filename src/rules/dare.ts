// What the mouse goes through before its first ride, over and over: it wants to go down, takes fright, hides, peeps out and asks.
// Whoever comes sees all of it once before they are taken along, or they would never know what they are there for.

export type Dare = {
  t: number; // seconds since somebody came near. Until then it only wants to
  near: boolean; // somebody is there to see it
  heard: boolean; // they have seen it ask
};

export const TIPS = 1.9, HIDES = 2.4, PEEPS = 3.5, ASKS = 4.1; // when each part begins. It starts with wanting to
export const HEARD = ASKS + 1; // and when they have seen that it asks
const LASTS = 11;
export const NEAR = 6.5; // metres from which all of it can be made out
const GONE = 12; // metres to go away before it begins again
const LONGEST = 0.05; // seconds in one step, as for the star, so that both take equally long on a slow computer

export const newDare = (): Dare => ({ t: 0, near: false, heard: false });

/** One step, with how far away the star is. True when it squeaks. */
export function stepDare(dare: Dare, away: number, dt: number): boolean {
  if (away < NEAR) dare.near = true;
  if (away > GONE) dare.near = false;
  const before = dare.t;
  dare.t = dare.near ? (before + Math.min(dt, LONGEST)) % LASTS : 0;
  if (dare.t >= HEARD) dare.heard = true;
  return before < HIDES && dare.t >= HIDES;
}
