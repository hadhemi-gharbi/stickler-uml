#!/usr/bin/env node
// Usage: node render.mjs <file.puml | folder>... [--out DIR] [--svg-only] [--scale 2] [--no-theme] [--check]
// Writes NAME.svg and NAME.png beside each source (or in DIR). Exit code 1 if any diagram has an error.
import fs from 'node:fs';
import path from 'node:path';
import { findError, splitBlocks, withTheme } from './shared.mjs';

const args = process.argv.slice(2);
const opt = { out: null, svgOnly: false, scale: 2, theme: true, check: false };
const inputs = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--out') opt.out = args[++i];
  else if (a === '--scale') opt.scale = Number(args[++i]);
  else if (a === '--svg-only') opt.svgOnly = true;
  else if (a === '--no-theme') opt.theme = false;
  else if (a === '--check') opt.check = true;
  else if (a.startsWith('--')) { console.error(`Unknown option ${a}`); process.exit(2); }
  else inputs.push(a);
}
if (!inputs.length || !(opt.scale > 0)) {
  console.error('Usage: render.mjs <file.puml | folder>... [--out DIR] [--svg-only] [--scale 2] [--no-theme] [--check]');
  process.exit(2);
}

const files = inputs.flatMap((p) => {
  if (!fs.existsSync(p)) { console.error(`Not found: ${p}`); process.exit(2); }
  return fs.statSync(p).isDirectory()
    ? fs.readdirSync(p).filter((f) => /\.(puml|plantuml)$/.test(f) && !f.startsWith('_')).sort().map((f) => path.join(p, f))
    : [p];
});
if (!files.length) { console.error('No .puml file found.'); process.exit(2); }

const { toSvg, toPng } = await import('./engine.mjs');
const theme = fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'theme.puml'), 'utf8').trim();

let failed = 0;
const outNames = new Map();
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const { blocks, open } = splitBlocks(src);
  if (!blocks.length || open) {
    console.log(`ERROR ${file}: every diagram needs @startuml ... @enduml`);
    failed++;
    continue;
  }
  for (const [n, b] of blocks.entries()) {
    const base = path.basename(file).replace(/\.\w+$/, '') + (blocks.length > 1 ? `-${n + 1}` : '');
    const raw = b.lines.join('\n');
    const source = opt.theme ? withTheme(raw, theme) : raw;
    const themed = source !== raw;
    const dir = path.dirname(path.resolve(file));
    let svg;
    let error;
    try {
      svg = await toSvg(source, dir);
      error = findError(svg);
      // Draw again without the theme so that the reported line matches the user's file.
      if (error && themed) error = findError(await toSvg(raw, dir)) ?? error;
    } catch (e) { error = { line: null, source: '', msg: e.message }; }
    if (error) {
      failed++;
      const at = error.line ? `:${b.start + error.line}` : '';
      console.log(`ERROR ${file}${at}: ${error.msg}${error.source ? `\n      > ${error.source}` : ''}`);
      continue;
    }
    const [, w, h] = svg.match(/width="(\d+)[^"]*" height="(\d+)/).map(Number);
    let hint = '';
    if (w > 1800 || h > 2200) hint = '  [too big to read on one page: split it]';
    else if (w > 3.2 * h && w > 1000) hint = '  [very wide: remove "left to right direction" or stack elements]';
    if (!opt.check) {
      const out = path.resolve(opt.out ?? path.dirname(file));
      fs.mkdirSync(out, { recursive: true });
      const target = path.join(out, base);
      if (outNames.has(target)) {
        failed++;
        console.log(`ERROR ${file}: would overwrite the image of ${outNames.get(target)}; rename one of them`);
        continue;
      }
      outNames.set(target, file);
      fs.writeFileSync(`${target}.svg`, svg.replaceAll('font-family="Inter"', 'font-family="Inter, Helvetica, Arial, sans-serif"'));
      if (!opt.svgOnly) fs.writeFileSync(`${target}.png`, toPng(svg, opt.scale));
      console.log(`OK    ${target}.svg  ${w}x${h}${hint}`);
    } else console.log(`OK    ${file}${blocks.length > 1 ? ` #${n + 1}` : ''}  ${w}x${h}${hint}`);
  }
}
process.exit(failed ? 1 : 0);
