// What a neighbourhood is made of. A new one is a new file with one of these in it.
import type { Ground, Vec } from '../rules/ground.ts';
import type { Ride } from '../rules/ride.ts';
import type { Resident, Thing, Wish } from '../rules/wishes.ts';

export type High = { at: Vec; r: number; string?: number }; // r: half as tall as it is. string: the string of bulbs it is on, none for a large bauble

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
  residents: Resident[];
  // Where the child runs when it has its buttons back, and between which points the light then runs on from
  // there through the rest of the neighbourhood.
  oven: { at: Vec; from: number; to: number };
};
