// What a neighbourhood is made of. A new one is a new file with one of these in it.
import type { Ground, Vec } from '../rules/ground.ts';

export type Place = {
  id: string;
  ground: Ground;
  start: Vec;
  mainLength: number;
  posts: number[]; // where the string of bulbs is held up, measured along the main way
  bulbs: number[]; // where a bulb hangs, measured the same way
};
