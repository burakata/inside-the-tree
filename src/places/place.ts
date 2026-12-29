// What a neighbourhood is made of. A new one is a new file with one of these in it.
import type { Ground, Vec } from '../rules/ground.ts';
import type { Ride } from '../rules/ride.ts';
import type { Branch as Reaching } from '../rules/touch.ts';
import type { Resident, Thing, Wish } from '../rules/wishes.ts';

export type High = { at: Vec; r: number; string?: number }; // r: half as tall as it is. string: the string of bulbs it is on, none for a large bauble

export type Roof = { id: string; at: Vec; back: Vec }; // one with a blocked chimney. id: also that of its pad. at: the middle of the snow cushion on it. back: the foot of the part of the house behind it, with the window and the chimney

export type Door = { n: number; at: Vec; faces: number; high?: true }; // n: the number on it. at: the middle of its foot. faces: which way it looks, as the star's `face`: towards (sin, cos). high: it hangs above everything, for a bounce or the robin

export type Branch = Reaching & { bauble?: { long: number; r: number } }; // a fir branch that leans in over a way from its rim, to be touched. Some carry snow, some a bauble at their tip: how far down it hangs, and how big it is

export type Place = {
  id: string;
  ground: Ground;
  start: Vec;
  mainLength: number;
  gate: { main: number; tower: number }; // where its gate stands along the main way, and how far to each side its towers
  cookies: Vec[]; // iced cookies as tall as the star that stand beside the way
  houses: { at: Vec; size: number; tall: number }[]; // those that stand free, round the clearing in front of the bakery
  sights: Vec[]; // what the view turns towards while the star passes
  posts: number[]; // where the string of bulbs is held up, measured along the main way
  bulbs: number[]; // where a bulb hangs, measured the same way
  high: High[]; // what hangs high beside and over the ways. With two players the robin lights it by touching it, and none of it is needed
  ride: Ride; // from the end of its main way back down to the beginning
  things: Thing[];
  wishes: Wish[];
  roofs: Roof[];
  residents: Resident[];
  branches: Branch[]; // nothing needs them, and nothing leads to them
  doors: Door[]; // little numbered doors, never needed
  // Where the child runs when it has its buttons back, and between which points the light then runs on from
  // there through the rest of the neighbourhood. aside: the stretch of the main way whose string of bulbs would hang before
  // the faces there while the view is with them. It is not to be seen then.
  oven: { at: Vec; from: number; to: number; aside: [number, number] };
};
