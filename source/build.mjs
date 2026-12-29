import { build } from 'esbuild';
import { readdirSync, rmSync } from 'node:fs';
// staré společné soubory three.js (jiný hash) pryč – načítá se jen ten z posledního sestavení
for (const f of readdirSync('..')) if (/^scene-three-[A-Z0-9]+\.js$/.test(f)) rmSync(`../${f}`);
await build({
  entryPoints: ['glass-hero.entry.js'], bundle: true, format: 'iife',
  target: ['es2020'], minify: true, legalComments: 'none',
  outfile: '../glass-hero.js',
  banner: { js: '/* DANĚK — 18 fotografických vrstev, lehké boční sklo a scroll přechod. */' }
});
// 3D scény (three.js): hero homepage, ledová scéna a pád pod vodou sekce Služby. Sdílený kód three.js je ve
// společném souboru scene-three-[hash].js (stáhne se jen jednou; hash = verze). Licence three.js
// (MIT) zůstává na konci souborů.
await build({
  entryPoints: { 'ice-scene.bundle': 'ice-scene.entry.js', 'fall-scene.bundle': 'fall-scene.entry.js', 'hero-scene.bundle': 'hero-scene.entry.js' },
  bundle: true, format: 'esm', splitting: true, chunkNames: 'scene-three-[hash]',
  target: ['es2020'], minify: true, legalComments: 'eof', outdir: '..',
  banner: { js: '/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */' }
});
