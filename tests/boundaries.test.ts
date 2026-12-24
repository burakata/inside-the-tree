// The walls between the parts of the game (docs/engineering.md §4 and §8). Breaking them does not break the build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';

type Source = { path: string; text: string }; // path from the project folder, with forward slashes

// Comments are dropped first, so that speaking of an import is not one. Strings are matched too, so
// that a "//" inside one is not taken for a comment.
const COMMENT_OR_STRING = /(\/\*[\s\S]*?\*\/|\/\/.*)|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
// The name after "from", "import" and "import(": every way one file can ask for another.
const IMPORTED = /\b(?:from|import)\s*\(?\s*(['"`])([^'"`\n]+)\1/g;

function brokenRules(files: Source[]): string[] {
  const broken: string[] = [];
  for (const { path, text } of files) {
    const code = text.replace(COMMENT_OR_STRING, (match: string, comment?: string) => (comment ? ' ' : match));
    for (const [, , name] of code.matchAll(IMPORTED)) {
      const target = name.startsWith('.') ? posix.join(posix.dirname(path), name) : name;
      if (/^src\/(rules|places)\//.test(path) && /^(three|src\/(draw|sound|screens))(\/|$)/.test(target)) {
        broken.push(`${path} must not import ${name}`);
      }
      if (path.startsWith('src/') && /^spike(\/|$)/.test(target)) broken.push(`${path} imports the trial: ${name}`);
    }
    if (/\blocalStorage\b/.test(text) && path !== 'src/rules/save.ts' && path !== 'src/main.ts') {
      broken.push(`${path} uses localStorage; only src/rules/save.ts may`);
    }
  }
  return broken;
}

const file = (path: string, text: string): Source[] => [{ path, text }];

for (const [name, path, text] of [
  ['rules import three', 'src/rules/a.ts', "import * as THREE from 'three';"],
  ['places import a part of three', 'src/places/a.ts', "import { x } from 'three/addons/x.js';"],
  ['rules import a type from the drawing', 'src/rules/a.ts', "import type { X } from '../draw/x.ts';"],
  ['places export from the sound', 'src/places/a.ts', "export { x } from '../sound/x.ts';"],
  ['rules export a type from the screens', 'src/rules/deep/a.ts', "export type * from '../../screens/x.ts';"],
  ['rules import the drawing when running', 'src/rules/a.ts', "const x = await import('../draw/x.ts');"],
  ['places import for the effect only', 'src/places/a.ts', "import '../sound/x.ts';"],
  ['rules import over several lines', 'src/rules/a.ts', 'import {\n  a,\n  b,\n} from\n  "three";'],
  ['source imports the trial', 'src/draw/a.ts', "import { x } from '../../spike/inside-tree/src/x.js';"],
  ['the browser storage is used elsewhere', 'src/draw/a.ts', "localStorage.setItem('a', 'b');"],
]) {
  test(`caught: ${name}`, () => assert.equal(brokenRules(file(path, text)).length, 1));
}

for (const [name, path, text] of [
  ['rules import each other', 'src/rules/a.ts', "import { b } from './b.ts';"],
  ['drawing imports three and the rules', 'src/draw/a.ts', "import * as THREE from 'three';\nimport { b } from '../rules/b.ts';"],
  ['a comment only speaks of an import', 'src/rules/a.ts', "// never import from 'three'\n/* import '../draw/x.ts' */"],
  ['save uses the browser storage', 'src/rules/save.ts', 'export const x = localStorage;'],
  ['main hands the storage over', 'src/main.ts', 'load(localStorage);'],
]) {
  test(`allowed: ${name}`, () => assert.deepEqual(brokenRules(file(path, text)), []));
}

test('the game keeps to its walls', () => {
  const root = new URL('../', import.meta.url);
  const paths = readdirSync(new URL('src/', root), { recursive: true, encoding: 'utf8' })
    .map((p) => 'src/' + p.replaceAll('\\', '/'))
    .filter((p) => p.endsWith('.ts'));
  assert.ok(existsSync(new URL('src/main.ts', root)) && paths.includes('src/main.ts'), 'found no source to read');
  assert.deepEqual(brokenRules(paths.map((path) => ({ path, text: readFileSync(new URL(path, root), 'utf8') }))), []);
});
