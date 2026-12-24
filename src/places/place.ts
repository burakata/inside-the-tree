// What a neighbourhood is made of. A new one is a new file with one of these in it.
import type { Ground, Solid, Vec } from '../rules/ground.ts';

export type Place = {
  id: string;
  ground: Ground;
  start: Vec;
  mainLength: number;
  gate: { main: number; open: number }; // where its gate stands along the main way, and half as wide as it opens
  cookies: Vec[]; // iced cookies as tall as the star that stand beside the way
  houses: { at: Vec; size: number; tall: number }[]; // those that stand free, round the clearing in front of the bakery
  sights: Vec[]; // what the view turns towards while the star passes
  posts: number[]; // where the string of bulbs is held up, measured along the main way
  bulbs: number[]; // where a bulb hangs, measured the same way
};
