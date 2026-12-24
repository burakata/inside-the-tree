// Borrows Three.js and esbuild from Number Line, so nothing had to be downloaded for this trial.
// Everything ends up inside one file, index.html, so it opens anywhere with a double click.
const fs = require('fs'), lib = require('path').resolve(__dirname, '../../../15.ttmaths/node_modules');
require(lib + '/esbuild').build({ entryPoints: [__dirname + '/src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, nodePaths: [lib], legalComments: 'eof' }).then((r) => {
  const code = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), page = fs.readFileSync(__dirname + '/src/page.html', 'utf8'), mark = '<script src="bundle.js"></script>';
  if (page.split(mark).length !== 2) throw new Error('the page has lost its script line');
  fs.writeFileSync(__dirname + '/index.html', page.replace(mark, () => '<script>' + code + '</script>')); console.log('built');
}).catch((e) => { console.error(e.message); process.exit(1); });
