// Puts the whole game into one file, dist/index.html, which opens with a double click.
import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const MARK = '<script src="bundle.js"></script>';

const { outputFiles } = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  legalComments: 'eof',
  write: false,
});
const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = await readFile(new URL('src/page.html', root), 'utf8');
if (page.split(MARK).length !== 2) throw new Error(`src/page.html must have the line ${MARK} exactly once`);

await rm(new URL('dist/', root), { recursive: true, force: true });
await mkdir(new URL('dist/', root));
await writeFile(new URL('dist/index.html', root), page.replace(MARK, () => `<script>${code}</script>`));
console.log('built dist/index.html');
